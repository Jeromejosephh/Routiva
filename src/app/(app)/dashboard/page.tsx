import type { Metadata } from "next";
import TimezoneSync from "@/components/TimezoneSync";
import WorkoutScreen from "@/components/WorkoutScreen";
import { requireUser } from "@/lib/auth-helpers";
import { prisma } from "@/lib/db";
import { isValidTimeZone, toLocalDate } from "@/lib/local-date";
import {
  buildWorkout,
  latestSets,
  pickDay,
  type PlannedDay,
} from "@/lib/workout";
import { findExerciseOptions, findWorkouts } from "@/lib/workout-queries";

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

  const [routine, workouts, exercises] = await Promise.all([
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
    findWorkouts({ userId: user.id }, RECENT_WORKOUTS),
    findExerciseOptions(user.id),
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

  const { dayId, isRestDay } = pickDay(days, workouts, today, now);
  const views = [...days, null].map((day) =>
    buildWorkout(day, workouts, today, now, crypto.randomUUID())
  );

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
        exerciseNames={exercises.names}
        exerciseInfo={exercises.info}
        latest={latestSets(workouts)}
      />
    </div>
  );
}
