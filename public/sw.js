//keeps a copy of today's page on the device, so it opens without signal
const CACHE = "routiva-today";
const PAGE = "/dashboard";
const SLOW_MS = 4000;

let started = 0;
let stored = 0;
let queue = Promise.resolve();

self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (event) => {
  event.waitUntil(self.clients.claim().then(refresh));
});

//refresh: after a save, answers whether the copy is up to date. forget: when signing out
self.addEventListener("message", (event) => {
  const action = { refresh, forget }[event.data];
  if (action) event.waitUntil(action().then((ok) => event.ports[0]?.postMessage(ok)));
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  const url = new URL(request.url);
  if (request.method !== "GET" || url.origin !== self.location.origin) return;

  if (request.mode === "navigate") {
    event.respondWith(url.pathname === PAGE ? openToday(event, url) : openOther(request, url));
  } else if (url.pathname.startsWith("/_next/static/")) {
    event.respondWith(
      caches.match(request, { cacheName: CACHE, ignoreSearch: true }).then((hit) => hit ?? fetch(request))
    );
  }
});

async function openToday(event, url) {
  const order = ++started;
  const online = fetch(event.request);
  if (!url.search) {
    event.waitUntil(
      online.then((response) => (response.ok ? store(response.clone(), order) : false)).catch(() => false)
    );
  }
  const saved = await caches.match(PAGE, { cacheName: CACHE });
  if (!saved) return online.catch(() => noSignal("Try again"));

  const slow = new Promise((done) => setTimeout(done, SLOW_MS));
  const response = await Promise.race([online.catch(() => undefined), slow]);
  return response ?? saved;
}

async function openOther(request, url) {
  try {
    return await fetch(request);
  } catch {
    const saved = url.pathname === "/" && (await caches.match(PAGE, { cacheName: CACHE }));
    return saved ? Response.redirect(PAGE) : noSignal("Go to today's workout");
  }
}

async function refresh() {
  const order = ++started;
  try {
    const response = await fetch(PAGE, { cache: "no-store", signal: AbortSignal.timeout(15_000) });
    return response.ok && (await store(response, order));
  } catch {
    return false;
  }
}

function forget() {
  //a page that was already on its way is now too old to keep
  stored = ++started;
  const result = queue.then(() => caches.delete(CACHE)).then(() => true);
  queue = result.catch(() => {});
  return result;
}

//one at a time, and never an older page over a newer one
function store(response, order) {
  const result = queue.then(async () => {
    const html = await response.text();
    if (order < stored) return true;

    const isSignedOut = response.redirected || html.includes("__next-page-redirect");
    if (isSignedOut) {
      stored = order;
      await caches.delete(CACHE);
      return true;
    }
    //anything else, like an error page, isn't worth keeping
    if (!html.includes("data-today")) return false;

    const cache = await caches.open(CACHE);
    const files = new Set(
      [...html.matchAll(/static\/(?:chunks|css|media)\/[^"'\\\s?,<>]+/g)].map(
        ([path]) => new URL(`/_next/${path}`, self.location.origin).href
      )
    );
    const kept = new Set((await cache.keys()).map((key) => key.url));
    await cache.addAll([...files].filter((file) => !kept.has(file)));
    await cache.put(
      PAGE,
      new Response(html.replace("<head>", "<head><script>window.isSavedCopy=true</script>"), {
        headers: { "Content-Type": "text/html; charset=utf-8" },
      })
    );
    stored = order;

    const page = new URL(PAGE, self.location.origin).href;
    await Promise.all([...kept].filter((url) => url !== page && !files.has(url)).map((url) => cache.delete(url)));
    return true;
  });
  queue = result.catch(() => {});
  return result;
}

function noSignal(button) {
  return new Response(
    `<!doctype html><html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<title>No connection</title>
<style>
body{margin:0;min-height:100vh;display:grid;place-content:center;justify-items:center;gap:1rem;padding:1.5rem;box-sizing:border-box;text-align:center;background:#070b16;color:#fff;font:1rem system-ui,sans-serif}
h1,p{margin:0}h1{font-size:1.5rem}
a{display:inline-flex;align-items:center;height:3rem;padding:0 1.5rem;border-radius:.75rem;background:#2463eb;color:#fff;font-weight:600;text-decoration:none}
</style></head><body>
<h1>No connection</h1><p>This page needs signal.</p>
<a href="${PAGE}">${button}</a>
</body></html>`,
    { status: 503, headers: { "Content-Type": "text/html; charset=utf-8" } }
  );
}
