import { NextResponse } from "next/server";
import { requireUserApi } from "@/lib/auth-helpers";
import { prisma } from "@/lib/db";
import { PUBLIC_LEAGUE } from "@/lib/league";
import { logger } from "@/lib/logger";

export async function DELETE() {
  try {
    const { user, res } = await requireUserApi();
    if (res) return res;

    await prisma.$transaction(async (tx) => {
      //workouts go first: exercises with logged workouts can't be deleted
      await tx.workoutSession.deleteMany({ where: { userId: user.id } });
      await tx.habitLog.deleteMany({ where: { habit: { userId: user.id } } });
      await tx.habit.deleteMany({ where: { userId: user.id } });
      await tx.habitGroup.deleteMany({ where: { userId: user.id } });
      await tx.session.deleteMany({ where: { userId: user.id } });
      await tx.account.deleteMany({ where: { userId: user.id } });
      if (user.email) await tx.signInCode.deleteMany({ where: { email: user.email } });
      await tx.user.delete({ where: { id: user.id } });
      //leagues they were the last one in
      await tx.league.deleteMany({ where: { id: { not: PUBLIC_LEAGUE }, members: { none: {} } } });
    });

    return NextResponse.json(
      { message: 'Account successfully deleted' },
      { status: 200 }
    );

  } catch (error) {
    logger.error('Account deletion error', { error: error instanceof Error ? error : new Error(String(error)) });
    return NextResponse.json(
      { error: 'Failed to delete account. Please contact support.' },
      { status: 500 }
    );
  }
}