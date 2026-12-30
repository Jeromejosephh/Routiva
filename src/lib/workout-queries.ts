import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import { STARTER_EXERCISES } from "@/lib/exercises";
import type { Best } from "@/lib/summary";
import { planSchema, type PastWorkout } from "@/lib/workout";

//a workout someone opened but never ticked anything on isn't history
export const SOME_DONE = { logs: { some: { done: true } } } satisfies Prisma.WorkoutSessionWhereInput;

//newest first
export async function findWorkouts(
  where: Prisma.WorkoutSessionWhereInput & { userId: string },
  take?: number
): Promise<PastWorkout[]> {
  const sessions = await prisma.workoutSession.findMany({
    where,
    orderBy: [{ localDate: "desc" }, { startedAt: "desc" }],
    take,
    include: {
      logs: {
        orderBy: { order: "asc" },
        include: { exercise: { select: { name: true } } },
      },
    },
  });
  return sessions.map((session) => ({
    id: session.id,
    splitDayId: session.splitDayId,
    dayName: session.dayName,
    localDate: session.localDate,
    note: session.note,
    startedAt: session.startedAt,
    finishedAt: session.finishedAt,
    finished: session.finishedAt !== null,
    plan: planSchema.safeParse(session.plan).data ?? null,
    lines: session.logs.map((log) => ({
      name: log.exercise.name,
      weightKg: Number(log.weightKg),
      sets: log.sets,
      reps: log.reps,
      done: log.done,
    })),
  }));
}

//each exercise's best before today, by lower-case name
export async function findBests(
  userId: string,
  exercises: { id: string; name: string }[],
  notIn: string[]
): Promise<Record<string, Best>> {
  const groups = await prisma.exerciseLog.groupBy({
    by: ["exerciseId", "weightKg"],
    where: { done: true, sessionId: { notIn }, session: { userId } },
    _max: { reps: true },
    orderBy: { weightKg: "asc" },
  });
  const names = new Map(exercises.map((e) => [e.id, e.name.toLowerCase()]));
  //lightest first, so the heaviest is what's left
  return Object.fromEntries(
    groups.map((g) => [
      names.get(g.exerciseId)!,
      { weightKg: Number(g.weightKg), reps: g._max.reps! },
    ])
  );
}

//what the exercise picker and weight buttons need to know
export async function findExerciseOptions(userId: string) {
  const own = await prisma.exercise.findMany({
    where: { userId },
    select: { id: true, name: true, isBodyweight: true, weightStepKg: true, isArchived: true },
    orderBy: { name: "asc" },
  });
  const ownKeys = new Set(own.map((e) => e.name.toLowerCase()));
  const starters = STARTER_EXERCISES.filter((e) => !ownKeys.has(e.name.toLowerCase()));

  return {
    own,
    names: [
      ...own.filter((e) => !e.isArchived).map((e) => e.name),
      ...starters.map((e) => e.name),
    ],
    info: Object.fromEntries([
      ...starters.map((e) => [
        e.name.toLowerCase(),
        { isBodyweight: e.isBodyweight ?? false, stepKg: 2.5 },
      ]),
      ...own.map((e) => [
        e.name.toLowerCase(),
        { isBodyweight: e.isBodyweight, stepKg: Number(e.weightStepKg) },
      ]),
    ]),
  };
}
