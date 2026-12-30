import type { Metadata } from "next";
import Link from "next/link";
import { CalendarDays } from "lucide-react";
import EmptyState from "@/components/EmptyState";
import { BUTTON } from "@/components/styles";
import WorkoutCard from "@/components/WorkoutCard";
import { requireUser } from "@/lib/auth-helpers";
import { isValidTimeZone, toLocalDate } from "@/lib/local-date";
import { findExerciseOptions, findWorkouts, SOME_DONE } from "@/lib/workout-queries";

export const metadata: Metadata = {
  title: "History",
  description: "Your past workouts.",
  alternates: { canonical: "/history" },
};

const PAGE = 30;

export default async function HistoryPage({
  searchParams,
}: {
  searchParams: Promise<{ show?: string }>;
}) {
  const user = await requireUser("/history");
  const show = Math.min(5000, Math.max(PAGE, Math.floor(Number((await searchParams).show)) || PAGE));
  const [found, exercises] = await Promise.all([
    findWorkouts({ userId: user.id, ...SOME_DONE }, show + 1),
    findExerciseOptions(user.id),
  ]);
  const workouts = found.slice(0, show);
  const unit = user.weightUnit === "lb" ? "lb" : "kg";
  const today = toLocalDate(new Date(), isValidTimeZone(user.timezone) ? user.timezone : "UTC");

  if (workouts.length === 0) {
    return (
      <EmptyState
        icon={CalendarDays}
        title="No workouts yet"
        text="Every workout you log is kept here."
      />
    );
  }

  return (
    <div className="space-y-3">
      <h1 className="mb-4 text-2xl font-bold">History</h1>
      {workouts.map((workout) => (
        <WorkoutCard key={workout.id} workout={workout} info={exercises.info} unit={unit} today={today} />
      ))}
      {found.length > show && (
        <Link href={`/history?show=${show + PAGE}`} scroll={false} className={`${BUTTON} w-full`}>
          Show older workouts
        </Link>
      )}
    </div>
  );
}
