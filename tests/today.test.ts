import { expect, it } from "vitest";
import { bestsBefore, buildToday, withDrafts } from "@/lib/today";
import type { PastWorkout, PlannedDay, Workout } from "@/lib/workout";

const day = (id: string, name: string, exercise: string): PlannedDay => ({
  id,
  name,
  weekdays: [],
  note: null,
  exercises: [{ name: exercise, targetSets: 3, repMin: 6, repMax: 8 }],
});
const days = [day("push", "Push", "Bench Press"), day("legs", "Legs", "Back Squat")];

const draft = (id: string, dayId: string, localDate: string, name: string, weightKg = 50): Workout => ({
  id,
  splitDayId: dayId,
  dayName: dayId,
  localDate,
  note: "",
  finished: true,
  startedAt: `${localDate}T06:00:00.000Z`,
  finishedAt: `${localDate}T07:00:00.000Z`,
  plan: null,
  lines: [{ name, weightKg, sets: 3, reps: 6, done: true }],
});
const stored = (workout: Workout): PastWorkout => withDrafts([], [workout], new Date())[0];
const now = new Date("2026-12-30T06:00:00Z");

it("moves on to the next day after a workout that hasn't been saved yet", () => {
  const all = withDrafts([], [draft("a", "push", "2026-12-29", "Bench Press", 60)], now);
  const next = buildToday(days, all, "2026-12-30", now);
  expect(next.dayId).toBe("legs");
  expect(next.views[0].localDate).toBe("2026-12-30");
  expect(next.views[0].lines[0].weightKg).toBe(60);
});

it("keeps today's unsaved workout under its own id", () => {
  const all = withDrafts([], [{ ...draft("a", "legs", "2026-12-30", "Back Squat"), finished: false }], now);
  const next = buildToday(days, all, "2026-12-30", now);
  expect(next.dayId).toBe("legs");
  expect(next.views[1].id).toBe("a");
});

it("uses the unsaved version of a stored workout, newest first", () => {
  const old = stored(draft("old", "legs", "2026-12-27", "Back Squat"));
  const saved = stored(draft("a", "push", "2026-12-28", "Bench Press", 50));
  const all = withDrafts([saved, old], [draft("a", "push", "2026-12-28", "Bench Press", 55)], now);
  expect(all.map((w) => w.id)).toEqual(["a", "old"]);
  expect(all[0].lines[0].weightKg).toBe(55);
});

it("counts workouts that were open when the page was saved, but not today's", () => {
  const yesterday = stored(draft("a", "push", "2026-12-29", "Bench Press", 60));
  const today = stored(draft("b", "push", "2026-12-30", "Bench Press", 70));
  const bests = bestsBefore({ "bench press": { weightKg: 50, reps: 8 } }, [today, yesterday], ["b"]);
  expect(bests).toEqual({ "bench press": { weightKg: 60, reps: 6 } });
});
