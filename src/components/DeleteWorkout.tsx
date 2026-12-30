"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Trash2 } from "lucide-react";
import { deleteWorkout } from "@/app/(app)/history/actions";
import { BUTTON } from "@/components/styles";
import { discardWorkout } from "@/components/useWorkoutSaving";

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
      router.replace("/history");
    });
  }

  return (
    <div>
      <button type="button" className={BUTTON} disabled={deleting} onClick={remove}>
        <Trash2 size={16} aria-hidden /> {deleting ? "Deleting..." : "Delete workout"}
      </button>
      <p role="alert" className="mt-2 text-sm text-red-300! empty:hidden">
        {error}
      </p>
    </div>
  );
}
