import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ChartLater, ExerciseChart } from "@/components/ProgressCharts";
import { CARD } from "@/components/styles";
import WeightStep from "@/components/WeightStep";
import { requireUser } from "@/lib/auth-helpers";
import { prisma } from "@/lib/db";
import { dateWithYear, isChartable, type ExerciseEntry, type Metric } from "@/lib/history";
import { isValidTimeZone, toLocalDate } from "@/lib/local-date";
import { describeSets, eachSet } from "@/lib/workout";

export const metadata: Metadata = { title: "Exercise" };

export default async function ExercisePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await requireUser(`/progress/${id}`);
  const [exercise, sessions] = await Promise.all([
    prisma.exercise.findFirst({ where: { id, userId: user.id } }),
    prisma.workoutSession.findMany({
      where: { userId: user.id, logs: { some: { exerciseId: id, done: true } } },
      orderBy: [{ localDate: "asc" }, { startedAt: "asc" }],
      select: {
        id: true,
        localDate: true,
        dayName: true,
        logs: { where: { exerciseId: id, done: true }, orderBy: { order: "asc" } },
      },
    }),
  ]);
  if (!exercise) notFound();

  const { isBodyweight } = exercise;
  const unit = user.weightUnit === "lb" ? "lb" : "kg";
  const today = toLocalDate(new Date(), isValidTimeZone(user.timezone) ? user.timezone : "UTC");
  const entries: ExerciseEntry[] = sessions.map((session) => ({
    workoutId: session.id,
    localDate: session.localDate,
    dayName: session.dayName,
    sets: session.logs.map((log) => ({
      weightKg: Number(log.weightKg),
      sets: log.sets,
      reps: log.reps,
    })),
  }));
  //a one-rep max means nothing when we don't know the person's bodyweight
  const metrics = (isBodyweight ? ["reps", "weight"] : ["weight", "max"]).filter(
    (metric): metric is Metric => isChartable(entries, metric as Metric)
  );

  return (
    <div className="space-y-3">
      <h1 className="mb-4 text-2xl font-bold break-words">{exercise.name}</h1>
      <section className={CARD}>
        {metrics.length > 0 ? (
          <ExerciseChart entries={entries} metrics={metrics} unit={unit} />
        ) : (
          <ChartLater>
            Do this exercise in 2 workouts{!isBodyweight && " with a weight"} to see your chart.
          </ChartLater>
        )}
      </section>
      {entries.length > 0 && (
        <section className={`${CARD} pb-1!`}>
          <h2 className="text-lg font-semibold">Every time</h2>
          <ul className="mt-1 divide-y divide-line">
            {[...entries].reverse().map((entry) => (
              <li key={entry.workoutId}>
                <Link
                  href={`/history/${entry.workoutId}`}
                  className="min-h-12 py-2 flex items-center gap-3 tabular-nums"
                >
                  <span className="flex-1 min-w-0">
                    {dateWithYear(entry.localDate, today)}
                    <span className="block text-sm text-muted break-words">{entry.dayName}</span>
                  </span>
                  <span className="text-right">
                    {Object.values(describeSets(eachSet(entry.sets), isBodyweight, unit)).join(" · ")}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
      <section className={CARD}>
        <WeightStep exerciseId={id} saved={Number(exercise.weightStepKg)} unit={unit} />
      </section>
    </div>
  );
}
