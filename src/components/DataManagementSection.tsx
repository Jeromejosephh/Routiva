"use client";

import { useState, useTransition } from "react";
import { signOut } from "next-auth/react";
import { BUTTON, CARD, FIELD } from "@/components/styles";
import { toast } from "@/lib/toast";

export default function DataManagementSection() {
  const [asking, setAsking] = useState(false);
  const [typed, setTyped] = useState("");
  const [deleting, startDeleting] = useTransition();

  function deleteAccount() {
    startDeleting(async () => {
      const ok = await fetch("/api/user/delete", { method: "DELETE" }).then(
        (res) => res.ok,
        () => false
      );
      if (!ok) return toast({ message: "Couldn't delete your account. Try again.", variant: "error" });
      await signOut({ callbackUrl: "/" });
    });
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

      {asking ? (
        <section className={`${CARD} space-y-3`}>
          <h2 className="font-medium">Delete your account?</h2>
          <p className="text-sm text-muted">
            Your routine and every workout will be gone for good. Type DELETE to confirm.
          </p>
          <input
            aria-label="Type DELETE to confirm"
            className={FIELD}
            autoCapitalize="characters"
            autoComplete="off"
            value={typed}
            onChange={(e) => setTyped(e.target.value)}
          />
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              className={BUTTON}
              onClick={() => {
                setAsking(false);
                setTyped("");
              }}
            >
              Cancel
            </button>
            <button
              type="button"
              className={`${BUTTON} text-danger`}
              disabled={deleting || typed !== "DELETE"}
              onClick={deleteAccount}
            >
              {deleting ? "Deleting..." : "Delete account"}
            </button>
          </div>
        </section>
      ) : (
        <button
          type="button"
          className="self-start min-h-11 px-4 text-sm font-medium text-danger"
          onClick={() => setAsking(true)}
        >
          Delete account
        </button>
      )}
    </>
  );
}
