"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { deleteWorkout } from "@/app/(app)/history/actions";
import { discardWorkout } from "@/components/useWorkoutSaving";
import { refreshSavedCopy } from "@/lib/offline";

export default function DeleteWorkout({ userId, id }: { userId: string; id: string }) {
  const router = useRouter();
  const [error, setError] = useState("");
  const [deleting, startDeleting] = useTransition();

  function remove() {
    if (!confirm("Delete this workout? This can't be undone.")) return;
    startDeleting(async () => {
      await discardWorkout(userId, id);
      const result = await deleteWorkout(id).catch(() => ({
        error: "No connection. Try again.",
      }));
      if (result.error) return setError(result.error);
      void refreshSavedCopy();
      router.replace("/history");
    });
  }

  return (
    <div>
      <button type="button" className="min-h-11 text-sm font-medium text-danger" disabled={deleting} onClick={remove}>
        {deleting ? "Deleting..." : "Delete workout"}
      </button>
      <p role="alert" className="mt-2 text-sm text-danger empty:hidden">
        {error}
      </p>
    </div>
  );
}
