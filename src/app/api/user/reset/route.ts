import { NextResponse } from "next/server";
import { requireUserApi } from "@/lib/auth-helpers";
import { prisma } from "@/lib/db";
import { logger } from "@/lib/logger";

//back to a new account's empty routine. Settings, username and leagues stay
export async function POST() {
  try {
    const { user, res } = await requireUserApi();
    if (res) return res;

    const mine = { where: { userId: user.id } };
    await prisma.$transaction([
      //workouts go first: exercises with logged workouts can't be deleted
      prisma.workoutSession.deleteMany(mine),
      prisma.split.deleteMany(mine),
      prisma.exercise.deleteMany(mine),
    ]);
    return NextResponse.json({ message: "Account reset" });
  } catch (error) {
    logger.error("Account reset error", { error: error instanceof Error ? error : new Error(String(error)) });
    return NextResponse.json({ error: "Failed to reset account" }, { status: 500 });
  }
}
