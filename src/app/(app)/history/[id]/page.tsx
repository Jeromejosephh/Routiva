import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import DeleteWorkout from "@/components/DeleteWorkout";
import WorkoutScreen from "@/components/WorkoutScreen";
import { requireUser } from "@/lib/auth-helpers";
import { findExerciseOptions, findWorkouts } from "@/lib/workout-queries";

export const metadata: Metadata = { title: "Edit workout" };

export default async function PastWorkoutPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await requireUser(`/history/${id}`);
  const [[workout], exercises] = await Promise.all([
    findWorkouts({ userId: user.id, id }, 1),
    findExerciseOptions(user.id),
  ]);
  if (!workout) notFound();

  return (
    <div className="space-y-4 max-w-xl mx-auto">
      <Link href="/history" className="inline-flex min-h-11 items-center underline">
        Back to history
      </Link>
      <WorkoutScreen
        isPast
        userId={user.id}
        unit={user.weightUnit === "lb" ? "lb" : "kg"}
        hasRoutine={false}
        isRestDay={false}
        initialTab={workout.splitDayId}
        views={[
          {
            id: workout.id,
            splitDayId: workout.splitDayId,
            dayName: workout.dayName,
            localDate: workout.localDate,
            note: workout.note ?? "",
            finished: workout.finished,
            lines: workout.lines,
            lastDate: null,
            planNote: null,
            targetReps: null,
            previous: {},
          },
        ]}
        exerciseNames={exercises.names}
        exerciseInfo={exercises.info}
        latest={{}}
      />
      <DeleteWorkout userId={user.id} id={workout.id} />
    </div>
  );
}
