import { addBests, type Best } from "@/lib/summary";
import {
  buildWorkout,
  latestSets,
  pickDay,
  type PastWorkout,
  type PlannedDay,
  type Workout,
} from "@/lib/workout";

//everything today's screen shows. Runs on the server, and on the phone when there's no signal
export function buildToday(days: PlannedDay[], workouts: PastWorkout[], today: string, now: Date) {
  const { dayId, isRestDay } = pickDay(days, workouts, today, now);
  return {
    today,
    dayId,
    isRestDay,
    views: [...days, null].map((day) => buildWorkout(day, workouts, today, now, crypto.randomUUID())),
    latest: latestSets(workouts),
  };
}

//workouts this device hasn't saved yet replace the stored ones, newest first
export function withDrafts(workouts: PastWorkout[], drafts: Workout[], now: Date): PastWorkout[] {
  const unsaved = drafts.map((draft) => ({
    ...draft,
    startedAt: draft.startedAt ? new Date(draft.startedAt) : now,
    finishedAt: draft.finishedAt ? new Date(draft.finishedAt) : null,
  }));
  const ids = new Set(drafts.map((draft) => draft.id));
  return [...unsaved, ...workouts.filter((w) => !ids.has(w.id))].sort(
    (a, b) =>
      b.localDate.localeCompare(a.localDate) || b.startedAt.getTime() - a.startedAt.getTime()
  );
}

//bests from the server leave out the workouts that were open then, which can be history by now
export function bestsBefore(
  bests: Record<string, Best>,
  workouts: PastWorkout[],
  openIds: string[]
): Record<string, Best> {
  return workouts
    .filter((w) => !openIds.includes(w.id))
    .reduce((all, w) => addBests(all, w.lines), bests);
}
