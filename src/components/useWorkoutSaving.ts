"use client";

import { useEffect, useSyncExternalStore } from "react";
import { unstable_isUnrecognizedActionError as isFromOldVersion } from "next/navigation";
import { saveWorkout } from "@/app/(app)/dashboard/actions";
import { refreshSavedCopy } from "@/lib/offline";
import { dropDraft, GUEST, putDraft, readDrafts } from "@/lib/workout-drafts";
import type { Workout } from "@/lib/workout";
import { createSaver, type SaveStatus } from "@/lib/workout-saver";

//shared by every visit to the page, so leaving and coming back can't start a second one
const savers = new Map<string, ReturnType<typeof createSaver>>();

async function send(workout: Workout) {
  try {
    return await saveWorkout(workout);
  } catch (error) {
    //the app was updated since this page was saved. The workout is on the device, so load the new one
    if (isFromOldVersion(error) && performance.now() > 60_000 && (await refreshSavedCopy())) {
      window.location.reload();
    }
    throw error;
  }
}

//the page saved for no signal has to include the workout before the device lets go of it
async function dropWhenSafe(userId: string, id: string) {
  const find = () => JSON.stringify(readDrafts(userId).find((draft) => draft.id === id));
  const saved = find();
  if ((await refreshSavedCopy()) && find() === saved) dropDraft(userId, id);
}

function saverFor(userId: string) {
  let saver = savers.get(userId);
  if (!saver) {
    //a guest's workouts only live on the device
    const isGuest = userId === GUEST;
    saver = createSaver(isGuest ? async () => ({}) : send, {
      read: () => readDrafts(userId),
      put: (workout) => putDraft(userId, workout),
      drop: (id) => void (isGuest || dropWhenSafe(userId, id)),
    });
    savers.set(userId, saver);
  }
  return saver;
}

export async function discardWorkout(userId: string, id: string) {
  await saverFor(userId).discard(id);
  dropDraft(userId, id);
}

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
