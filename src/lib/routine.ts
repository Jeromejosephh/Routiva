import { z } from "zod";
import { STARTER_EXERCISES } from "@/lib/exercises";
import { LIMITS, MAX_REPS, MAX_SETS, MAX_WEIGHT_KG } from "@/lib/limits";

const id = z.string().min(1).max(40);
const text = z.string().transform((s) => s.trim().replace(/\s+/g, " "));

export const exerciseName = text.pipe(
  z
    .string()
    .min(1, "Give every exercise a name")
    .max(60, "Exercise names can be up to 60 characters")
);

const reps = z.number().int().min(1, LIMITS.repsLow).max(MAX_REPS, LIMITS.repsHigh);

//what someone could already do before they had any workouts here
const startSchema = z
  .array(
    z.object({
      weightKg: z.number().min(0, LIMITS.weightLow).max(MAX_WEIGHT_KG, LIMITS.weightHigh),
      reps,
    })
  )
  .min(1)
  .max(MAX_SETS, LIMITS.setsHigh);
export type OneSet = z.infer<typeof startSchema>[number];

const exerciseSchema = z
  .object({
    name: exerciseName,
    targetSets: z.number().int().min(1, LIMITS.setsLow).max(MAX_SETS, LIMITS.setsHigh),
    repMin: reps.nullable(),
    repMax: reps.nullable(),
    start: startSchema.optional(),
  })
  .superRefine(({ name, repMin, repMax }, ctx) => {
    if ((repMin === null) !== (repMax === null)) {
      ctx.addIssue({ code: "custom", message: `${name} needs both a lowest and a highest reps` });
    } else if (repMin !== null && repMax !== null && repMin > repMax) {
      ctx.addIssue({
        code: "custom",
        message: `${name}'s lowest reps can't be above its highest`,
      });
    }
  });

const daySchema = z
  .object({
    id,
    name: text.pipe(
      z.string().min(1, "Give every day a name").max(30, "Day names can be up to 30 characters")
    ),
    weekdays: z.array(z.number().int().min(0).max(6)).max(7),
    note: z.string().trim().max(200, "Notes can be up to 200 characters"),
    exercises: z
      .array(exerciseSchema)
      .max(30, "A day can have up to 30 exercises"),
  })
  .superRefine((day, ctx) => {
    const seen = new Set<string>();
    for (const { name } of day.exercises) {
      const key = name.toLowerCase();
      if (seen.has(key)) {
        ctx.addIssue({ code: "custom", message: `${name} is on ${day.name} twice` });
      }
      seen.add(key);
    }
  });

export const routineSchema = z.object({
  id,
  name: text.pipe(
    z.string().min(1, "Give your routine a name").max(50, "Routine names can be up to 50 characters")
  ),
  days: z
    .array(daySchema)
    .min(1, "Add at least one day")
    .max(14, "A routine can have up to 14 days"),
});

export type Routine = z.infer<typeof routineSchema>;
export type RoutineDay = Routine["days"][number];
export type RoutineExercise = RoutineDay["exercises"][number];

export const DEFAULT_REPS = { repMin: 6, repMax: 8 };

export const newRoutine = (id: string, days: RoutineDay[]): Routine => ({ id, name: "My routine", days });

export function repsText(repMin: number | null, repMax: number | null): string {
  if (repMin === null || repMax === null) return "";
  return repMin === repMax ? String(repMin) : `${repMin}–${repMax}`;
}

export function planText({
  targetSets,
  repMin,
  repMax,
}: Omit<RoutineExercise, "name">): string {
  const range = repsText(repMin, repMax);
  if (range) return `${targetSets} × ${range}`;
  return `${targetSets} ${targetSets === 1 ? "set" : "sets"}`;
}

export function emptyDay(id: string, name: string): RoutineDay {
  return { id, name, weekdays: [], note: "", exercises: [] };
}

type Template = {
  id: string; //used in setup links: /routine?start=full-body
  name: string;
  summary: string;
  days: { name: string; exercises: string[] }[];
};

const push = {
  name: "Push",
  exercises: ["Bench Press", "Incline Dumbbell Press", "Dumbbell Shoulder Press", "Lateral Raise", "Triceps Pushdown"],
};
const pull = {
  name: "Pull",
  exercises: ["Pull-ups", "Lat Pulldown", "Seated Cable Row", "Rear Delt Fly", "Bicep Curl"],
};
const legs = {
  name: "Legs",
  exercises: ["Back Squat", "Romanian Deadlift", "Leg Extension", "Leg Curl", "Calf Raise"],
};
const upper = {
  name: "Upper",
  exercises: ["Bench Press", "Barbell Row", "Dumbbell Shoulder Press", "Lat Pulldown", "Bicep Curl", "Triceps Pushdown"],
};
const lower = {
  name: "Lower",
  exercises: ["Leg Press", "Leg Curl", "Hip Thrust", "Leg Extension", "Calf Raise"],
};

export const TEMPLATES: Template[] = [
  {
    id: "full-body",
    name: "Full body",
    summary: "3 days a week",
    days: [
      { name: "Day A", exercises: ["Back Squat", "Bench Press", "Barbell Row", "Lateral Raise"] },
      { name: "Day B", exercises: ["Deadlift", "Overhead Press", "Lat Pulldown", "Leg Curl"] },
      { name: "Day C", exercises: ["Leg Press", "Incline Dumbbell Press", "Seated Cable Row", "Bicep Curl"] },
    ],
  },
  { id: "upper-lower", name: "Upper / Lower", summary: "2 or 4 days a week", days: [upper, lower] },
  { id: "push-pull-legs", name: "Push / Pull / Legs", summary: "3 or 6 days a week", days: [push, pull, legs] },
  {
    id: "five-day",
    name: "Push / Pull / Legs + Upper / Lower",
    summary: "5 days a week",
    days: [push, pull, legs, upper, lower],
  },
];

export const findTemplate = (id: string | undefined) => TEMPLATES.find((t) => t.id === id);

//true until someone has a routine or has ticked off their first exercise
export function needsSetup(
  hasRoutine: boolean,
  workouts: { lines: { done: boolean }[] }[]
): boolean {
  return !hasRoutine && !workouts.some((w) => w.lines.some((line) => line.done));
}

export function routineFromTemplate(template: Template, newId: () => string): Routine {
  return {
    id: newId(),
    name: template.name,
    days: template.days.map((day) => ({
      ...emptyDay(newId(), day.name),
      exercises: day.exercises.map((name) => ({ name, targetSets: 2, ...DEFAULT_REPS })),
    })),
  };
}

export function findExercises(query: string, names: string[], limit = 6): string[] {
  const search = query.trim().toLowerCase();
  if (!search) return [];
  const words = search.split(/\s+/);
  const matches = names.filter((name) =>
    words.every((word) => name.toLowerCase().includes(word))
  );
  const startsWith = (name: string) => name.toLowerCase().startsWith(search);
  return [
    ...matches.filter(startsWith),
    ...matches.filter((name) => !startsWith(name)),
  ].slice(0, limit);
}

//finds exercises by name whatever the capitals, and lists the ones to create
export function exerciseMatcher(
  existing: { id: string; name: string }[],
  newId: () => string
) {
  const ids = new Map(existing.map((e) => [e.name.toLowerCase(), e.id]));
  const bodyweight = new Set(
    STARTER_EXERCISES.filter((e) => e.isBodyweight).map((e) => e.name.toLowerCase())
  );
  const newExercises: { id: string; name: string; isBodyweight: boolean }[] = [];

  function idFor(name: string): string {
    const key = name.toLowerCase();
    const found = ids.get(key);
    if (found) return found;
    const id = newId();
    ids.set(key, id);
    newExercises.push({ id, name, isBodyweight: bodyweight.has(key) });
    return id;
  }

  return { idFor, newExercises };
}

//as it's stored, ready for the app
export function fromStored(stored: {
  targetSets: number;
  repMin: number | null;
  repMax: number | null;
  startSets: unknown;
  exercise: { name: string };
}): RoutineExercise {
  return {
    name: stored.exercise.name,
    targetSets: stored.targetSets,
    repMin: stored.repMin,
    repMax: stored.repMax,
    start: startSchema.safeParse(stored.startSets).data,
  };
}

//days read from notes take the place of ones with the same name, which keeps past workouts linked
export function mergeDays(routine: Routine, days: RoutineDay[]): Routine {
  const merged = [...routine.days];
  for (const day of days) {
    const index = merged.findIndex((d) => d.name.toLowerCase() === day.name.toLowerCase());
    if (index === -1) merged.push(day);
    else {
      const old = merged[index];
      merged[index] = {
        ...day,
        id: old.id,
        weekdays: day.weekdays.length ? day.weekdays : old.weekdays,
        note: day.note || old.note,
      };
    }
  }
  return { ...routine, days: merged };
}

//works out the database changes, keeping day ids so past workouts stay linked
export function planRoutineSave(
  routine: Routine,
  existingDayIds: string[],
  existingExercises: { id: string; name: string }[],
  newId: () => string
) {
  const { idFor, newExercises } = exerciseMatcher(existingExercises, newId);

  const dayExercises = routine.days.flatMap((day) =>
    day.exercises.map(({ name, targetSets, repMin, repMax, start }, order) => ({
      splitDayId: day.id,
      exerciseId: idFor(name),
      order,
      targetSets,
      repMin,
      repMax,
      startSets: start,
    }))
  );

  const days = routine.days.map((day, order) => ({
    id: day.id,
    name: day.name,
    order,
    weekdays: day.weekdays,
    note: day.note || null,
  }));
  const existing = new Set(existingDayIds);
  const kept = new Set(days.map((d) => d.id));

  return {
    newExercises,
    dayExercises,
    daysToCreate: days.filter((d) => !existing.has(d.id)),
    daysToUpdate: days.filter((d) => existing.has(d.id)),
    dayIdsToDelete: existingDayIds.filter((dayId) => !kept.has(dayId)),
  };
}
