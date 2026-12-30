"use client";

import { useEffect } from "react";
import { saveWorkout } from "@/app/(app)/dashboard/actions";
import { timezoneToSave } from "@/lib/local-date";
import { claimGuestDrafts, dropDraft } from "@/lib/workout-drafts";

//saves what someone logged at /try, the first time they open the app signed in
export default function ClaimGuestWorkout({
  userId,
  savedTimezone,
}: {
  userId: string;
  savedTimezone: string;
}) {
  useEffect(() => {
    const drafts = claimGuestDrafts(userId);
    if (drafts.length === 0) return;
    void (async () => {
      //a new account is on UTC, where today's workout can look like it's in the future
      const { timeZone } = Intl.DateTimeFormat().resolvedOptions();
      const timezone = timezoneToSave(savedTimezone, timeZone, false);
      if (timezone) {
        await fetch("/api/user/preferences", {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ timezone }),
        }).catch(() => {});
      }
      for (const draft of drafts) {
        const result = await saveWorkout(draft).catch(() => ({ error: "offline" }));
        //anything that didn't save stays on the device and is tried again
        if (!result.error) dropDraft(userId, draft.id);
      }
      window.location.reload();
    })();
  }, [userId, savedTimezone]);

  return null;
}
