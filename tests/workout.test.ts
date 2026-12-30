import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  applyRoutine,
  buildWorkout,
  describeSets,
  fromKg,
  isReadyForMore,
  pickDay,
  stepFor,
  toEntries,
  toKg,
  toLines,
  withDraft,
  withMoreReps,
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
  note: null,
  exercises: [{ name: "Hack Squat", targetSets: 3, repMin: 6, repMax: 8 }],
});
const past = (changes: Partial<PastWorkout> = {}): PastWorkout => ({
  id: "w1",
  splitDayId: "a",
  dayName: "a",
  localDate: "2026-12-28",
  note: null,
  startedAt: new Date("2026-12-27T20:00:00Z"),
  finished: true,
  finishedAt: null,
  plan: null,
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
      lines: [{ name: "Hack Squat", weightKg: 0, sets: 3, reps: 6, done: false }],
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

describe("a routine edited during today's workout", () => {
  const plan = (...names: string[]) => names.map((name) => ({ name, sets: 2, reps: 6 }));
  const line = (name: string, changes = {}) => ({
    name,
    weightKg: 40,
    sets: 2,
    reps: 6,
    done: false,
    ...changes,
  });
  const fresh = (...names: string[]) => names.map((name) => line(name, { weightKg: 0 }));
  const names = (lines: { name: string }[]) => lines.map((l) => l.name);
  const apply = (lines: ReturnType<typeof line>[], before: string[] | null, after: string[]) =>
    names(
      applyRoutine(
        { lines, plan: before && plan(...before) },
        { plan: plan(...after), fresh: fresh(...after) }
      )
    );

  it("adds a new exercise where the routine has it", () => {
    expect(apply([line("A", { done: true }), line("C")], ["A", "C"], ["A", "B", "C"])).toEqual([
      "A",
      "B",
      "C",
    ]);
    expect(apply([line("B")], ["B"], ["A", "B"])).toEqual(["A", "B"]);
  });

  it("fixes workouts saved before the plan was remembered", () => {
    expect(apply([line("Dips")], null, ["Bench Press", "Dips"])).toEqual(["Bench Press", "Dips"]);
  });

  it("doesn't bring back something skipped today", () => {
    expect(apply([line("A")], ["A", "B"], ["A", "B"])).toEqual(["A"]);
  });

  it("removes what the routine dropped, unless it's already done", () => {
    expect(apply([line("A"), line("B")], ["A", "B"], ["A"])).toEqual(["A"]);
    expect(apply([line("A"), line("B", { done: true })], ["A", "B"], ["A"])).toEqual(["A", "B"]);
  });

  it("keeps something added just for today, and follows a new order", () => {
    expect(apply([line("A"), line("Extra"), line("B")], ["A", "B"], ["B", "A"])).toEqual([
      "B",
      "Extra",
      "A",
    ]);
  });

  it("follows a new number of sets without losing today's weight", () => {
    const after = { plan: [{ name: "A", sets: 3, reps: 6 }], fresh: [line("A", { sets: 3 })] };
    const change = (l: ReturnType<typeof line>) =>
      applyRoutine({ lines: [l], plan: plan("A") }, after)[0];
    expect(change(line("A", { weightKg: 42.5 }))).toMatchObject({ weightKg: 42.5, sets: 3 });
    expect(change(line("A", { done: true })).sets).toBe(2);
  });

  it("is used when opening today, but never on a finished workout", () => {
    const two = {
      ...day("a"),
      exercises: [...day("a").exercises, { name: "Leg Curl", targetSets: 2, repMin: 6, repMax: 8 }],
    };
    const saved = past({ localDate: today, finished: false });
    expect(names(build(two, [saved]).lines)).toEqual(["Hack Squat", "Leg Curl"]);
    expect(names(build(two, [{ ...saved, finished: true }]).lines)).toEqual(["Hack Squat"]);
  });

  it("uses a new number of sets next time too", () => {
    const before = past({ plan: [{ name: "Hack Squat", sets: 2, reps: 6 }] });
    expect(build(day("a"), [before]).lines).toMatchObject([{ weightKg: 85, sets: 3, reps: 8 }]);
  });
});

describe("changes this device hasn't saved yet", () => {
  const draft = {
    id: "w1",
    splitDayId: "a",
    dayName: "a",
    localDate: today,
    note: "",
    finished: false,
    plan: [{ name: "Hack Squat", sets: 3, reps: 6 }],
    lines: [{ name: "Hack Squat", weightKg: 90, sets: 3, reps: 6, done: true }],
  };
  const edited = {
    ...day("a"),
    exercises: [...day("a").exercises, { name: "Leg Curl", targetSets: 2, repMin: 6, repMax: 8 }],
  };

  it("are kept, with the routine's newer exercises added", () => {
    const { lines } = withDraft(build(edited, []), draft);
    expect(lines.map((l) => [l.name, l.weightKg])).toEqual([["Hack Squat", 90], ["Leg Curl", 0]]);
  });

  it("aren't touched once finished", () => {
    expect(withDraft(build(edited, []), { ...draft, finished: true }).lines).toEqual(draft.lines);
  });
});

describe("sets that differ", () => {
  const line = { name: "Row", weightKg: 50, sets: 2, reps: 8, done: true };
  const mixed = [line, { ...line, sets: 1, reps: 6 }];

  it("shows one exercise with every set, and saves it back the same", () => {
    const entries = toEntries(mixed);
    expect(entries).toHaveLength(1);
    expect(entries[0].sets.map((s) => s.reps)).toEqual([8, 8, 6]);
    expect(toLines(entries)).toEqual(mixed);
  });

  it("keeps a done part apart from one that isn't", () => {
    expect(toEntries([line, { ...line, done: false }])).toHaveLength(2);
  });

  it("describes them in a few characters", () => {
    const text = (sets: { weightKg: number; reps: number }[], bw = false) =>
      Object.values(describeSets(sets, bw, "kg"));
    const set = (weightKg: number, reps: number) => ({ weightKg, reps });
    expect(text([set(50, 8), set(50, 8), set(50, 8)])).toEqual(["50kg", "3×8"]);
    expect(text([set(50, 8), set(50, 8), set(50, 6)])).toEqual(["50kg", "8, 8, 6"]);
    expect(text([set(50, 8), set(45, 8)])).toEqual(["45–50kg", "2×8"]);
    expect(text([set(0, 10), set(0, 9)], true)).toEqual(["BW", "10, 9"]);
    expect(text([set(0, 8), set(5, 8)], true)).toEqual(["BW to +5kg", "2×8"]);
  });
});

describe("isReadyForMore", () => {
  const sets = [
    { weightKg: 50, sets: 2, reps: 8 },
    { weightKg: 50, sets: 1, reps: 9 },
  ];

  it("needs the top of the rep range on every set", () => {
    expect(isReadyForMore(sets, 8, 50, false)).toBe(true);
    expect(isReadyForMore(sets, 9, 50, false)).toBe(false);
  });

  it("stops once weight has been added", () => {
    expect(isReadyForMore(sets, 8, 52.5, false)).toBe(false);
  });

  it("stays quiet with no rep range or no history", () => {
    expect(isReadyForMore(sets, null, 50, false)).toBe(false);
    expect(isReadyForMore(undefined, 8, 0, false)).toBe(false);
  });

  it("never asks for more weight on bodyweight exercises or when none was logged", () => {
    expect(isReadyForMore(sets, 8, 50, true)).toBe(false);
    expect(isReadyForMore([{ weightKg: 0, sets: 3, reps: 12 }], 8, 0, false)).toBe(false);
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

  it("keeps the real start and finish when it saves late", async () => {
    const ago = (minutes: number) => new Date(Date.now() - minutes * 60_000).toISOString();
    const [startedAt, finishedAt] = [ago(90), ago(30)];
    await saveWorkout({ ...input, finished: true, startedAt, finishedAt });
    const { create } = db.upsert.mock.calls[0][0];
    expect([create.startedAt.toISOString(), create.finishedAt.toISOString()]).toEqual([
      startedAt,
      finishedAt,
    ]);
  });

  it("ignores times that can't be right", async () => {
    const startedAt = new Date(Date.now() + 3_600_000).toISOString();
    await saveWorkout({ ...input, startedAt });
    expect(db.upsert.mock.calls[0][0].create.startedAt.getTime()).toBeLessThanOrEqual(Date.now());
  });

  it("never moves a saved workout to another date", async () => {
    db.findSession.mockResolvedValue({ userId: "u1", finishedAt: null });
    await saveWorkout({ ...input, localDate: "2020-01-02" });
    expect(db.upsert.mock.calls[0][0].update).not.toHaveProperty("localDate");
  });
});

describe("withMoreReps", () => {
  const last = [
    { weightKg: 50, sets: 2, reps: 7 },
    { weightKg: 50, sets: 1, reps: 6 },
  ];
  const now = [7, 7, 6].map((reps) => ({ weightKg: 50, reps }));

  it("adds a rep to the weakest sets only", () => {
    expect(withMoreReps(now, last, 8, false)?.map((s) => s.reps)).toEqual([7, 7, 7]);
  });

  it("stops at the top of the range, where more weight takes over", () => {
    const top = [{ weightKg: 50, sets: 3, reps: 8 }];
    expect(withMoreReps([{ weightKg: 50, reps: 8 }], top, 8, false)).toBeNull();
  });

  it("stays quiet once it's followed, or the weight changed, or there's nothing to go on", () => {
    expect(withMoreReps(now.map((s) => ({ ...s, reps: 7 })), last, 8, false)).toBeNull();
    expect(withMoreReps(now.map((s) => ({ ...s, weightKg: 52.5 })), last, 8, false)).toBeNull();
    expect(withMoreReps(now, undefined, 8, false)).toBeNull();
    expect(withMoreReps(now, last, null, false)).toBeNull();
  });

  it("works for bodyweight, but not for a weight that was never filled in", () => {
    const zero = [{ weightKg: 0, sets: 1, reps: 6 }];
    expect(withMoreReps([{ weightKg: 0, reps: 6 }], zero, 8, true)).toEqual([{ weightKg: 0, reps: 7 }]);
    expect(withMoreReps([{ weightKg: 0, reps: 6 }], zero, 8, false)).toBeNull();
  });
});
