import type { Metadata } from "next";
import Link from "next/link";
import { ChevronRight, TrendingUp } from "lucide-react";
import EmptyState from "@/components/EmptyState";
import { ChartLater, WeekBars } from "@/components/ProgressCharts";
import { CARD, LINK } from "@/components/styles";
import WorkoutCard from "@/components/WorkoutCard";
import { requireUser } from "@/lib/auth-helpers";
import { addDays, weeklyTotals } from "@/lib/history";
import { isValidTimeZone, startOfWeek, toLocalDate } from "@/lib/local-date";
import { prisma } from "@/lib/db";
import { recap } from "@/lib/recap";
import { formatWeight, fromKg } from "@/lib/workout";
import { findWorkouts, SOME_DONE } from "@/lib/workout-queries";

export const metadata: Metadata = {
  title: "Progress",
  description: "Your weekly totals and best lifts.",
  alternates: { canonical: "/progress" },
};

const WEEKS = 8;
const LATEST = 3;

export default async function ProgressPage() {
  const user = await requireUser("/progress");
  const unit = user.weightUnit === "lb" ? "lb" : "kg";
  const timezone = isValidTimeZone(user.timezone) ? user.timezone : "UTC";
  const today = toLocalDate(new Date(), timezone);
  const from = addDays(startOfWeek(today, "monday"), -7 * (WEEKS - 1));
  const done = { done: true, session: { userId: user.id } };

  const [recent, latest, exercises, bests, days] = await Promise.all([
    findWorkouts({ userId: user.id, localDate: { gte: from }, ...SOME_DONE }),
    findWorkouts({ userId: user.id, ...SOME_DONE }, LATEST),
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
    prisma.splitDay.findMany({
      where: { split: { userId: user.id, isActive: true } },
      select: { id: true, name: true, weekdays: true, updatedAt: true },
    }),
  ]);
  const weeks = weeklyTotals(recent, today, WEEKS);
  const info = Object.fromEntries(exercises.map((e) => [e.name.toLowerCase(), e]));
  const bestFor = new Map(bests.map((b) => [b.exerciseId, b._max]));

  if (exercises.length === 0) {
    return (
      <EmptyState
        icon={TrendingUp}
        title="Nothing to chart yet"
        text="See your lifts go up after your first workout."
      />
    );
  }

  const words = recap(
    recent,
    days.map((day) => ({ ...day, since: toLocalDate(day.updatedAt, timezone) })),
    today,
    unit
  );

  return (
    <div className="space-y-3">
      {words && <p className={`${CARD} text-pretty`}>{words}</p>}
      <section className={CARD}>
        {recent.length < 2 ? (
          <ChartLater>Log 2 workouts to see your weekly chart.</ChartLater>
        ) : (
          <WeekBars
            hasVolume={recent.filter((w) => w.lines.some((l) => l.done && l.weightKg > 0)).length >= 2}
            weeks={weeks.map((w) => ({
              weekStart: w.weekStart,
              workouts: w.workouts,
              volume: Math.round(fromKg(w.volumeKg, unit)),
            }))}
            unit={unit}
          />
        )}
      </section>
      <section className={`${CARD} pb-1!`}>
        <h2 className="text-lg font-semibold">Your best</h2>
        <ul className="mt-1 divide-y divide-line">
          {exercises.map(({ id, name, isBodyweight }) => {
            const best = bestFor.get(id);
            const weightKg = Number(best?.weightKg ?? 0);
            return (
              <li key={id}>
                <Link
                  href={`/progress/${id}`}
                  className="min-h-13 py-2 flex items-center gap-2 tabular-nums"
                >
                  <span className="flex-1 min-w-0 break-words">{name}</span>
                  <span className="font-medium">
                    {weightKg === 0
                      ? `${best?.reps} reps`
                      : formatWeight(weightKg, isBodyweight, unit)}
                  </span>
                  <ChevronRight size={18} className="shrink-0 text-muted" aria-hidden />
                </Link>
              </li>
            );
          })}
        </ul>
      </section>
      <div className="flex items-center justify-between pl-4 pt-3">
        <h2 className="text-lg font-semibold">History</h2>
        <Link href="/history" className={`${LINK} min-h-11 px-4 inline-flex items-center text-sm`}>
          See all
        </Link>
      </div>
      {latest.map((workout) => (
        <WorkoutCard key={workout.id} workout={workout} info={info} unit={unit} today={today} />
      ))}
    </div>
  );
}
