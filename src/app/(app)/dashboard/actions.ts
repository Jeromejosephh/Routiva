"use server";

import { Prisma } from "@prisma/client";
import { revalidatePath } from "next/cache";
import { requireUserApi } from "@/lib/auth-helpers";
import { prisma } from "@/lib/db";
import { isValidTimeZone } from "@/lib/local-date";
import { logger } from "@/lib/logger";
import { exerciseMatcher } from "@/lib/routine";
import { isFutureDate, workoutSchema } from "@/lib/workout";
import type { SaveResult } from "@/lib/workout-saver";

const conflict = (error: string): SaveResult => ({ error, conflict: true });

//the device's clock, unless it says something that can't be true
function timeOr(fallback: Date, value: string | undefined, after?: Date): Date {
  const time = value ? new Date(value) : fallback;
  return time > new Date() || (after && time < after) ? fallback : time;
}

//saves the whole workout each time, so a repeated save is harmless
export async function saveWorkout(input: unknown): Promise<SaveResult> {
  const { user, res } = await requireUserApi();
  if (res) {
    return res.status === 429
      ? { error: "Saving too fast. Trying again soon.", retry: true }
      : { error: "You're signed out. Sign in and this will save." };
  }

  const parsed = workoutSchema.safeParse(input);
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const workout = parsed.data;
  const { id, splitDayId, localDate } = workout;

  const timezone = isValidTimeZone(user.timezone) ? user.timezone : "UTC";
  if (isFutureDate(localDate, timezone)) return { error: "That date is in the future" };

  try {
    const [saved, day, sameDay, exercises] = await Promise.all([
      prisma.workoutSession.findUnique({
        where: { id },
        select: { userId: true, startedAt: true, finishedAt: true },
      }),
      splitDayId
        ? prisma.splitDay.findFirst({
            where: { id: splitDayId, split: { userId: user.id } },
            select: { name: true },
          })
        : null,
      splitDayId
        ? prisma.workoutSession.findFirst({
            where: { splitDayId, localDate, id: { not: id } },
            select: { id: true },
          })
        : null,
      prisma.exercise.findMany({
        where: { userId: user.id },
        select: { id: true, name: true },
      }),
    ]);
    if (saved && saved.userId !== user.id) return conflict("Workout not found");
    if (splitDayId && !day) return conflict("This day is no longer in your routine");
    if (sameDay) return conflict("You already started this workout on another device or tab");

    const { idFor, newExercises } = exerciseMatcher(exercises, () => crypto.randomUUID());
    const logs = workout.lines.map(({ name, ...line }, order) => ({
      ...line,
      sessionId: id,
      exerciseId: idFor(name),
      order,
    }));
    const startedAt = saved?.startedAt ?? timeOr(new Date(), workout.startedAt);
    const data = {
      splitDayId,
      dayName: day?.name ?? workout.dayName,
      note: workout.note || null,
      plan: workout.plan ?? Prisma.DbNull,
      finishedAt: workout.finished
        ? (saved?.finishedAt ?? timeOr(new Date(), workout.finishedAt, startedAt))
        : null,
    };

    await prisma.$transaction([
      prisma.exercise.createMany({
        data: newExercises.map((e) => ({ ...e, userId: user.id })),
      }),
      prisma.workoutSession.upsert({
        where: { id },
        create: { ...data, id, userId: user.id, localDate, startedAt },
        update: data,
      }),
      prisma.exerciseLog.deleteMany({ where: { sessionId: id } }),
      prisma.exerciseLog.createMany({ data: logs }),
    ]);
  } catch (error) {
    logger.error("Failed to save workout", {
      userId: user.id,
      error: error instanceof Error ? error : new Error(String(error)),
    });
    return { error: "Couldn't save. Trying again soon.", retry: true };
  }

  revalidatePath("/dashboard");
  return {};
}
