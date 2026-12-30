import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  buildWorkout,
  fromKg,
  isReadyForMore,
  pickDay,
  stepFor,
  toKg,
  type PastWorkout,
  type PlannedDay,
} from "@/lib/workout";

const db = vi.hoisted(() => ({
  getServerSession: vi.fn(),
  findSession: vi.fn(),
  findSameDay: vi.fn(),
  findDay: vi.fn(),
  transaction: vi.fn(),
  upsert: vi.fn(),
}));
vi.mock("next-auth", () => ({ getServerSession: db.getServerSession }));
vi.mock("next/cache", () => ({ revalidatePath: () => {} }));
vi.mock("@/lib/db", () => ({
  prisma: {
    user: { findUnique: async () => ({ id: "u1", timezone: "Pacific/Auckland" }) },
    exercise: { findMany: async () => [], createMany: () => {} },
    splitDay: { findFirst: db.findDay },
    workoutSession: {
      findUnique: db.findSession,
      findFirst: db.findSameDay,
      upsert: db.upsert,
    },
    exerciseLog: { deleteMany: () => {}, createMany: () => {} },
    $transaction: db.transaction,
  },
}));
const { saveWorkout } = await import("@/app/(app)/dashboard/actions");

const day = (id: string, weekdays: number[] = []): PlannedDay => ({
  id,
  name: id,
  weekdays,
  targetReps: 8,
  note: null,
  exercises: [{ name: "Hack Squat", targetSets: 3 }],
});
const past = (changes: Partial<PastWorkout> = {}): PastWorkout => ({
  id: "w1",
  splitDayId: "a",
  dayName: "a",
  localDate: "2026-12-28",
  note: null,
  startedAt: new Date("2026-12-27T20:00:00Z"),
  finished: true,
  lines: [{ name: "Hack Squat", weightKg: 85, sets: 2, reps: 8, done: true }],
  ...changes,
});
const now = new Date("2026-12-29T20:00:00Z");
const today = "2026-12-30"; //a Wednesday
const build = (d: PlannedDay | null, workouts: PastWorkout[]) =>
  buildWorkout(d, workouts, today, now, "new");

describe("weights", () => {
  it("shows pounds the way they were typed, after storing kg", () => {
    for (const lb of [2.5, 5, 45, 132.5, 225, 405]) {
      expect(fromKg(toKg(lb, "lb"), "lb")).toBe(lb);
    }
    expect(fromKg(toKg(52.5, "kg"), "kg")).toBe(52.5);
  });

  it("uses normal plate steps in each unit", () => {
    expect(stepFor(2.5, "kg")).toBe(2.5);
    expect(stepFor(2.5, "lb")).toBe(5);
  });
});

describe("pickDay", () => {
  it("uses the day planned for today's weekday", () => {
    expect(pickDay([day("a", [1]), day("b", [3])], [], today, now)).toEqual({
      dayId: "b",
      isRestDay: false,
    });
  });

  it("goes to the next one up, back to the start after the last", () => {
    const days = [day("a"), day("b")];
    expect(pickDay(days, [], today, now).dayId).toBe("a");
    expect(pickDay(days, [past()], today, now).dayId).toBe("b");
    expect(pickDay(days, [past({ splitDayId: "b" })], today, now).dayId).toBe("a");
  });

  it("doesn't move on until tomorrow", () => {
    expect(pickDay([day("a"), day("b")], [past({ localDate: today })], today, now).dayId).toBe("a");
  });

  it("ignores a workout where nothing was done", () => {
    const empty = past({ lines: [{ ...past().lines[0], done: false }] });
    expect(pickDay([day("a"), day("b")], [empty], today, now).dayId).toBe("a");
  });

  it("knows a rest day, but still offers the next one up", () => {
    expect(pickDay([day("a", [1]), day("b", [5])], [past()], today, now)).toEqual({
      dayId: "b",
      isRestDay: true,
    });
  });

  it("returns to the workout in progress", () => {
    const going = past({ splitDayId: null, localDate: today, finished: false });
    expect(pickDay([day("a", [3])], [going], today, now).dayId).toBeNull();
  });
});

describe("buildWorkout", () => {
  it("starts from the plan the first time", () => {
    expect(build(day("a"), [])).toMatchObject({
      id: "new",
      localDate: today,
      lastDate: null,
      lines: [{ name: "Hack Squat", weightKg: 0, sets: 3, reps: 8, done: false }],
    });
  });

  it("fills in last time's numbers from the same day only", () => {
    const other = past({
      id: "w2",
      splitDayId: "b",
      localDate: "2026-12-29",
      lines: [{ ...past().lines[0], weightKg: 70 }],
    });
    const made = build(day("a"), [other, past()]);
    expect(made.lastDate).toBe("2026-12-28");
    expect(made.lines).toEqual([
      { name: "Hack Squat", weightKg: 85, sets: 2, reps: 8, done: false },
    ]);
  });

  it("looks further back when an exercise was skipped last time", () => {
    const skipped = past({
      id: "w2",
      localDate: "2026-12-29",
      lines: [{ ...past().lines[0], weightKg: 99, done: false }],
    });
    expect(build(day("a"), [skipped, past()]).lines[0].weightKg).toBe(85);
  });

  it("keeps every line when sets differed", () => {
    const line = past().lines[0];
    const mixed = past({ lines: [line, { ...line, weightKg: 80, reps: 10 }] });
    expect(build(day("a"), [mixed]).lines.map((l) => l.weightKg)).toEqual([85, 80]);
  });

  it("opens today's saved workout as it was left", () => {
    const saved = past({ localDate: today, finished: false, note: "Tired" });
    expect(build(day("a"), [saved])).toMatchObject({
      id: "w1",
      note: "Tired",
      lines: saved.lines,
    });
  });

  it("keeps a workout that runs past midnight on the day it started", () => {
    const late = past({
      localDate: "2026-12-29",
      finished: false,
      startedAt: new Date("2026-12-29T18:00:00Z"),
    });
    expect(build(day("a"), [late])).toMatchObject({ id: "w1", localDate: "2026-12-29" });
    const old = { ...late, startedAt: new Date("2026-12-28T20:00:00Z") };
    expect(build(day("a"), [old])).toMatchObject({ id: "new", localDate: today });
  });

  it("starts empty when just logging", () => {
    expect(build(null, [past()])).toMatchObject({ splitDayId: null, lines: [] });
  });
});

describe("isReadyForMore", () => {
  const sets = [
    { weightKg: 50, sets: 2, reps: 8 },
    { weightKg: 50, sets: 1, reps: 9 },
  ];
  it("needs the target on every set", () => {
    expect(isReadyForMore(sets, 8, 50)).toBe(true);
    expect(isReadyForMore(sets, 9, 50)).toBe(false);
  });
  it("stops once weight has been added", () => {
    expect(isReadyForMore(sets, 8, 52.5)).toBe(false);
  });
  it("stays quiet with no target or no history", () => {
    expect(isReadyForMore(sets, null, 50)).toBe(false);
    expect(isReadyForMore(undefined, 8, 0)).toBe(false);
  });
});

describe("saveWorkout", () => {
  const input = {
    id: "w1",
    splitDayId: "a",
    dayName: "Whatever",
    localDate: "2020-01-01",
    note: "",
    finished: false,
    lines: [{ name: "Hack Squat", weightKg: 85, sets: 2, reps: 8, done: true }],
  };
  beforeEach(() => {
    db.getServerSession.mockReset().mockResolvedValue({ user: { id: "u1" } });
    db.findSession.mockReset().mockResolvedValue(null);
    db.findSameDay.mockReset().mockResolvedValue(null);
    db.findDay.mockReset().mockResolvedValue({ name: "Legs" });
    db.transaction.mockReset();
    db.upsert.mockReset();
  });

  it("saves, using the routine's own day name", async () => {
    expect(await saveWorkout(input)).toEqual({});
    expect(db.transaction).toHaveBeenCalled();
    expect(db.upsert.mock.calls[0][0].create).toMatchObject({
      userId: "u1",
      dayName: "Legs",
      localDate: "2020-01-01",
    });
  });

  it.each([
    ["signed out", () => db.getServerSession.mockResolvedValue(null), {}],
    ["someone else's workout", () => db.findSession.mockResolvedValue({ userId: "u2" }), {}],
    ["someone else's day", () => db.findDay.mockResolvedValue(null), {}],
    ["already started elsewhere", () => db.findSameDay.mockResolvedValue({ id: "w9" }), {}],
    ["a future date", () => {}, { localDate: "2999-01-01" }],
    ["a date that doesn't exist", () => {}, { localDate: "2026-02-31" }],
    ["a negative weight", () => {}, { lines: [{ ...input.lines[0], weightKg: -5 }] }],
  ])("refuses when %s", async (_name, arrange, changes) => {
    arrange();
    expect((await saveWorkout({ ...input, ...changes })).error).toBeTruthy();
    expect(db.transaction).not.toHaveBeenCalled();
  });

  it("never moves a saved workout to another date", async () => {
    db.findSession.mockResolvedValue({ userId: "u1", finishedAt: null });
    await saveWorkout({ ...input, localDate: "2020-01-02" });
    expect(db.upsert.mock.calls[0][0].update).not.toHaveProperty("localDate");
  });
});
