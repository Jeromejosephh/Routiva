"use client";

import { useEffect, useSyncExternalStore } from "react";
import { saveWorkout } from "@/app/(app)/dashboard/actions";
import { dropDraft, putDraft, readDrafts } from "@/lib/workout-drafts";
import { createSaver, type SaveStatus } from "@/lib/workout-saver";

//shared by every visit to the page, so leaving and coming back can't start a second one
const savers = new Map<string, ReturnType<typeof createSaver>>();

function saverFor(userId: string) {
  let saver = savers.get(userId);
  if (!saver) {
    saver = createSaver(saveWorkout, {
      read: () => readDrafts(userId),
      put: (workout) => putDraft(userId, workout),
      drop: (id) => dropDraft(userId, id),
    });
    savers.set(userId, saver);
  }
  return saver;
}

export const discardWorkout = (userId: string, id: string) => saverFor(userId).discard(id);

const IDLE: SaveStatus = { state: "idle" };

export function useWorkoutSaving(userId: string) {
  const saver = saverFor(userId);
  const status = useSyncExternalStore(saver.subscribe, saver.getStatus, () => IDLE);

  useEffect(() => {
    saver.start();
    const flush = () => void saver.flush();
    document.addEventListener("visibilitychange", flush);
    window.addEventListener("online", flush);
    return () => {
      document.removeEventListener("visibilitychange", flush);
      window.removeEventListener("online", flush);
      flush();
    };
  }, [saver]);

  return { status, save: saver.save };
}
