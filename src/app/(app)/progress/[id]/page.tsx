import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ExerciseChart } from "@/components/ProgressCharts";
import { CARD } from "@/components/styles";
import WeightStep from "@/components/WeightStep";
import { requireUser } from "@/lib/auth-helpers";
import { prisma } from "@/lib/db";
import { dateWithYear, type ExerciseEntry, type Metric } from "@/lib/history";
import { isValidTimeZone, toLocalDate } from "@/lib/local-date";
import { formatWeight } from "@/lib/workout";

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
  const metrics: Metric[] = isBodyweight ? ["reps", "weight"] : ["weight", "max"];

  return (
    <div className="space-y-4 max-w-xl mx-auto">
      <Link href="/progress" className="inline-flex min-h-11 items-center underline">
        Back to progress
      </Link>
      <h1 className="text-2xl font-semibold break-words">{exercise.name}</h1>
      {entries.length > 0 ? (
        <section className={CARD}>
          <ExerciseChart entries={entries} metrics={metrics} unit={unit} />
        </section>
      ) : (
        <p>Nothing logged yet.</p>
      )}
      <section className={CARD}>
        <WeightStep exerciseId={id} saved={Number(exercise.weightStepKg)} unit={unit} />
      </section>
      {entries.length > 0 && (
        <section className={CARD}>
          <h2 className="font-semibold">Every time</h2>
          <ul className="mt-2">
            {[...entries].reverse().map((entry) => (
              <li key={entry.workoutId} className="border-t border-gray-600">
                <Link
                  href={`/history/${entry.workoutId}`}
                  className="min-h-12 py-2 flex items-center gap-3 tabular-nums"
                >
                  <span className="flex-1 min-w-0">
                    {dateWithYear(entry.localDate, today)}
                    <span className="block text-sm text-gray-300! break-words">{entry.dayName}</span>
                  </span>
                  <span className="text-right">
                    {entry.sets.map((set, i) => (
                      <span key={i} className="block">
                        {formatWeight(set.weightKg, isBodyweight, unit)} {set.sets}×{set.reps}
                      </span>
                    ))}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
