//talks to public/sw.js, which keeps a copy of today's page for when there's no signal
const CACHE = "routiva-today";

const worker = () =>
  typeof navigator !== "undefined" && "serviceWorker" in navigator
    ? navigator.serviceWorker.controller
    : null;

export async function keepTodayOnDevice() {
  //in development a saved copy would hide changes to the code
  if (process.env.NODE_ENV !== "production" || !("serviceWorker" in navigator)) return;
  await navigator.serviceWorker.register("/sw.js").catch(() => {});
  if (worker() && !(await caches.has(CACHE).catch(() => true))) await refreshSavedCopy();
}

//true when there's no older copy left behind
export const refreshSavedCopy = () => ask("refresh", 20_000);

function ask(message: "refresh" | "forget", timeout: number): Promise<boolean> {
  const active = worker();
  if (!active) return Promise.resolve(true);
  return new Promise((done) => {
    const { port1, port2 } = new MessageChannel();
    port1.onmessage = (event) => done(event.data === true);
    setTimeout(() => done(false), timeout);
    active.postMessage(message, [port2]);
  });
}

export async function forgetSavedCopy() {
  await ask("forget", 2000);
  if ("caches" in window) await caches.delete(CACHE).catch(() => {});
}

export const isSavedCopy = () => "isSavedCopy" in window;

//navigator.onLine is true on gym wifi that goes nowhere, so this asks for something small
export function hasSignal(): Promise<boolean> {
  return fetch("/manifest.json", {
    method: "HEAD",
    cache: "no-store",
    signal: AbortSignal.timeout(4000),
  }).then(
    (res) => res.ok,
    () => false
  );
}
