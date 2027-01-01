import { describe, expect, it } from "vitest";
import { MAX_WEIGHT_KG, rangeMessage } from "@/lib/limits";
import { readNotes } from "@/lib/read-notes";
import { routineSchema } from "@/lib/routine";
import { buildWorkout, fromKg, latestSets, toKg, workoutSchema, type PastWorkout } from "@/lib/workout";

const line = (changes = {}) => ({ name: "Push-ups", weightKg: 0, sets: 3, reps: 10, done: true, ...changes });
const workout = (...lines: object[]) => ({
  id: "w1",
  splitDayId: null,
  dayName: "Workout",
  localDate: "2026-12-30",
  note: "",
  finished: true,
  lines: lines.map(line),
});
const problem = (...lines: object[]) => workoutSchema.safeParse(workout(...lines)).error?.issues[0].message;

const routine = (exercise: object) => ({
  id: "r1",
  name: "My routine",
  days: [
    {
      id: "d1",
      name: "Push",
      weekdays: [],
      note: "",
      exercises: [{ name: "Push-ups", targetSets: 3, repMin: 6, repMax: 8, ...exercise }],
    },
  ],
});
const routineProblem = (exercise: object) => routineSchema.safeParse(routine(exercise)).error?.issues[0].message;

describe("limits on a workout", () => {
  it("accepts the lowest and highest of everything", () => {
    expect(problem({ reps: 1, sets: 1, weightKg: 0 })).toBeUndefined();
    expect(problem({ reps: 100, sets: 20, weightKg: 1000 })).toBeUndefined();
  });

  it.each([
    [{ reps: 101 }, "Push-ups: reps can be up to 100"],
    [{ reps: 0 }, "Push-ups: reps start at 1"],
    [{ sets: 21 }, "Push-ups: sets can be up to 20"],
    [{ sets: 0 }, "Push-ups: sets start at 1"],
    [{ weightKg: 1000.01 }, "Push-ups: weight can be up to 1000kg (2204.5lb)"],
    [{ weightKg: -1 }, "Push-ups: weight can't be below 0"],
  ])("says which exercise is wrong and why: %o", (changes, message) => {
    expect(problem({ name: "Squat" }, changes)).toBe(message);
  });

  it("counts sets that differ together", () => {
    expect(problem({ sets: 12 }, { sets: 8, reps: 9 })).toBeUndefined();
    expect(problem({ sets: 12 }, { sets: 9, reps: 9 })).toBe("Push-ups: sets can be up to 20");
  });
});

describe("limits on a routine", () => {
  it("accepts the highest of everything", () => {
    const start = [{ weightKg: 1000, reps: 100 }];
    expect(routineProblem({ targetSets: 20, repMin: 100, repMax: 100, start })).toBeUndefined();
  });

  it.each([
    [{ targetSets: 21 }, "Sets can be up to 20"],
    [{ targetSets: 0 }, "Sets start at 1"],
    [{ repMax: 101 }, "Reps can be up to 100"],
    [{ start: [{ weightKg: 1001, reps: 8 }] }, "Weight can be up to 1000kg (2204.5lb)"],
  ])("explains what's wrong: %o", (changes, message) => {
    expect(routineProblem(changes)).toBe(message);
  });

  it("keeps pasted notes inside the limits", () => {
    const { days } = readNotes("Push\nBench Press 5000lb 30x500", {
      known: [],
      unit: "lb",
      newId: () => "d1",
    });
    const [exercise] = days[0].exercises;
    expect(routineProblem(exercise)).toBeUndefined();
  });
});

describe("weights in pounds", () => {
  it("can be typed up to the same limit", () => {
    const most = fromKg(MAX_WEIGHT_KG, "lb");
    expect(most).toBe(2204.5);
    expect(problem({ weightKg: toKg(most, "lb") })).toBeUndefined();
  });
});

describe("numbers saved before there were limits", () => {
  const old: PastWorkout = {
    ...workout({ reps: 999, sets: 30, weightKg: 1500 }),
    splitDayId: "d1",
    plan: null,
    localDate: "2026-12-28",
    startedAt: new Date("2026-12-28T01:00:00Z"),
    finishedAt: null,
  };

  it("fill in the next workout with numbers that can be saved", () => {
    const day = {
      id: "d1",
      name: "Push",
      weekdays: [],
      note: null,
      exercises: [{ name: "Push-ups", targetSets: 3, repMin: 6, repMax: 8 }],
    };
    const next = buildWorkout(day, [old], "2026-12-30", new Date("2026-12-30T01:00:00Z"), "new");
    expect(next.lines).toEqual([line({ reps: 100, sets: 20, weightKg: 1000, done: false })]);
    expect(latestSets([old])["push-ups"]).toEqual([{ reps: 100, sets: 20, weightKg: 1000 }]);
  });
});

describe("rangeMessage", () => {
  it("explains a number that was typed too high or too low", () => {
    expect(rangeMessage("Reps in each set", 999, 1, 100)).toBe("Reps in each set can be up to 100");
    expect(rangeMessage("Sets", 0, 1, 20)).toBe("Sets can't be below 1");
    expect(rangeMessage("Weight (lb)", 2204.5, 0, 2204.5)).toBeNull();
  });
});
