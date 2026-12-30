import type { Metadata } from "next";
import TimezoneSync from "@/components/TimezoneSync";
import WorkoutScreen from "@/components/WorkoutScreen";
import { requireUser } from "@/lib/auth-helpers";
import { prisma } from "@/lib/db";
import { STARTER_EXERCISES } from "@/lib/exercises";
import { isValidTimeZone, toLocalDate } from "@/lib/local-date";
import {
  buildWorkout,
  latestSets,
  pickDay,
  type PastWorkout,
  type PlannedDay,
} from "@/lib/workout";

export const metadata: Metadata = {
  title: "Today",
  description: "Today's workout.",
  alternates: {
    canonical: "/dashboard",
  },
};

//enough to find last time's numbers for every day of a long routine
const RECENT_WORKOUTS = 60;

export default async function TodayPage() {
  const user = await requireUser();
  const timezone = isValidTimeZone(user.timezone) ? user.timezone : "UTC";
  const now = new Date();
  const today = toLocalDate(now, timezone);

  const [routine, sessions, exercises] = await Promise.all([
    prisma.split.findFirst({
      where: { userId: user.id, isActive: true },
      orderBy: { updatedAt: "desc" },
      select: {
        days: {
          orderBy: { order: "asc" },
          include: {
            exercises: {
              orderBy: { order: "asc" },
              include: { exercise: { select: { name: true } } },
            },
          },
        },
      },
    }),
    prisma.workoutSession.findMany({
      where: { userId: user.id },
      orderBy: [{ localDate: "desc" }, { startedAt: "desc" }],
      take: RECENT_WORKOUTS,
      include: {
        logs: {
          orderBy: { order: "asc" },
          include: { exercise: { select: { name: true } } },
        },
      },
    }),
    prisma.exercise.findMany({
      where: { userId: user.id },
      select: { name: true, isBodyweight: true, weightStepKg: true, isArchived: true },
      orderBy: { name: "asc" },
    }),
  ]);

  const days: PlannedDay[] = (routine?.days ?? []).map((day) => ({
    id: day.id,
    name: day.name,
    weekdays: day.weekdays,
    targetReps: day.targetReps,
    note: day.note,
    exercises: day.exercises.map((e) => ({
      name: e.exercise.name,
      targetSets: e.targetSets,
    })),
  }));
  const workouts: PastWorkout[] = sessions.map((session) => ({
    id: session.id,
    splitDayId: session.splitDayId,
    dayName: session.dayName,
    localDate: session.localDate,
    note: session.note,
    startedAt: session.startedAt,
    finished: session.finishedAt !== null,
    lines: session.logs.map((log) => ({
      name: log.exercise.name,
      weightKg: Number(log.weightKg),
      sets: log.sets,
      reps: log.reps,
      done: log.done,
    })),
  }));

  const { dayId, isRestDay } = pickDay(days, workouts, today, now);
  const views = [...days, null].map((day) =>
    buildWorkout(day, workouts, today, now, crypto.randomUUID())
  );

  const own = new Set(exercises.map((e) => e.name.toLowerCase()));
  const starters = STARTER_EXERCISES.filter((e) => !own.has(e.name.toLowerCase()));
  const exerciseInfo = Object.fromEntries([
    ...starters.map((e) => [
      e.name.toLowerCase(),
      { isBodyweight: e.isBodyweight ?? false, stepKg: 2.5 },
    ]),
    ...exercises.map((e) => [
      e.name.toLowerCase(),
      { isBodyweight: e.isBodyweight, stepKg: Number(e.weightStepKg) },
    ]),
  ]);

  return (
    <div className="max-w-xl mx-auto">
      <TimezoneSync userId={user.id} savedTimezone={user.timezone} />
      <WorkoutScreen
        key={today}
        userId={user.id}
        unit={user.weightUnit === "lb" ? "lb" : "kg"}
        hasRoutine={days.length > 0}
        isRestDay={isRestDay}
        initialTab={dayId}
        views={views}
        exerciseNames={[
          ...exercises.filter((e) => !e.isArchived).map((e) => e.name),
          ...starters.map((e) => e.name),
        ]}
        exerciseInfo={exerciseInfo}
        latest={latestSets(workouts)}
      />
    </div>
  );
}
