import type { Metadata } from "next";
import PasteRoutine from "@/components/PasteRoutine";
import RoutineEditor from "@/components/RoutineEditor";
import Setup from "@/components/Setup";
import { requireUser } from "@/lib/auth-helpers";
import { prisma } from "@/lib/db";
import { STARTER_EXERCISES } from "@/lib/exercises";
import { emptyDay, findTemplate, fromStored, newRoutine, routineFromTemplate, type Routine } from "@/lib/routine";

export const metadata: Metadata = {
  title: "Routine",
  description: "Your workout days and exercises.",
  alternates: { canonical: "/routine" },
};

const newId = () => crypto.randomUUID();

function startingRoutine(start: string | undefined): Routine | null {
  if (start === "own") return newRoutine(newId(), [emptyDay(newId(), "Day 1")]);
  const template = findTemplate(start);
  return template ? routineFromTemplate(template, newId) : null;
}

export default async function RoutinePage({
  searchParams,
}: {
  searchParams: Promise<{ start?: string }>;
}) {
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

  const saved: Routine | null = split && {
    id: split.id,
    name: split.name,
    days: split.days.map((day) => ({
      id: day.id,
      name: day.name,
      weekdays: day.weekdays,
      note: day.note ?? "",
      exercises: day.exercises.map(fromStored),
    })),
  };
  const { start } = await searchParams;
  const exerciseNames = [...own, ...starters];
  if (start === "paste") {
    return (
      <PasteRoutine
        saved={saved}
        exerciseNames={exerciseNames}
        unit={user.weightUnit === "lb" ? "lb" : "kg"}
      />
    );
  }
  const routine = saved ?? startingRoutine(start);
  if (!routine) return <Setup />;

  return (
    <RoutineEditor
      key={saved ? "saved" : start}
      start={routine}
      isNew={!saved}
      exerciseNames={exerciseNames}
    />
  );
}
