"use server";

import { revalidatePath } from "next/cache";
import { requireUserApi } from "@/lib/auth-helpers";
import { prisma } from "@/lib/db";
import { logger } from "@/lib/logger";
import { planRoutineSave, routineSchema } from "@/lib/routine";

export async function saveRoutine(input: unknown): Promise<{ error?: string }> {
  const { user, res } = await requireUserApi();
  if (res) {
    return {
      error:
        res.status === 429
          ? "Too many changes at once. Wait a minute, then save again."
          : "You're signed out. Sign in, then save again.",
    };
  }

  const parsed = routineSchema.safeParse(input);
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const routine = parsed.data;

  try {
    const [split, exercises] = await Promise.all([
      prisma.split.findUnique({
        where: { id: routine.id },
        select: { userId: true, days: { select: { id: true } } },
      }),
      prisma.exercise.findMany({
        where: { userId: user.id },
        select: { id: true, name: true },
      }),
    ]);
    if (split && split.userId !== user.id) return { error: "Routine not found" };

    const existingDayIds = split?.days.map((d) => d.id) ?? [];
    const plan = planRoutineSave(routine, existingDayIds, exercises, () =>
      crypto.randomUUID()
    );

    await prisma.$transaction([
      prisma.split.updateMany({
        where: { userId: user.id, isActive: true, id: { not: routine.id } },
        data: { isActive: false },
      }),
      split
        ? prisma.split.update({
            where: { id: routine.id },
            data: { name: routine.name, isActive: true },
          })
        : prisma.split.create({
            data: { id: routine.id, userId: user.id, name: routine.name, isActive: true },
          }),
      prisma.exercise.createMany({
        data: plan.newExercises.map((e) => ({ ...e, userId: user.id })),
      }),
      prisma.dayExercise.deleteMany({ where: { splitDayId: { in: existingDayIds } } }),
      prisma.splitDay.deleteMany({ where: { id: { in: plan.dayIdsToDelete } } }),
      ...plan.daysToUpdate.map(({ id, ...data }) =>
        prisma.splitDay.update({ where: { id }, data })
      ),
      prisma.splitDay.createMany({
        data: plan.daysToCreate.map((d) => ({ ...d, splitId: routine.id })),
      }),
      prisma.dayExercise.createMany({ data: plan.dayExercises }),
    ]);
  } catch (error) {
    logger.error("Failed to save routine", {
      userId: user.id,
      error: error instanceof Error ? error : new Error(String(error)),
    });
    return { error: "Couldn't save your routine. Try again." };
  }

  revalidatePath("/routine");
  revalidatePath("/dashboard");
  return {};
}
