//remembers who asked for a code, because iPhones often reload a Home Screen app
//after a trip to the Mail app
const KEY = "signInEmail";
const LIFETIME_MS = 10 * 60 * 1000;
const listeners = new Set<() => void>();
let current: { email: string; at: number } | null = null;

function load() {
  if (current) return current;
  try {
    const stored = JSON.parse(localStorage.getItem(KEY) ?? "null");
    if (typeof stored?.email === "string" && typeof stored.at === "number") current = stored;
  } catch {
    //storage is blocked: the code still works until the page reloads
  }
  return current;
}

export function getPendingEmail(): string {
  const pending = load();
  return pending && Date.now() - pending.at < LIFETIME_MS ? pending.email : "";
}

export function setPendingEmail(email: string | null) {
  current = email ? { email, at: Date.now() } : null;
  try {
    if (current) localStorage.setItem(KEY, JSON.stringify(current));
    else localStorage.removeItem(KEY);
  } catch {
    //see above
  }
  listeners.forEach((listener) => listener());
}

export function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => void listeners.delete(listener);
}
