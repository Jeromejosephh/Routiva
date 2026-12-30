import { describe, expect, it } from "vitest";
import { clock, restLabel } from "@/lib/rest";
import { summarise } from "@/lib/summary";

const line = (name: string, weightKg: number, reps = 8, done = true) => ({
  name,
  weightKg,
  sets: 2,
  reps,
  done,
});
const isBodyweight = (name: string) => name === "Pull-ups";
const start = "2026-12-30T06:00:00.000Z";
const run = (
  lines: ReturnType<typeof line>[],
  bests: Record<string, { weightKg: number; reps: number }> = {},
  end = "2026-12-30T06:48:20.000Z"
) => summarise({ lines, startedAt: start, finishedAt: end }, bests, isBodyweight);

describe("summarise", () => {
  it("adds up time and weight for what was done", () => {
    const made = run([line("Squat", 80), line("Row", 50, 8, false), line("Pull-ups", 5)]);
    expect(made.time).toBe("48 min");
    expect(made.volumeKg).toBe(80 * 16 + 5 * 16);
  });

  it("writes short and long times simply", () => {
    expect(run([], {}, "2026-12-30T06:00:20.000Z").time).toBe("< 1 min");
    expect(run([], {}, "2026-12-30T07:05:00.000Z").time).toBe("1 h 5 min");
    expect(run([], {}, "2026-12-30T05:00:00.000Z").time).toBeNull();
  });

  it("finds records against every earlier workout", () => {
    const bests = {
      squat: { weightKg: 77.5, reps: 10 },
      row: { weightKg: 50, reps: 8 },
      "pull-ups": { weightKg: 0, reps: 9 },
    };
    expect(run([line("Squat", 80), line("Row", 50), line("Pull-ups", 0, 10)], bests).records).toEqual([
      { name: "Squat", weightKg: 80, reps: 8 },
      { name: "Pull-ups", weightKg: 0, reps: 10 },
    ]);
  });

  it("doesn't call a first try a record, or anything not done", () => {
    expect(run([line("Squat", 80)]).records).toEqual([]);
    expect(run([line("Squat", 80, 8, false)], { squat: { weightKg: 50, reps: 8 } }).records).toEqual([]);
  });
});

describe("rest timer text", () => {
  it("reads like a clock", () => {
    expect([clock(120), clock(65), clock(9), clock(0)]).toEqual(["2:00", "1:05", "0:09", "0:00"]);
  });

  it("names each choice", () => {
    expect([0, 30, 60, 90, 120].map(restLabel)).toEqual([
      "Off",
      "30 sec",
      "1 min",
      "1 min 30 sec",
      "2 min",
    ]);
  });
});
