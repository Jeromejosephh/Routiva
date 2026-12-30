"use client";

import { useState, useSyncExternalStore } from "react";
import { X } from "lucide-react";
import { install, subscribe, useInstallOption } from "@/components/installPrompt";
import { BUTTON, CARD } from "@/components/styles";
import type { InstallOption } from "@/lib/install";

const DISMISSED = "installDismissed";

function wasDismissed() {
  try {
    return localStorage.getItem(DISMISSED) !== null;
  } catch {
    return false;
  }
}

//suggestion: the version shown after a workout, which only phones see and can be closed
export default function InstallApp({ suggestion = false }: { suggestion?: boolean }) {
  const option = useInstallOption();
  const dismissedBefore = useSyncExternalStore(subscribe, wasDismissed, () => true);
  const [closed, setClosed] = useState(false);

  if (option === null || option === "installed") return null;
  if (suggestion && (closed || dismissedBefore || option === "other")) {
    return null;
  }

  function dismiss() {
    setClosed(true);
    try {
      localStorage.setItem(DISMISSED, "1");
    } catch {
      //storage is blocked: it stays closed until the page reloads
    }
  }

  return (
    <section className={`${CARD} space-y-3`}>
      <div className="flex items-start justify-between gap-3">
        <h2 className="font-medium">Add Routiva to your Home Screen</h2>
        {suggestion && (
          <button
            type="button"
            aria-label="Don't show this again"
            className="-m-2 size-11 shrink-0 inline-flex items-center justify-center"
            onClick={dismiss}
          >
            <X size={20} aria-hidden />
          </button>
        )}
      </div>

      <HowToInstall option={option} />
    </section>
  );
}

//only Android lets a page add itself. iPhones make people do it from the share menu
export function HowToInstall({ option }: { option: InstallOption | null }) {
  return (
    <>
      {option === "installed" && <p className="text-sm text-muted">Routiva is on your Home Screen.</p>}
      {option === "other" && (
        <p className="text-sm text-muted">
          Open this page on your phone to see how.
        </p>
      )}
      {option === "button" && (
        <>
          <p className="text-sm text-muted">It opens full screen, like any other app. It&apos;s free.</p>
          <button type="button" className={BUTTON} onClick={() => void install()}>
            Add to Home Screen
          </button>
        </>
      )}
      {option === "android" && (
        <ol className="list-decimal pl-5 space-y-1 text-sm text-muted">
          <li>Open your browser&apos;s menu (⋮).</li>
          <li>Tap Add to Home screen or Install app.</li>
        </ol>
      )}
      {option === "ios" && (
        <ol className="list-decimal pl-5 space-y-1 text-sm text-muted">
          <li>Tap the Share button. On newer iPhones it&apos;s in the ••• menu.</li>
          <li>Scroll down and tap Add to Home Screen.</li>
          <li>Open Routiva from your Home Screen and sign in with the code we email you.</li>
        </ol>
      )}
    </>
  );
}
