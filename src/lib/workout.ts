import { z } from "zod";
import { LIMITS, MAX_REPS, MAX_SETS, MAX_WEIGHT_KG } from "@/lib/limits";
import { toLocalDate } from "@/lib/local-date";
import { exerciseName, type OneSet, type RoutineExercise } from "@/lib/routine";

export type WeightUnit = "kg" | "lb";
export type WorkoutSet = { weightKg: number; sets: number; reps: number };
export type { OneSet };

//how much one tap of + adds. Pounds use double, which matches real plates
export const WEIGHT_STEPS = [1, 1.25, 2.5, 5] as const;

const KG_PER_LB = 0.45359237;
const RESUME_WITHIN_MS = 6 * 60 * 60 * 1000;

const lineSchema = z
  .object({
    name: exerciseName,
    weightKg: z.number(),
    sets: z.number().int(),
    reps: z.number().int(),
    done: z.boolean(),
  })
  .superRefine(({ name, weightKg, sets, reps }, ctx) => {
    //names the exercise, as a whole workout saves at once
    const wrong = (limit: string) =>
      ctx.addIssue({
        code: "custom",
        message: `${name}: ${limit[0].toLowerCase()}${limit.slice(1)}`,
      });
    if (weightKg < 0) wrong(LIMITS.weightLow);
    if (weightKg > MAX_WEIGHT_KG) wrong(LIMITS.weightHigh);
    if (sets < 1) wrong(LIMITS.setsLow);
    if (sets > MAX_SETS) wrong(LIMITS.setsHigh);
    if (reps < 1) wrong(LIMITS.repsLow);
    if (reps > MAX_REPS) wrong(LIMITS.repsHigh);
  });

//what the routine asked for, kept with the workout so a later edit to the routine can be spotted
export const planSchema = z
  .array(
    z.object({
      name: z.string().max(60),
      sets: z.number().int().min(1).max(MAX_SETS),
      reps: z.number().int().min(1).max(MAX_REPS),
    })
  )
  .max(30);
export type PlanItem = z.infer<typeof planSchema>[number];

export const workoutSchema = z.object({
  id: z.string().min(1).max(40),
  splitDayId: z.string().min(1).max(40).nullable(),
  dayName: z.string().trim().min(1).max(30),
  localDate: z.string().refine(isRealDate, "Unknown date"),
  note: z.string().trim().max(1000, "Notes can be up to 1000 characters"),
  finished: z.boolean(),
  //when it really happened, which can be well before it saves
  startedAt: z.iso.datetime().optional(),
  finishedAt: z.iso.datetime().optional(),
  plan: planSchema.nullable().default(null),
  lines: z
    .array(lineSchema)
    .max(100, "A workout can have up to 100 lines")
    .superRefine((lines, ctx) => {
      //sets that differ are saved as separate lines
      const entry = toEntries(lines).find(({ sets }) => sets.length > MAX_SETS);
      if (entry) ctx.addIssue({ code: "custom", message: `${entry.name}: sets can be up to ${MAX_SETS}` });
    }),
});

export type Workout = z.infer<typeof workoutSchema>;
export type WorkoutLine = Workout["lines"][number];

export type PlannedDay = {
  id: string;
  name: string;
  weekdays: number[];
  note: string | null;
  exercises: RoutineExercise[];
};

export type PastWorkout = Omit<Workout, "note" | "startedAt" | "finishedAt"> & {
  note: string | null;
  startedAt: Date;
  finishedAt: Date | null;
};

export type RepRange = Pick<RoutineExercise, "repMin" | "repMax">;

//a workout ready to show, with what was done last time on the same day
export type WorkoutView = Workout & {
  lastDate: string | null;
  planNote: string | null;
  goals: Record<string, RepRange>;
  previous: Record<string, WorkoutSet[]>;
  fresh: WorkoutLine[]; //the whole day as it would start now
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

//one exercise as it's shown: every set on its own
export type Entry = { name: string; done: boolean; sets: OneSet[] };

export const eachSet = (lines: WorkoutSet[]): OneSet[] =>
  lines.flatMap(({ weightKg, reps, sets }) => Array.from({ length: sets }, () => ({ weightKg, reps })));

//saved lines group equal sets, so 8, 8, 6 is two lines but one exercise
export function toEntries(lines: WorkoutLine[]): Entry[] {
  const entries: Entry[] = [];
  for (const line of lines) {
    const last = entries.at(-1);
    if (last && sameName(last.name, line.name) && last.done === line.done) {
      last.sets.push(...eachSet([line]));
    } else {
      entries.push({ name: line.name, done: line.done, sets: eachSet([line]) });
    }
  }
  return entries;
}

export function toLines(entries: Entry[]): WorkoutLine[] {
  return entries.flatMap(({ name, done, sets }) => {
    const lines: WorkoutLine[] = [];
    for (const { weightKg, reps } of sets) {
      const last = lines.at(-1);
      if (last && last.weightKg === weightKg && last.reps === reps) last.sets++;
      else lines.push({ name, weightKg, sets: 1, reps, done });
    }
    return lines;
  });
}

//adds copies of the last set, or drops sets off the end
export function resize(sets: OneSet[], count: number): OneSet[] {
  return Array.from({ length: count }, (_, i) => sets[i] ?? sets[sets.length - 1]);
}

//"50kg" and "3×8", or "8, 8, 6" when the sets differed
export function describeSets(sets: OneSet[], isBodyweight: boolean, unit: WeightUnit) {
  const range = (values: number[]) => [Math.min(...values), Math.max(...values)];
  const [light, heavy] = range(sets.map((s) => s.weightKg));
  const [low, high] = range(sets.map((s) => s.reps));
  const top = formatWeight(heavy, isBodyweight, unit);

  let weight = top;
  if (light !== heavy) {
    weight = isBodyweight
      ? `${formatWeight(light, true, unit)} to ${top}`
      : `${fromKg(light, unit)}–${top}`;
  }
  let reps = `${sets.length}×${low}`;
  if (low !== high) {
    //a long list wouldn't fit on a phone
    reps = sets.length > 5 ? `${reps}–${high}` : sets.map((s) => s.reps).join(", ");
  }
  return { weight, reps };
}

const sameName = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();
const find = <T extends { name: string }>(list: T[] | null | undefined, name: string) =>
  list?.find((item) => sameName(item.name, name));

//numbers still to do follow the routine when it asks for something different
function follow(lines: WorkoutLine[], was: PlanItem | undefined, now: PlanItem): WorkoutLine[] {
  if (!was || (was.sets === now.sets && was.reps === now.reps)) return lines;
  const sets = eachSet(lines);
  return toLines([
    {
      name: lines[0].name,
      done: false,
      sets: resize(sets, was.sets === now.sets ? sets.length : now.sets).map((set) =>
        set.reps === was.reps ? { ...set, reps: now.reps } : set
      ),
    },
  ]);
}

//brings a workout that's still going up to date with the routine.
//Anything done, skipped or added today stays that way
export function applyRoutine(
  workout: Pick<Workout, "lines" | "plan">,
  routine: { plan: PlanItem[]; fresh: WorkoutLine[] }
): WorkoutLine[] {
  const { plan: before } = workout;
  const { plan: after, fresh } = routine;
  if (JSON.stringify(before) === JSON.stringify(after)) return workout.lines;

  const groups: WorkoutLine[][] = [];
  for (const line of workout.lines) {
    const group = groups.find(([first]) => sameName(first.name, line.name));
    if (group) group.push(line);
    else groups.push([line]);
  }

  const kept = groups
    .filter(
      (group) =>
        find(after, group[0].name) ||
        !find(before, group[0].name) ||
        group.some((line) => line.done)
    )
    .map((group) => {
      const now = find(after, group[0].name);
      if (!now || group.some((line) => line.done)) return group;
      return follow(group, find(before, now.name), now);
    });

  //the routine's exercises swap places among themselves, so extras stay put
  const inPlan = after.flatMap(({ name }) => kept.filter(([line]) => sameName(line.name, name)));
  const ordered = kept.map((group) => (inPlan.includes(group) ? inPlan : null));
  let next = 0;
  const result = ordered.map((list, i) => (list ? list[next++] : kept[i]));

  after.forEach(({ name }, index) => {
    //in the old plan but not here means it was skipped today
    if (find(before, name) || result.some(([line]) => sameName(line.name, name))) return;
    const above = after
      .slice(0, index)
      .map((item) => result.findIndex(([line]) => sameName(line.name, item.name)));
    result.splice(
      Math.max(-1, ...above) + 1,
      0,
      fresh.filter((line) => sameName(line.name, name))
    );
  });
  return result.flat();
}

//changes this device hasn't saved yet, on top of the stored copy
export function withDraft(view: WorkoutView, draft: Workout): WorkoutView {
  const merged = { ...view, ...draft };
  if (draft.finished || view.finished || !view.plan) return merged;
  return {
    ...merged,
    lines: applyRoutine(draft, { plan: view.plan, fresh: view.fresh }),
    plan: view.plan,
  };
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
  const askedFor: Record<string, PlanItem | undefined> = {};
  for (const workout of earlier) {
    for (const [key, sets] of Object.entries(doneSets(workout))) {
      if (previous[key]) continue;
      previous[key] = sets;
      askedFor[key] = find(workout.plan, key);
    }
  }

  const exercises = day?.exercises ?? [];
  const plan = exercises.map(({ name, targetSets, repMin }) => ({
    name,
    sets: targetSets,
    reps: repMin ?? 8,
  }));
  const fresh = plan.flatMap((item) => {
    const { name, sets, reps } = item;
    const last = previous[name.toLowerCase()];
    if (!last) {
      //never done here: begin with what their notes said
      const start = find(exercises, name)?.start ?? [{ weightKg: 0, reps }];
      return toLines([{ name, done: false, sets: resize(start, sets) }]);
    }
    return follow(
      last.map((set) => ({ name, ...set, done: false })),
      askedFor[name.toLowerCase()],
      item
    );
  });

  let lines = fresh;
  if (saved) lines = day && !saved.finished ? applyRoutine(saved, { plan, fresh }) : saved.lines;

  return {
    id: saved?.id ?? newId,
    splitDayId: dayId,
    dayName: day?.name ?? saved?.dayName ?? "Workout",
    localDate: saved?.localDate ?? today,
    note: saved?.note ?? "",
    finished: saved?.finished ?? false,
    startedAt: saved?.startedAt.toISOString(),
    finishedAt: saved?.finishedAt?.toISOString(),
    plan: saved?.finished ? saved.plan : day && plan,
    lines,
    lastDate: earlier[0]?.localDate ?? null,
    planNote: day?.note ?? null,
    goals: Object.fromEntries(
      exercises.map(({ name, repMin, repMax }) => [name.toLowerCase(), { repMin, repMax }])
    ),
    previous,
    fresh,
  };
}

function doneSets(workout: PastWorkout): Record<string, WorkoutSet[]> {
  const byName: Record<string, WorkoutSet[]> = {};
  for (const { name, weightKg, sets, reps, done } of workout.lines) {
    if (!done) continue;
    const list = (byName[name.toLowerCase()] ??= []);
    //numbers saved before there were limits would stop the next workout from saving
    const room = MAX_SETS - list.reduce((total, line) => total + line.sets, 0);
    if (room < 1) continue;
    list.push({
      weightKg: Math.min(weightKg, MAX_WEIGHT_KG),
      sets: Math.min(sets, room),
      reps: Math.min(reps, MAX_REPS),
    });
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

//every set reached the top of its rep range last time, so it's time for more weight
export function isReadyForMore(
  previous: WorkoutSet[] | undefined,
  repMax: number | null | undefined,
  currentKg: number,
  isBodyweight: boolean
): boolean {
  if (!previous?.length || !repMax || isBodyweight) return false;
  const heaviest = Math.max(...previous.map((set) => set.weightKg));
  return heaviest > 0 && currentKg <= heaviest && previous.every((set) => set.reps >= repMax);
}

//one more rep than last time's weakest set, until every set reaches the top of the range
export function withMoreReps(
  current: OneSet[],
  previous: WorkoutSet[] | undefined,
  repMax: number | null | undefined,
  isBodyweight: boolean
): OneSet[] | null {
  if (!previous?.length || !repMax) return null;
  const heaviest = (sets: { weightKg: number }[]) => Math.max(...sets.map((set) => set.weightKg));
  const weightKg = heaviest(current);
  if (weightKg !== heaviest(previous) || (weightKg === 0 && !isBodyweight)) return null;

  const target = Math.min(...previous.map((set) => set.reps)) + 1;
  if (target > repMax || current.every((set) => set.reps >= target)) return null;
  return current.map((set) => ({ ...set, reps: Math.max(set.reps, target) }));
}
