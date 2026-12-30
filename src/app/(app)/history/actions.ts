"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireUserApi } from "@/lib/auth-helpers";
import { prisma } from "@/lib/db";
import { logger } from "@/lib/logger";
import { WEIGHT_STEPS } from "@/lib/workout";

const idSchema = z.string().min(1).max(40);
const FAILED = "That didn't work. Try again.";

async function run(change: (userId: string) => Promise<{ count: number }>) {
  const { user, res } = await requireUserApi();
  if (res) return { error: res.status === 429 ? "Too fast. Wait a minute." : "You're signed out." };
  try {
    const { count } = await change(user.id);
    if (count === 0) return { error: "Not found" };
  } catch (error) {
    logger.error("Failed to change history", {
      userId: user.id,
      error: error instanceof Error ? error : new Error(String(error)),
    });
    return { error: FAILED };
  }
  revalidatePath("/", "layout");
  return {};
}

export async function deleteWorkout(input: unknown): Promise<{ error?: string }> {
  const id = idSchema.safeParse(input);
  if (!id.success) return { error: FAILED };
  return run((userId) =>
    prisma.workoutSession.deleteMany({ where: { id: id.data, userId } })
  );
}

export async function setWeightStep(
  exerciseId: unknown,
  stepKg: unknown
): Promise<{ error?: string }> {
  const id = idSchema.safeParse(exerciseId);
  const step = WEIGHT_STEPS.find((s) => s === stepKg);
  if (!id.success || !step) return { error: FAILED };
  return run((userId) =>
    prisma.exercise.updateMany({
      where: { id: id.data, userId },
      data: { weightStepKg: step },
    })
  );
}
