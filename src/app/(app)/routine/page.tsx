import type { Metadata } from "next";
import RoutineEditor from "@/components/RoutineEditor";
import { requireUser } from "@/lib/auth-helpers";
import { prisma } from "@/lib/db";
import { STARTER_EXERCISES } from "@/lib/exercises";

export const metadata: Metadata = {
  title: "Routine",
  description: "Your workout days and exercises.",
  alternates: { canonical: "/routine" },
};

export default async function RoutinePage() {
  const user = await requireUser("/routine");
  const [split, exercises] = await Promise.all([
    prisma.split.findFirst({
      where: { userId: user.id, isActive: true },
      orderBy: { updatedAt: "desc" },
      include: {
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
    prisma.exercise.findMany({
      where: { userId: user.id, isArchived: false },
      select: { name: true },
      orderBy: { name: "asc" },
    }),
  ]);

  const own = exercises.map((e) => e.name);
  const ownKeys = new Set(own.map((name) => name.toLowerCase()));
  const starters = STARTER_EXERCISES.map((e) => e.name).filter(
    (name) => !ownKeys.has(name.toLowerCase())
  );

  return (
    <div className="space-y-4 max-w-xl mx-auto">
      <RoutineEditor
        saved={
          split && {
            id: split.id,
            name: split.name,
            days: split.days.map((day) => ({
              id: day.id,
              name: day.name,
              weekdays: day.weekdays,
              targetReps: day.targetReps,
              note: day.note ?? "",
              exercises: day.exercises.map((e) => ({
                name: e.exercise.name,
                targetSets: e.targetSets,
              })),
            })),
          }
        }
        exerciseNames={[...own, ...starters]}
      />
    </div>
  );
}
