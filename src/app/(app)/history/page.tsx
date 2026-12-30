import type { Metadata } from "next";
import Link from "next/link";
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
  const idByName = new Map(exercises.own.map((e) => [e.name, e.id]));

  return (
    <div className="space-y-4 max-w-xl mx-auto">
      <h1 className="text-xl font-semibold">History</h1>
      {workouts.length === 0 && (
        <section className={`${CARD} space-y-3`}>
          <p>Your workouts show up here once you tick something off.</p>
          <Link href="/dashboard" className={BUTTON}>
            Go to Today
          </Link>
        </section>
      )}
      {workouts.map((workout) => (
        <section key={workout.id} className={CARD}>
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <h2 className="text-lg font-semibold break-words">{workout.dayName}</h2>
              <p className="text-sm text-gray-300!">{dateWithYear(workout.localDate, today)}</p>
            </div>
            <Link
              href={`/history/${workout.id}`}
              className={BUTTON}
              aria-label={`Edit ${workout.dayName}, ${dateWithYear(workout.localDate, today)}`}
            >
              Edit
            </Link>
          </div>
          <ul className="mt-2">
            {workout.lines
              .filter((line) => line.done)
              .map((line, i) => (
                <li key={i} className="border-t border-gray-600">
                  <Link
                    href={`/progress/${idByName.get(line.name)}`}
                    className="min-h-11 py-2 flex items-center gap-3 tabular-nums"
                  >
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
                  </Link>
                </li>
              ))}
          </ul>
          {workout.note && (
            <p className="mt-2 text-sm text-gray-300! whitespace-pre-line break-words">
              {workout.note}
            </p>
          )}
        </section>
      ))}
      {found.length > show && (
        <Link href={`/history?show=${show + PAGE}`} scroll={false} className={BUTTON}>
          Show older workouts
        </Link>
      )}
    </div>
  );
}
