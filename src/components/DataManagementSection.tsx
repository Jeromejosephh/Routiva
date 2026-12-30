"use client";

import { useState, useTransition } from "react";
import { leave } from "@/components/leave";
import { BUTTON, CARD, FIELD } from "@/components/styles";
import { discardWorkout } from "@/components/useWorkoutSaving";
import { forgetSavedCopy } from "@/lib/offline";
import { toast } from "@/lib/toast";
import { putDraft, readDrafts } from "@/lib/workout-drafts";

const send = (path: string, method: string) =>
  fetch(path, { method }).then(
    (res) => res.ok,
    () => false
  );

export default function DataManagementSection({ userId }: { userId: string }) {
  const [asking, setAsking] = useState<"reset" | "delete" | null>(null);

  async function reset() {
    //anything still waiting to save would bring a workout back
    const unsaved = readDrafts(userId);
    for (const { id } of unsaved) await discardWorkout(userId, id);
    if (!(await send("/api/user/reset", "POST"))) {
      for (const draft of unsaved) putDraft(userId, draft);
      return false;
    }
    await forgetSavedCopy();
    window.location.assign("/dashboard");
    return true;
  }

  async function deleteAccount() {
    if (!(await send("/api/user/delete", "DELETE"))) return false;
    await leave();
    return true;
  }

  return (
    <>
      <section className={`${CARD} space-y-3`}>
        <h2 className="font-medium">Download your data</h2>
        <div className="grid grid-cols-2 gap-2">
          <a href="/api/user/export/workouts" download className={BUTTON}>
            Workouts (CSV)
          </a>
          <a href="/api/user/export" download className={BUTTON}>
            Everything (JSON)
          </a>
        </div>
      </section>

      {asking === "reset" && (
        <Confirm
          title="Reset your account?"
          text="Your routine, workouts and progress will be gone for good. You stay signed in, and keep your settings, username and leagues."
          word="RESET"
          button="Reset account"
          busy="Resetting..."
          onConfirm={reset}
          onCancel={() => setAsking(null)}
        />
      )}
      {asking === "delete" && (
        <Confirm
          title="Delete your account?"
          text="Your routine and every workout will be gone for good."
          word="DELETE"
          button="Delete account"
          busy="Deleting..."
          onConfirm={deleteAccount}
          onCancel={() => setAsking(null)}
        />
      )}
      {!asking && (
        <div className="flex flex-wrap">
          <button type="button" className={DANGER} onClick={() => setAsking("reset")}>
            Reset account
          </button>
          <button type="button" className={DANGER} onClick={() => setAsking("delete")}>
            Delete account
          </button>
        </div>
      )}
    </>
  );
}

const DANGER = "min-h-11 px-4 text-sm font-medium text-danger";

//it opens at the bottom of the page, behind the tabs
const showAll = (section: HTMLElement | null) => section?.scrollIntoView({ block: "center" });

function Confirm({
  title,
  text,
  word,
  button,
  busy,
  onConfirm,
  onCancel,
}: {
  title: string;
  text: string;
  word: string; //typed to confirm
  button: string;
  busy: string;
  onConfirm: () => Promise<boolean>;
  onCancel: () => void;
}) {
  const [typed, setTyped] = useState("");
  const [working, startWorking] = useTransition();

  function confirm() {
    startWorking(async () => {
      if (!(await onConfirm())) toast({ message: "That didn't work. Try again.", variant: "error" });
    });
  }

  return (
    <section ref={showAll} className={`${CARD} space-y-3`}>
      <h2 className="font-medium">{title}</h2>
      <p className="text-sm text-muted">
        {text} Type {word} to confirm.
      </p>
      <input
        aria-label={`Type ${word} to confirm`}
        className={FIELD}
        autoCapitalize="characters"
        autoComplete="off"
        value={typed}
        onChange={(e) => setTyped(e.target.value)}
      />
      <div className="grid grid-cols-2 gap-2">
        <button type="button" className={BUTTON} disabled={working} onClick={onCancel}>
          Cancel
        </button>
        <button
          type="button"
          className={`${BUTTON} text-danger`}
          disabled={working || typed.trim() !== word}
          onClick={confirm}
        >
          {working ? busy : button}
        </button>
      </div>
    </section>
  );
}
