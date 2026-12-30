import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { STARTER_EXERCISES } from "@/lib/exercises";
import { readNotes } from "@/lib/read-notes";
import { mergeDays, newRoutine, routineSchema } from "@/lib/routine";
import { buildWorkout, type WeightUnit } from "@/lib/workout";

const known = STARTER_EXERCISES.map((e) => e.name);
const read = (text: string, unit: WeightUnit = "kg", own: string[] = []) => {
  let id = 0;
  return readNotes(text, { known: [...own, ...known], unit, newId: () => `d${id++}` });
};
//"Bench Press 3x8-10 60x8 60x8 55x10"
const short = (text: string, unit?: WeightUnit) =>
  read(text, unit).days.map((day) => [
    day.name,
    ...day.exercises.map((e) =>
      [e.name, `${e.targetSets}x${e.repMin}-${e.repMax}`, ...(e.start ?? []).map((s) => `${s.weightKg}x${s.reps}`)].join(" ")
    ),
  ]);
const one = (line: string, unit?: WeightUnit) => short(line, unit)[0]?.[1];

describe("a real gym note", () => {
  const result = read(readFileSync("tests/notes-sample.txt", "utf8"));

  it("finds every day and exercise", () => {
    expect(result.days.map((d) => [d.name, d.exercises.length])).toEqual([
      ["Push", 3], ["Legs", 3], ["Lower", 2],
    ]);
    expect(result.skipped).toEqual(["Gym log", "New year plan"]);
    expect(result.check).toEqual([]);
  });

  it("keeps the numbers and turns the note into a rep range", () => {
    expect(result.days[0].exercises[0]).toEqual({
      name: "Incline Smith Press", targetSets: 2, repMin: 6, repMax: 8,
      start: [{ weightKg: 40, reps: 6 }, { weightKg: 40, reps: 6 }],
    });
    expect(result.days[2].exercises[0]).toMatchObject({ name: "Hack Squat", repMin: 8, repMax: 12 });
    expect(result.days[1].exercises[1]).toMatchObject({ name: "Hip Abduction", repMin: 10, repMax: 12 });
  });

  it("can be saved, and Today starts from it", () => {
    expect(routineSchema.safeParse(newRoutine("r1", result.days)).success).toBe(true);
    const now = new Date("2026-12-30T00:00:00Z");
    const view = buildWorkout(result.days[0], [], "2026-12-30", now, "w1");
    expect(view.lines[0]).toEqual({ name: "Incline Smith Press", weightKg: 40, sets: 2, reps: 6, done: false });
  });
});

describe("ways people write sets", () => {
  it.each([
    ["Bench 60kg 3x8", "Bench Press 3x8-8 60x8 60x8 60x8"],
    ["Bench 3 x 8 @ 60", "Bench Press 3x8-8 60x8 60x8 60x8"],
    ["3x8 bench press 60kg", "Bench Press 3x8-8 60x8 60x8 60x8"],
    ["Bench press: 3 sets of 8-10 reps", "Bench Press 3x8-10"],
    ["Bench - 3 sets - 8 to 12 reps - 60 kg", "Bench Press 3x8-12 60x8 60x8 60x8"],
    ["12 reps x 3 sets dips", "Dips 3x12-12"],
    ["Cable fly: 3 sets, 12 reps, 15kg", "Cable Fly 3x12-12 15x12 15x12 15x12"],
    ["Bench 60x8, 60x8, 55x10", "Bench Press 3x8-10 60x8 60x8 55x10"],
    ["Bench 60kg 8/8/6", "Bench Press 3x6-8 60x8 60x8 60x6"],
    ["Bench 8, 8, 7, 60kg", "Bench Press 3x7-8 60x8 60x8 60x7"],
    ["OHP 40 8 8 6", "Overhead Press 3x6-8 40x8 40x8 40x6"],
    ["Row 3 x 8 x 60kg", "Row 3x8-8 60x8 60x8 60x8"],
    ["Bench 60kgx8x3", "Bench Press 3x8-8 60x8 60x8 60x8"],
    ["Squat 185x5x5", "Back Squat 5x5-5 185x5 185x5 185x5 185x5 185x5"],
    ["Pull ups bw+5kg 3x5", "Pull-ups 3x5-5 5x5 5x5 5x5"],
    ["Hack squat 80kg -> 85kg 2x8", "Hack Squat 2x8-8 85x8 85x8"],
    ["Calves 62,5kg 3×10", "Calf Raise 3x10-10 62.5x10 62.5x10 62.5x10"],
    ["Bench Press – 4 × 6–8 @ RPE 8 (rest 3 min)", "Bench Press 4x6-8"],
    ["dips 3xAMRAP", "Dips 3x6-8"],
    ["Curls 25s 3x12", "Bicep Curl 3x12-12 25x12 25x12 25x12"],
  ])("%s", (line, expected) => expect(one(line)).toBe(expected));

  it("uses the unit in the notes, then the person's own", () => {
    expect(one("Row 100lbs 1x8")).toBe("Row 1x8-8 45.36x8");
    expect(one("Row 1x8 @ 100", "lb")).toBe("Row 1x8-8 45.36x8");
  });
});

describe("ways people lay out days", () => {
  it("reads weekdays, bullets and numbered lists", () => {
    const { days } = read("Monday - Chest & Triceps\n- Bench 3x10\n\nMon/Thu: Upper\n1. Rows 3x8\n\nSunday rest");
    expect(days.map((d) => [d.name, d.weekdays, d.exercises.length])).toEqual([
      ["Chest & Triceps", [1], 1], ["Upper", [1, 4], 1],
    ]);
  });
  it("reads a day on one line", () =>
    expect(short("Push: bench 3x8, dips 3x10\nLegs: squats 5x5, rdl 3x8")).toEqual([
      ["Push", "Bench Press 3x8-8", "Dips 3x10-10"],
      ["Legs", "Back Squat 5x5-5", "Romanian Deadlift 3x8-8"],
    ]));
  it("reads sets on the lines below, as Strong shares them", () =>
    expect(short("Evening Workout\nThursday, 10 December 2026 at 17:00\n\nBench Press (Barbell)\nSet 1: 60 kg × 8\nSet 2: 55 kg × 10")).toEqual([
      ["Evening Workout", "Bench Press 2x8-10 60x8 55x10"],
    ]));
  it("reads tables and spreadsheets", () => {
    expect(short("| Day | Exercise | Sets | Reps | Weight (kg) |\n|---|---|---|---|---|\n| Push | Bench Press | 1 | 8 | 60 |\n| Pull | Barbell Row | 1 | 8 | 50 |")).toEqual([
      ["Push", "Bench Press 1x8-8 60x8"], ["Pull", "Barbell Row 1x8-8 50x8"],
    ]);
    expect(short("Push\nBench Press\t1\t8\t60")).toEqual([["Push", "Bench Press 1x8-8 60x8"]]);
  });
  it("reads names with no numbers", () =>
    expect(short("Legs\nSquat\nLeg press\n\nArms\nHammer curls")).toEqual([
      ["Legs", "Back Squat 2x6-8", "Leg Press 2x6-8"], ["Arms", "Hammer Curl 2x6-8"],
    ]));
  it("uses the newest of a day logged many times, and says so", () => {
    const { days, check } = read("PUSH 7/12\nBench 57.5kg 1x8\n\nPUSH 30/11\nBench 55kg 1x8");
    expect(days).toHaveLength(1);
    expect(days[0].exercises[0].start).toEqual([{ weightKg: 57.5, reps: 8 }]);
    expect(check).toEqual(["Push was there 2 times, so we used the newest one"]);
  });
});

describe("being honest about what it read", () => {
  it("lists lines it skipped and makes nothing up from prose", () => {
    const { days, skipped } = read("today i went to the gym and did some bench then went home. it was good.");
    expect(days).toEqual([]);
    expect(skipped).toHaveLength(1);
  });
  it("asks about anything that could mean two things", () =>
    expect(read("Plank 3x60s\nRow 8x60kg").check).toHaveLength(2));
  it("keeps the person's own names", () =>
    expect(read("tri pushdown 3x8", "kg", ["Tri Pushdown"]).days[0].exercises[0].name).toBe("Tri Pushdown"));
  it("copes with odd input", () => {
    for (const text of ["", "\n\n", "|||", "123", "x x x", "@@@ 5x", "Bench 0x0", "Bench 999x999 99999kg", "a".repeat(20_000), "1 ".repeat(10_000), "1,".repeat(10_000), `${"1 ".repeat(249)}\n`.repeat(40), `${"1x1 ".repeat(120)}\n`.repeat(40), `${"a-".repeat(249)}\n`.repeat(40), `${"day ".repeat(120)}\n`.repeat(40)]) {
      const { days } = read(text);
      if (days.length) expect(routineSchema.safeParse(newRoutine("r", days)).error?.issues).toBeUndefined();
    }
  });
});

it("replaces days with the same name and keeps their history", () => {
  const routine = newRoutine("r1", read("Push\nBench 3x8\n\nLegs\nSquat 3x5").days.map((d) => ({ ...d, id: `old-${d.name}`, weekdays: [2] })));
  const merged = mergeDays(routine, read("PUSH\nDips 3x8\n\nPull\nRows 3x8").days);
  expect(merged.days.map((d) => [d.id, d.weekdays, d.exercises[0].name])).toEqual([
    ["old-Push", [2], "Dips"], ["old-Legs", [2], "Back Squat"], ["d1", [], "Rows"],
  ]);
});
