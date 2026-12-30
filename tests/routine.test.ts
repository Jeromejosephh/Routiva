import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  findExercises,
  findTemplate,
  needsSetup,
  planRoutineSave,
  planText,
  routineFromTemplate,
  routineSchema,
  TEMPLATES,
  type Routine,
} from "@/lib/routine";

const { getServerSession, findSplit, transaction } = vi.hoisted(() => ({
  getServerSession: vi.fn(),
  findSplit: vi.fn(),
  transaction: vi.fn(),
}));
vi.mock("next-auth", () => ({ getServerSession }));
vi.mock("next/cache", () => ({ revalidatePath: () => {} }));
vi.mock("@/lib/db", () => ({
  prisma: {
    user: { findUnique: async () => ({ id: "u1" }) },
    split: { findUnique: findSplit },
    exercise: { findMany: async () => [] },
    $transaction: transaction,
  },
}));
const { saveRoutine } = await import("@/app/(app)/routine/actions");

const routine = (changes: Partial<Routine> = {}): Routine => ({
  id: "r1",
  name: "My routine",
  days: [
    {
      id: "d1",
      name: "Leg stuff",
      weekdays: [1, 4],
      note: "",
      exercises: [{ name: "Hack Squat", targetSets: 2, repMin: 6, repMax: 8 }],
    },
  ],
  ...changes,
});
const withExercises = (...names: string[]) =>
  routine({
    days: [
      {
        ...routine().days[0],
        exercises: names.map((name) => ({ name, targetSets: 2, repMin: 6, repMax: 8 })),
      },
    ],
  });
const errorFor = (value: unknown) =>
  routineSchema.safeParse(value).error?.issues[0].message;

describe("routineSchema", () => {
  it("accepts any day name and exercises that aren't in the list", () => {
    expect(routineSchema.safeParse(withExercises("Zercher Carry")).success).toBe(true);
  });

  it("tidies spaces in names", () => {
    const parsed = routineSchema.parse(withExercises("  Hack   Squat "));
    expect(parsed.days[0].exercises[0].name).toBe("Hack Squat");
  });

  it("explains what's wrong", () => {
    expect(errorFor(routine({ days: [] }))).toBe("Add at least one day");
    expect(errorFor(routine({ name: " " }))).toBe("Give your routine a name");
    expect(errorFor(routine({ days: [{ ...routine().days[0], name: "" }] }))).toBe(
      "Give every day a name"
    );
    expect(errorFor(withExercises("Dips", "dips"))).toBe(
      "dips is on Leg stuff twice"
    );
  });
});

describe("rep ranges", () => {
  const withRange = (repMin: number | null, repMax: number | null) =>
    routine({
      days: [
        {
          ...routine().days[0],
          exercises: [{ name: "Row", targetSets: 3, repMin, repMax }],
        },
      ],
    });

  it("can be a range, one number or left out", () => {
    for (const [min, max] of [[6, 8], [5, 5], [null, null]] as const) {
      expect(errorFor(withRange(min, max))).toBeUndefined();
    }
  });

  it("can't be back to front or half filled in", () => {
    expect(errorFor(withRange(10, 8))).toBe("Row's lowest reps can't be above its highest");
    expect(errorFor(withRange(null, 8))).toBeTruthy();
  });

  it("reads simply", () => {
    expect(planText({ targetSets: 3, repMin: 6, repMax: 8 })).toBe("3 × 6–8");
    expect(planText({ targetSets: 3, repMin: 5, repMax: 5 })).toBe("3 × 5");
    expect(planText({ targetSets: 1, repMin: null, repMax: null })).toBe("1 set");
  });
});

describe("templates", () => {
  it.each(TEMPLATES.map((t) => [t.name, t] as const))("%s is valid", (_name, t) => {
    let n = 0;
    const made = routineFromTemplate(t, () => `id${n++}`);
    expect(routineSchema.safeParse(made).error).toBeUndefined();
    expect(new Set([made.id, ...made.days.map((d) => d.id)]).size).toBe(
      made.days.length + 1
    );
  });
});

describe("findExercises", () => {
  const names = ["Leg Curl", "Bicep Curl", "Curl Bar Row"];

  it("matches any word order and puts names that start with the search first", () => {
    expect(findExercises("curl", names)).toEqual([
      "Curl Bar Row",
      "Leg Curl",
      "Bicep Curl",
    ]);
    expect(findExercises("curl leg", names)).toEqual(["Leg Curl"]);
  });

  it("shows nothing for an empty search", () => {
    expect(findExercises("  ", names)).toEqual([]);
  });
});

describe("planRoutineSave", () => {
  let n = 0;
  const newId = () => `new${n++}`;
  beforeEach(() => {
    n = 0;
  });

  it("reuses an exercise the user already has, whatever the capitals", () => {
    const plan = planRoutineSave(withExercises("hack squat"), [], [
      { id: "e1", name: "Hack Squat" },
    ], newId);
    expect(plan.newExercises).toEqual([]);
    expect(plan.dayExercises).toEqual([
      { splitDayId: "d1", exerciseId: "e1", order: 0, targetSets: 2, repMin: 6, repMax: 8 },
    ]);
  });

  it("creates a new exercise once, even when two days use it", () => {
    const day = routine().days[0];
    const plan = planRoutineSave(
      routine({ days: [day, { ...day, id: "d2", name: "Lower" }] }),
      [],
      [],
      newId
    );
    expect(plan.newExercises).toEqual([
      { id: "new0", name: "Hack Squat", isBodyweight: false },
    ]);
    expect(plan.dayExercises.map((d) => d.exerciseId)).toEqual(["new0", "new0"]);
  });

  it("knows which starter exercises use bodyweight", () => {
    const plan = planRoutineSave(withExercises("Pull-ups"), [], [], newId);
    expect(plan.newExercises[0].isBodyweight).toBe(true);
  });

  it("keeps existing days so their past workouts stay linked", () => {
    const day = routine().days[0];
    const plan = planRoutineSave(
      routine({ days: [{ ...day, id: "d3" }, day] }),
      ["d1", "d2"],
      [],
      newId
    );
    expect(plan.daysToCreate.map((d) => [d.id, d.order])).toEqual([["d3", 0]]);
    expect(plan.daysToUpdate.map((d) => [d.id, d.order])).toEqual([["d1", 1]]);
    expect(plan.dayIdsToDelete).toEqual(["d2"]);
  });
});

describe("saveRoutine", () => {
  beforeEach(() => {
    getServerSession.mockReset().mockResolvedValue({ user: { id: "u1" } });
    findSplit.mockReset().mockResolvedValue(null);
    transaction.mockReset();
  });

  it("refuses when signed out", async () => {
    getServerSession.mockResolvedValue(null);
    expect((await saveRoutine(routine())).error).toMatch(/signed out/);
    expect(transaction).not.toHaveBeenCalled();
  });

  it("refuses to touch someone else's routine", async () => {
    findSplit.mockResolvedValue({ userId: "u2", days: [] });
    expect((await saveRoutine(routine())).error).toBe("Routine not found");
    expect(transaction).not.toHaveBeenCalled();
  });

  it("returns the reason when the routine isn't valid", async () => {
    expect((await saveRoutine(routine({ days: [] }))).error).toBe(
      "Add at least one day"
    );
    expect((await saveRoutine(null)).error).toBeTruthy();
  });
});

describe("first-time setup", () => {
  it("finds the template a setup link asks for", () => {
    expect(findTemplate("full-body")?.name).toBe("Full body");
    expect(findTemplate("nope")).toBeUndefined();
    expect(findTemplate(undefined)).toBeUndefined();
  });

  it("gives every template its own link", () => {
    const ids = TEMPLATES.map((t) => t.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("only asks people who have no routine and have never logged anything", () => {
    expect(needsSetup(false, [])).toBe(true);
    expect(needsSetup(true, [])).toBe(false);
    expect(needsSetup(false, [{ lines: [{ done: true }] }])).toBe(false);
    expect(needsSetup(false, [{ lines: [{ done: false }] }])).toBe(true);
  });
});
