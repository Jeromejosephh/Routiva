import { useSyncExternalStore } from "react";
import { installOption, type InstallOption } from "@/lib/install";

type InstallEvent = Event & { prompt: () => Promise<{ outcome: string }> };

let offer: InstallEvent | null = null;
let justInstalled = false;
const listeners = new Set<() => void>();
const notify = () => listeners.forEach((listener) => listener());

if (typeof window !== "undefined") {
  window.addEventListener("beforeinstallprompt", (event) => {
    event.preventDefault();
    offer = event as InstallEvent;
    notify();
  });
  window.addEventListener("appinstalled", () => {
    offer = null;
    justInstalled = true;
    notify();
  });
}

function getInstallOption(): InstallOption {
  return installOption({
    userAgent: navigator.userAgent,
    touchPoints: navigator.maxTouchPoints,
    isInstalled:
      justInstalled ||
      matchMedia("(display-mode: standalone)").matches ||
      ("standalone" in navigator && navigator.standalone === true),
    canPrompt: offer !== null,
  });
}

export async function install() {
  const event = offer;
  //each offer can only be used once
  offer = null;
  await event?.prompt();
  notify();
}

export function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => void listeners.delete(listener);
}

//null until the page is running, as the server can't tell
export function useInstallOption(): InstallOption | null {
  return useSyncExternalStore(subscribe, getInstallOption, () => null);
}
