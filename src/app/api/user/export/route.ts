import { NextResponse } from "next/server";
import { requireUserApi } from "@/lib/auth-helpers";
import { prisma } from "@/lib/db";
import { logger } from "@/lib/logger";
import { findWorkouts } from "@/lib/workout-queries";

export async function GET() {
  try {
    const { user, res } = await requireUserApi();
    if (res) return res;

    const userData = await prisma.user.findUnique({
      where: { id: user.id },
      select: {
        id: true,
        email: true,
        name: true,
        username: true,
        leagues: { select: { joinedAt: true, league: { select: { name: true } } } },
        createdAt: true,
        timezone: true,
        theme: true,
        primaryColor: true,
        weightUnit: true,
        restSeconds: true,
        reminderDailyEnabled: true,
        reminderDailyTime: true,
        summaryWeeklyEnabled: true,
      }
    });

    const habits = await prisma.habit.findMany({
      where: { userId: user.id },
      include: {
        logs: {
          orderBy: { date: 'desc' }
        },
        group: {
          select: {
            name: true,
            color: true,
            icon: true
          }
        }
      }
    });

    const groups = await prisma.habitGroup.findMany({
      where: { userId: user.id },
      include: {
        _count: {
          select: { habits: true }
        }
      }
    });

    const [routines, workouts] = await Promise.all([
      prisma.split.findMany({
        where: { userId: user.id },
        select: {
          name: true,
          isActive: true,
          days: {
            orderBy: { order: 'asc' },
            select: {
              name: true,
              weekdays: true,
              note: true,
              exercises: {
                orderBy: { order: 'asc' },
                select: { targetSets: true, repMin: true, repMax: true, startSets: true, exercise: { select: { name: true } } },
              },
            },
          },
        },
      }),
      findWorkouts({ userId: user.id }),
    ]);

    const totalLogs = await prisma.habitLog.count({
      where: { habit: { userId: user.id } }
    });

    const completedLogs = await prisma.habitLog.count({
      where: { 
        habit: { userId: user.id },
        status: 'done'
      }
    });

    const exportData = {
      exportInfo: {
        exportedAt: new Date().toISOString(),
        exportVersion: "2.0.0",
        totalHabits: habits.length,
        totalLogs,
        completedLogs,
        completionRate: totalLogs > 0 ? (completedLogs / totalLogs) * 100 : 0
      },
      user: userData,
      routines,
      workouts, //weights are in kg
      habits: habits.map(habit => ({
        id: habit.id,
        name: habit.name,
        isArchived: habit.isArchived,
        createdAt: habit.createdAt,
        group: habit.group,
        totalLogs: habit.logs.length,
        completedLogs: habit.logs.filter(log => log.status === 'done').length,
        logs: habit.logs
      })),
      groups,
      summary: {
        memberSince: userData?.createdAt,
        activeHabits: habits.filter(h => !h.isArchived).length,
        archivedHabits: habits.filter(h => h.isArchived).length,
        totalGroups: groups.length
      }
    };

    const timestamp = new Date().toISOString().split('T')[0];
    const filename = `routiva-export-${timestamp}.json`;

    return new NextResponse(JSON.stringify(exportData, null, 2), {
      status: 200,
      headers: {
        'Content-Type': 'application/json',
        'Content-Disposition': `attachment; filename="${filename}"`,
      },
    });

  } catch (error) {
    logger.error('Export error', { error: error instanceof Error ? error : new Error(String(error)) });
    return NextResponse.json(
      { error: 'Failed to export data' },
      { status: 500 }
    );
  }
}