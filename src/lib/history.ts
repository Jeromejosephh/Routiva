import { formatLocalDate, startOfWeek } from "@/lib/local-date";
import type { WorkoutLine, WorkoutSet } from "@/lib/workout";

//one exercise on one workout, done sets only
export type ExerciseEntry = {
  workoutId: string;
  localDate: string;
  dayName: string;
  sets: WorkoutSet[];
};
export type Metric = "weight" | "max" | "reps";

//estimated one-rep max (Epley)
export function estimateMax(weightKg: number, reps: number): number {
  return reps === 1 ? weightKg : weightKg * (1 + reps / 30);
}

export function bestOf(sets: WorkoutSet[], metric: Metric): number {
  return Math.max(
    ...sets.map(({ weightKg, reps }) => {
      if (metric === "reps") return reps;
      return metric === "max" ? estimateMax(weightKg, reps) : weightKg;
    })
  );
}

//a line needs two workouts, and a weight of 0 is one that wasn't filled in
export function isChartable(entries: ExerciseEntry[], metric: Metric): boolean {
  return entries.filter(({ sets }) => bestOf(sets, metric) > 0).length >= 2;
}

//entries are oldest first
export function chartPoints(entries: ExerciseEntry[], metric: Metric) {
  const byDate = new Map<string, number>();
  for (const { localDate, sets } of entries) {
    const best = bestOf(sets, metric);
    if (best === 0) continue;
    byDate.set(localDate, Math.max(best, byDate.get(localDate) ?? best));
  }
  return [...byDate].map(([localDate, value]) => ({ localDate, value }));
}

export function addDays(localDate: string, days: number): string {
  const date = new Date(`${localDate}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

export function weeklyTotals(
  workouts: { localDate: string; lines: Omit<WorkoutLine, "name">[] }[],
  today: string,
  weeks: number
) {
  const thisWeek = startOfWeek(today, "monday");
  const totals = Array.from({ length: weeks }, (_, i) => ({
    weekStart: addDays(thisWeek, (i - weeks + 1) * 7),
    workouts: 0,
    volumeKg: 0,
  }));
  const byWeek = new Map(totals.map((total) => [total.weekStart, total]));
  for (const { localDate, lines } of workouts) {
    const total = byWeek.get(startOfWeek(localDate, "monday"));
    const done = lines.filter((line) => line.done);
    if (!total || done.length === 0) continue;
    total.workouts++;
    total.volumeKg += done.reduce((sum, l) => sum + l.weightKg * l.sets * l.reps, 0);
  }
  return totals;
}

//a few round numbers that cover the data, for the chart's side labels
export function niceTicks(min: number, max: number): number[] {
  const spread = max - min || Math.max(1, max * 0.1);
  const size = 10 ** Math.floor(Math.log10(spread / 3));
  const step = [1, 2, 2.5, 5, 10].map((n) => n * size).find((s) => spread / s <= 3)!;
  const first = Math.max(0, Math.floor(min / step));
  const last = Math.max(first + 1, Math.ceil(max / step));
  return Array.from({ length: last - first + 1 }, (_, i) =>
    Number(((first + i) * step).toPrecision(12))
  );
}

export function dateWithYear(localDate: string, today: string): string {
  const year = localDate.slice(0, 4);
  const text = formatLocalDate(localDate);
  return year === today.slice(0, 4) ? text : `${text} ${year}`;
}

function csvCell(value: string | number): string {
  if (typeof value === "number") return String(value);
  //a leading = + - or @ would run as a formula in a spreadsheet
  const safe = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
  return /[",\r\n]/.test(safe) ? `"${safe.replaceAll('"', '""')}"` : safe;
}

export function workoutsCsv(
  workouts: { localDate: string; dayName: string; note: string | null; lines: WorkoutLine[] }[]
): string {
  const rows = workouts.flatMap(({ localDate, dayName, note, lines }) =>
    lines.map((l) =>
      [localDate, dayName, l.name, l.weightKg, l.sets, l.reps, l.done ? "Yes" : "No", note ?? ""]
        .map(csvCell)
        .join(",")
    )
  );
  return ["Date,Workout,Exercise,Weight (kg),Sets,Reps,Done,Note", ...rows, ""].join("\r\n");
}
