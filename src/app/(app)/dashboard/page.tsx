import type { Metadata } from "next";
import ClaimGuestWorkout from "@/components/ClaimGuestWorkout";
import Setup from "@/components/Setup";
import TimezoneSync from "@/components/TimezoneSync";
import Tour from "@/components/Tour";
import TodayWorkout from "@/components/TodayWorkout";
import { requireUser } from "@/lib/auth-helpers";
import { prisma } from "@/lib/db";
import { isValidTimeZone, toLocalDate } from "@/lib/local-date";
import { needsSetup } from "@/lib/routine";
import { buildToday } from "@/lib/today";
import type { PlannedDay } from "@/lib/workout";
import { findBests, findExerciseOptions, findWorkouts } from "@/lib/workout-queries";

export const metadata: Metadata = {
  title: "Today",
  description: "Today's workout.",
  alternates: {
    canonical: "/dashboard",
  },
};

//enough to find last time's numbers for every day of a long routine
const RECENT_WORKOUTS = 60;

export default async function TodayPage({
  searchParams,
}: {
  searchParams: Promise<{ log?: string }>;
}) {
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
    note: day.note,
    exercises: day.exercises.map((e) => ({
      name: e.exercise.name,
      targetSets: e.targetSets,
      repMin: e.repMin,
      repMax: e.repMax,
    })),
  }));

  const sync = (
    <>
      <TimezoneSync userId={user.id} savedTimezone={user.timezone} />
      <ClaimGuestWorkout userId={user.id} savedTimezone={user.timezone} />
    </>
  );
  if (needsSetup(days.length > 0, workouts) && !(await searchParams).log) {
    return (
      <>
        {sync}
        <Setup canSkip />
      </>
    );
  }

  const fromServer = buildToday(days, workouts, today, now);
  const bests = await findBests(
    user.id,
    exercises.own,
    fromServer.views.map((view) => view.id)
  );

  return (
    <>
      {sync}
      <Tour seen={user.toursSeen.includes("today")} />
      <TodayWorkout
        userId={user.id}
        timezone={timezone}
        unit={user.weightUnit === "lb" ? "lb" : "kg"}
        days={days}
        workouts={workouts}
        fromServer={fromServer}
        exerciseNames={exercises.names}
        exerciseInfo={exercises.info}
        bests={bests}
        restSeconds={user.restSeconds}
      />
    </>
  );
}
