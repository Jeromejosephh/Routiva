import { z } from "zod";
import { toLocalDate } from "@/lib/local-date";
import { exerciseName } from "@/lib/routine";

export type WeightUnit = "kg" | "lb";
export type WorkoutSet = { weightKg: number; sets: number; reps: number };

//how much one tap of + adds. Pounds use double, which matches real plates
export const WEIGHT_STEPS = [1, 1.25, 2.5, 5] as const;

const KG_PER_LB = 0.45359237;
const RESUME_WITHIN_MS = 6 * 60 * 60 * 1000;

const lineSchema = z.object({
  name: exerciseName,
  weightKg: z.number().min(0, "Weight can't be below 0").max(2000, "That weight is too high"),
  sets: z.number().int().min(1).max(50),
  reps: z.number().int().min(1).max(999),
  done: z.boolean(),
});

export const workoutSchema = z.object({
  id: z.string().min(1).max(40),
  splitDayId: z.string().min(1).max(40).nullable(),
  dayName: z.string().trim().min(1).max(30),
  localDate: z.string().refine(isRealDate, "Unknown date"),
  note: z.string().trim().max(1000, "Notes can be up to 1000 characters"),
  finished: z.boolean(),
  lines: z.array(lineSchema).max(100, "A workout can have up to 100 lines"),
});

export type Workout = z.infer<typeof workoutSchema>;
export type WorkoutLine = Workout["lines"][number];

export type PlannedDay = {
  id: string;
  name: string;
  weekdays: number[];
  targetReps: number | null;
  note: string | null;
  exercises: { name: string; targetSets: number }[];
};

export type PastWorkout = Omit<Workout, "note"> & {
  note: string | null;
  startedAt: Date;
};

//a workout ready to show, with what was done last time on the same day
export type WorkoutView = Workout & {
  lastDate: string | null;
  planNote: string | null;
  targetReps: number | null;
  previous: Record<string, WorkoutSet[]>;
};

function isRealDate(value: string): boolean {
  const date = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

export function isFutureDate(localDate: string, timeZone: string, now = new Date()): boolean {
  return localDate > toLocalDate(now, timeZone);
}

export function toKg(weight: number, unit: WeightUnit): number {
  const kg = unit === "lb" ? weight * KG_PER_LB : weight;
  return Math.round(kg * 100) / 100;
}

export function fromKg(kg: number, unit: WeightUnit): number {
  //stored kg has 2 decimals, so snapping to a quarter pound gives back what was typed
  return unit === "lb" ? Math.round((kg / KG_PER_LB) * 4) / 4 : kg;
}

export function stepFor(stepKg: number, unit: WeightUnit): number {
  return unit === "lb" ? stepKg * 2 : stepKg;
}

export function formatWeight(weightKg: number, isBodyweight: boolean, unit: WeightUnit): string {
  const weight = fromKg(weightKg, unit);
  if (!isBodyweight) return `${weight}${unit}`;
  return weight === 0 ? "BW" : `+${weight}${unit}`;
}

const anyDone = (workout: PastWorkout) => workout.lines.some((line) => line.done);

function isOpen(workout: PastWorkout, today: string, now: Date): boolean {
  if (workout.localDate === today) return true;
  //training past midnight continues the same workout
  return (
    !workout.finished && now.getTime() - workout.startedAt.getTime() < RESUME_WITHIN_MS
  );
}

//workouts are newest first; a null dayId means a workout outside the routine
export function pickDay(
  days: PlannedDay[],
  workouts: PastWorkout[],
  today: string,
  now: Date
): { dayId: string | null; isRestDay: boolean } {
  const started = workouts.filter(anyDone);
  const inRoutine = (w: PastWorkout) => days.some((d) => d.id === w.splitDayId);

  const current = started.find(
    (w) => !w.finished && isOpen(w, today, now) && (w.splitDayId === null || inRoutine(w))
  );
  if (current) return { dayId: current.splitDayId, isRestDay: false };
  if (days.length === 0) return { dayId: null, isRestDay: false };

  const doneToday = new Set(
    started.filter((w) => w.localDate === today).map((w) => w.splitDayId)
  );
  const weekday = new Date(`${today}T00:00:00Z`).getUTCDay();
  const planned = days.filter((d) => d.weekdays.includes(weekday));
  const match = planned.find((d) => !doneToday.has(d.id)) ?? planned[0];
  if (match) return { dayId: match.id, isRestDay: false };

  const last = started.find(inRoutine);
  const lastIndex = days.findIndex((d) => d.id === last?.splitDayId);
  if (last?.localDate === today) return { dayId: last.splitDayId, isRestDay: false };
  return {
    dayId: days[(lastIndex + 1) % days.length].id,
    isRestDay: days.every((d) => d.weekdays.length > 0),
  };
}

export function buildWorkout(
  day: PlannedDay | null,
  workouts: PastWorkout[],
  today: string,
  now: Date,
  newId: string
): WorkoutView {
  const dayId = day?.id ?? null;
  const same = workouts.filter((w) => w.splitDayId === dayId);
  const saved = same.find((w) => isOpen(w, today, now));
  const earlier = day ? same.filter((w) => w !== saved && anyDone(w)) : [];

  const previous: WorkoutView["previous"] = {};
  for (const workout of earlier) {
    for (const [key, sets] of Object.entries(doneSets(workout))) previous[key] ??= sets;
  }

  const planned = (day?.exercises ?? []).flatMap(({ name, targetSets }) =>
    (
      previous[name.toLowerCase()] ?? [
        { weightKg: 0, sets: targetSets, reps: day?.targetReps ?? 8 },
      ]
    ).map((set) => ({ name, ...set, done: false }))
  );

  return {
    id: saved?.id ?? newId,
    splitDayId: dayId,
    dayName: day?.name ?? saved?.dayName ?? "Workout",
    localDate: saved?.localDate ?? today,
    note: saved?.note ?? "",
    finished: saved?.finished ?? false,
    lines: saved?.lines ?? planned,
    lastDate: earlier[0]?.localDate ?? null,
    planNote: day?.note ?? null,
    targetReps: day?.targetReps ?? null,
    previous,
  };
}

function doneSets(workout: PastWorkout): Record<string, WorkoutSet[]> {
  const byName: Record<string, WorkoutSet[]> = {};
  for (const { name, weightKg, sets, reps, done } of workout.lines) {
    if (done) (byName[name.toLowerCase()] ??= []).push({ weightKg, sets, reps });
  }
  return byName;
}

//the latest numbers for each exercise on any day, for exercises added by hand
export function latestSets(workouts: PastWorkout[]): Record<string, WorkoutSet[]> {
  const latest: Record<string, WorkoutSet[]> = {};
  for (const workout of workouts) {
    for (const [key, sets] of Object.entries(doneSets(workout))) latest[key] ??= sets;
  }
  return latest;
}

export function isReadyForMore(
  previous: WorkoutSet[] | undefined,
  targetReps: number | null,
  currentKg: number
): boolean {
  if (!previous?.length || targetReps === null) return false;
  const heaviest = Math.max(...previous.map((set) => set.weightKg));
  return previous.every((set) => set.reps >= targetReps) && currentKg <= heaviest;
}
