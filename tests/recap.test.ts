import { expect, it } from "vitest";
import { recap } from "@/lib/recap";
import type { PastWorkout } from "@/lib/workout";

const today = "2026-12-30"; //a Wednesday
const did = (localDate: string, name: string, weightKg: number, reps = 6, splitDayId = "push"): PastWorkout => ({
  id: localDate + name,
  splitDayId,
  dayName: "x",
  localDate,
  note: null,
  finished: true,
  startedAt: new Date(`${localDate}T06:00:00Z`),
  finishedAt: null,
  plan: null,
  lines: [{ name, weightKg, reps, sets: 3, done: true }],
});
const legs = { id: "legs", name: "Legs", weekdays: [5], since: "2026-10-01" };

it("says what went up and what was missed", () => {
  const workouts = [
    did("2026-11-20", "Bench Press", 60),
    did("2026-12-28", "Bench Press", 65),
    did("2026-12-04", "Back Squat", 80, 6, "legs"),
    did("2026-12-12", "Back Squat", 80, 6, "legs"), //a day late still counts
  ];
  expect(recap(workouts, [legs], today, "kg")).toBe(
    "In the last 4 weeks, Bench Press went up 5kg. You missed Legs twice."
  );
});

it("keeps to the two biggest gains, in the person's unit", () => {
  const lifts = ["A", "B", "C"].flatMap((name, i) => [
    did("2026-11-20", name, 45.36),
    did("2026-12-28", name, [47.63, 49.9, 58.97][i]),
  ]);
  expect(recap(lifts, [], today, "lb")).toBe("In the last 4 weeks, C went up 30lb and B went up 10lb.");
});

it("counts reps when the weight is the same, like pull-ups", () => {
  const workouts = [did("2026-11-20", "Pull-ups", 0, 5), did("2026-12-28", "Pull-ups", 0, 8)];
  expect(recap(workouts, [], today, "kg")).toBe("In the last 4 weeks, Pull-ups went up 3 reps.");
});

it("doesn't blame anyone for a plan they've just made, or for one miss", () => {
  expect(recap([], [{ ...legs, since: "2026-12-20" }], today, "kg")).toBeNull();
  expect(recap([], [{ ...legs, weekdays: [] }], today, "kg")).toBeNull();
});

it("says nothing when nothing changed", () => {
  const workouts = [did("2026-11-20", "Bench Press", 60), did("2026-12-28", "Bench Press", 60)];
  expect(recap(workouts, [], today, "kg")).toBeNull();
});
