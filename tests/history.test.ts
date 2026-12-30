import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  chartPoints,
  dateWithYear,
  estimateMax,
  isChartable,
  niceTicks,
  weeklyTotals,
  workoutsCsv,
  type ExerciseEntry,
} from "@/lib/history";

const db = vi.hoisted(() => ({
  getServerSession: vi.fn(),
  deleteWorkouts: vi.fn(),
  updateExercises: vi.fn(),
}));
vi.mock("next-auth", () => ({ getServerSession: db.getServerSession }));
vi.mock("next/cache", () => ({ revalidatePath: () => {} }));
vi.mock("@/lib/db", () => ({
  prisma: {
    user: { findUnique: async () => ({ id: "u1" }) },
    workoutSession: { deleteMany: db.deleteWorkouts },
    exercise: { updateMany: db.updateExercises },
  },
}));
const { deleteWorkout, setWeightStep } = await import("@/app/(app)/history/actions");

const entry = (localDate: string, ...sets: [number, number, number][]): ExerciseEntry => ({
  workoutId: localDate,
  localDate,
  dayName: "Legs",
  sets: sets.map(([weightKg, count, reps]) => ({ weightKg, sets: count, reps })),
});

describe("estimateMax", () => {
  it("uses the Epley formula, and trusts a real single", () => {
    expect(estimateMax(100, 6)).toBeCloseTo(120);
    expect(estimateMax(100, 1)).toBe(100);
  });
});

describe("chartPoints", () => {
  const entries = [
    entry("2026-12-20", [80, 2, 8], [85, 1, 3]),
    entry("2026-12-22", [60, 1, 5]),
    entry("2026-12-22", [90, 1, 2]),
  ];
  it("plots the best of each day", () => {
    expect(chartPoints(entries, "weight")).toEqual([
      { localDate: "2026-12-20", value: 85 },
      { localDate: "2026-12-22", value: 90 },
    ]);
    expect(chartPoints(entries, "reps").map((p) => p.value)).toEqual([8, 5]);
    expect(chartPoints(entries, "max")[0].value).toBeCloseTo(80 * (1 + 8 / 30));
  });
});

describe("weeklyTotals", () => {
  const line = { weightKg: 100, sets: 2, reps: 5, done: true };
  it("counts Monday to Sunday, and keeps empty weeks", () => {
    const weeks = weeklyTotals(
      [
        { localDate: "2026-12-28", lines: [line, { ...line, done: false }] },
        { localDate: "2026-12-27", lines: [line] },
        { localDate: "2026-12-30", lines: [{ ...line, done: false }] },
        { localDate: "2026-01-01", lines: [line] },
      ],
      "2026-12-30",
      3
    );
    expect(weeks).toEqual([
      { weekStart: "2026-12-14", workouts: 0, volumeKg: 0 },
      { weekStart: "2026-12-21", workouts: 1, volumeKg: 1000 },
      { weekStart: "2026-12-28", workouts: 1, volumeKg: 1000 },
    ]);
  });
});

describe("niceTicks", () => {
  it.each([
    [82.5, 97.5],
    [0, 1],
    [50, 50],
    [0, 0],
    [3, 12480],
  ])("covers %d to %d with a few round numbers", (min, max) => {
    const ticks = niceTicks(min, max);
    expect(ticks.length).toBeGreaterThanOrEqual(2);
    expect(ticks.length).toBeLessThanOrEqual(6);
    expect(ticks[0]).toBeLessThanOrEqual(min);
    expect(ticks.at(-1)).toBeGreaterThanOrEqual(max);
    expect(ticks[0]).toBeGreaterThanOrEqual(0);
    expect(ticks.at(-1)).toBeGreaterThan(ticks[0]);
  });
});

it("only shows the year when it isn't this one", () => {
  expect(dateWithYear("2026-12-28", "2026-12-30")).toBe("Monday, 28 December");
  expect(dateWithYear("2025-12-28", "2026-12-30")).toBe("Sunday, 28 December 2025");
});

describe("workoutsCsv", () => {
  it("quotes text and stops spreadsheets running it as a formula", () => {
    const csv = workoutsCsv([
      {
        localDate: "2026-12-28",
        dayName: 'Legs, "heavy"',
        note: "=1+1",
        lines: [{ name: "Hack Squat", weightKg: 85, sets: 2, reps: 8, done: true }],
      },
    ]);
    const [header, row] = csv.trim().split("\r\n");
    expect(header).toBe("Date,Workout,Exercise,Weight (kg),Sets,Reps,Done,Note");
    expect(row).toBe(`2026-12-28,"Legs, ""heavy""",Hack Squat,85,2,8,Yes,'=1+1`);
  });
});

describe("history actions", () => {
  beforeEach(() => {
    db.getServerSession.mockReset().mockResolvedValue({ user: { id: "u1" } });
    db.deleteWorkouts.mockReset().mockResolvedValue({ count: 1 });
    db.updateExercises.mockReset().mockResolvedValue({ count: 1 });
  });

  it("only ever touches the signed-in person's own data", async () => {
    expect(await deleteWorkout("w1")).toEqual({});
    expect(db.deleteWorkouts).toHaveBeenCalledWith({ where: { id: "w1", userId: "u1" } });
    expect(await setWeightStep("e1", 1.25)).toEqual({});
    expect(db.updateExercises.mock.calls[0][0].where).toEqual({ id: "e1", userId: "u1" });
  });

  it("refuses when signed out, or when the input makes no sense", async () => {
    expect((await setWeightStep("e1", 999)).error).toBeTruthy();
    expect((await deleteWorkout({ not: "an id" })).error).toBeTruthy();
    db.getServerSession.mockResolvedValue(null);
    expect((await deleteWorkout("w1")).error).toBeTruthy();
    expect((await setWeightStep("e1", 1)).error).toBeTruthy();
    expect(db.deleteWorkouts).not.toHaveBeenCalled();
    expect(db.updateExercises).not.toHaveBeenCalled();
  });
});

describe("isChartable", () => {
  const entry = (localDate: string, weightKg: number, reps = 8) => ({
    workoutId: localDate,
    localDate,
    dayName: "Push",
    sets: [{ weightKg, sets: 2, reps }],
  });

  it("needs two workouts with weight", () => {
    expect(isChartable([entry("2026-12-01", 50)], "weight")).toBe(false);
    expect(isChartable([entry("2026-12-01", 0), entry("2026-12-03", 50)], "weight")).toBe(false);
    expect(isChartable([entry("2026-12-01", 45), entry("2026-12-03", 50)], "weight")).toBe(true);
  });

  it("lets bodyweight exercises chart their reps", () => {
    expect(isChartable([entry("2026-12-01", 0), entry("2026-12-03", 0)], "reps")).toBe(true);
  });
});
