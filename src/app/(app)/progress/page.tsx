import type { Metadata } from "next";
import Link from "next/link";
import { WeekBars } from "@/components/ProgressCharts";
import { BUTTON, CARD } from "@/components/styles";
import { requireUser } from "@/lib/auth-helpers";
import { addDays, weeklyTotals } from "@/lib/history";
import { isValidTimeZone, startOfWeek, toLocalDate } from "@/lib/local-date";
import { prisma } from "@/lib/db";
import { formatWeight, fromKg } from "@/lib/workout";
import { findWorkouts, SOME_DONE } from "@/lib/workout-queries";

export const metadata: Metadata = {
  title: "Progress",
  description: "Your weekly totals and best lifts.",
  alternates: { canonical: "/progress" },
};

const WEEKS = 8;

export default async function ProgressPage() {
  const user = await requireUser("/progress");
  const unit = user.weightUnit === "lb" ? "lb" : "kg";
  const today = toLocalDate(new Date(), isValidTimeZone(user.timezone) ? user.timezone : "UTC");
  const from = addDays(startOfWeek(today, "monday"), -7 * (WEEKS - 1));
  const done = { done: true, session: { userId: user.id } };

  const [recent, exercises, bests] = await Promise.all([
    findWorkouts({ userId: user.id, localDate: { gte: from }, ...SOME_DONE }),
    prisma.exercise.findMany({
      where: { userId: user.id, logs: { some: done } },
      select: { id: true, name: true, isBodyweight: true },
      orderBy: { name: "asc" },
    }),
    prisma.exerciseLog.groupBy({
      by: ["exerciseId"],
      where: done,
      _max: { weightKg: true, reps: true },
    }),
  ]);
  const weeks = weeklyTotals(recent, today, WEEKS);
  const bestFor = new Map(bests.map((b) => [b.exerciseId, b._max]));

  if (exercises.length === 0) {
    return (
      <div className="space-y-4 max-w-xl mx-auto">
        <h1 className="text-xl font-semibold">Progress</h1>
        <section className={`${CARD} space-y-3`}>
          <p>Your charts start after your first workout.</p>
          <Link href="/dashboard" className={BUTTON}>
            Go to Today
          </Link>
        </section>
      </div>
    );
  }

  return (
    <div className="space-y-4 max-w-xl mx-auto">
      <h1 className="text-xl font-semibold">Progress</h1>
      <section className={CARD}>
        <WeekBars
          title="Workouts a week"
          suffix=""
          weeks={weeks.map((w) => ({ weekStart: w.weekStart, value: w.workouts }))}
        />
      </section>
      <section className={`${CARD} space-y-3`}>
        <WeekBars
          title="Volume a week"
          suffix={unit}
          weeks={weeks.map((w) => ({
            weekStart: w.weekStart,
            value: Math.round(fromKg(w.volumeKg, unit)),
          }))}
        />
        <p className="text-sm text-gray-300!">
          Weight × sets × reps. Your own bodyweight isn&apos;t counted.
        </p>
      </section>
      <section className={CARD}>
        <div className="flex items-baseline justify-between gap-3">
          <h2 className="font-semibold">Exercises</h2>
          <span className="text-sm text-gray-300!">Best</span>
        </div>
        <ul className="mt-2">
          {exercises.map(({ id, name, isBodyweight }) => {
            const best = bestFor.get(id);
            const weightKg = Number(best?.weightKg ?? 0);
            return (
              <li key={id} className="border-t border-gray-600">
                <Link
                  href={`/progress/${id}`}
                  className="min-h-12 py-2 flex items-center gap-3 tabular-nums"
                >
                  <span className="flex-1 min-w-0 break-words">{name}</span>
                  <span>
                    {isBodyweight && weightKg === 0
                      ? `${best?.reps} reps`
                      : formatWeight(weightKg, isBodyweight, unit)}
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      </section>
    </div>
  );
}
