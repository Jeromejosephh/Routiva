import type { Metadata } from "next";
import Link from "next/link";
import { CalendarDays } from "lucide-react";
import EmptyState from "@/components/EmptyState";
import Tour from "@/components/Tour";
import { BUTTON, CARD } from "@/components/styles";
import { requireUser } from "@/lib/auth-helpers";
import { dateWithYear } from "@/lib/history";
import { isValidTimeZone, toLocalDate } from "@/lib/local-date";
import { formatWeight } from "@/lib/workout";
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
      <>
        <Tour page="history" seen={user.toursSeen} />
        <EmptyState
        icon={CalendarDays}
        title="No workouts yet"
        text="Every workout you log is kept here."
      />
      </>
    );
  }

  return (
    <div className="space-y-3">
      <Tour page="history" seen={user.toursSeen} />
      {workouts.map((workout) => (
        <Link key={workout.id} href={`/history/${workout.id}`} className={`${CARD} block`}>
          <div className="flex items-baseline justify-between gap-3">
            <h2 className="text-lg font-semibold min-w-0 break-words">{workout.dayName}</h2>
            <p className="shrink-0 text-sm text-muted">{dateWithYear(workout.localDate, today)}</p>
          </div>
          <ul className="mt-2 space-y-1.5 text-muted tabular-nums">
            {workout.lines
              .filter((line) => line.done)
              .map((line, i) => (
                <li key={i} className="flex gap-3">
                  <span className="flex-1 min-w-0 break-words">{line.name}</span>
                  <span>
                    {formatWeight(
                      line.weightKg,
                      exercises.info[line.name.toLowerCase()].isBodyweight,
                      unit
                    )}
                  </span>
                  <span className="w-12 text-right">
                    {line.sets}×{line.reps}
                  </span>
                </li>
              ))}
          </ul>
          {workout.note && (
            <p className="mt-3 text-sm whitespace-pre-line break-words">{workout.note}</p>
          )}
        </Link>
      ))}
      {found.length > show && (
        <Link href={`/history?show=${show + PAGE}`} scroll={false} className={`${BUTTON} w-full`}>
          Show older workouts
        </Link>
      )}
    </div>
  );
}
