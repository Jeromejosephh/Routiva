import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import { addDays } from "@/lib/history";
import { POINTS } from "@/lib/league";
import { isValidTimeZone, startOfWeek, toLocalDate } from "@/lib/local-date";

export type Standing = {
  userId: string;
  username: string;
  days: number;
  bests: number;
  points: number;
  rank: number;
  total: number;
};

export const weekFor = (timezone: string) =>
  startOfWeek(toLocalDate(new Date(), isValidTimeZone(timezone) ? timezone : "UTC"), "monday");

//worked out from the workouts each time, so fixing or deleting one fixes the points.
//A best is the same as on the workout summary: more weight, or more reps with the same weight
export function findStandings(
  leagueId: string,
  weekStart: string,
  { top, me = "", joinedBefore }: { top: number; me?: string; joinedBefore?: string }
): Promise<Standing[]> {
  const joined = joinedBefore
    ? Prisma.sql`AND m."joinedAt" < ${joinedBefore}::timestamp`
    : Prisma.empty;
  return prisma.$queryRaw<Standing[]>`
    WITH members AS (
      SELECT u."id" AS "userId", u."username"
      FROM "LeagueMember" m JOIN "User" u ON u."id" = m."userId"
      WHERE m."leagueId" = ${leagueId} ${joined}
    ),
    lifts AS (
      SELECT s."userId", s."localDate", l."exerciseId", l."weightKg", l."reps"
      FROM members
      JOIN "WorkoutSession" s ON s."userId" = members."userId"
      JOIN "ExerciseLog" l ON l."sessionId" = s."id" AND l."done"
      WHERE s."localDate" BETWEEN ${weekStart} AND ${addDays(weekStart, 6)}
    ),
    days AS (
      SELECT "userId", LEAST(COUNT(DISTINCT "localDate"), ${POINTS.maxDays})::int AS "days"
      FROM lifts GROUP BY "userId"
    ),
    tops AS (
      SELECT DISTINCT ON ("exerciseId") * FROM lifts
      ORDER BY "exerciseId", "weightKg" DESC, "reps" DESC
    ),
    bests AS (
      SELECT tops."userId", LEAST(COUNT(*), ${POINTS.maxBests})::int AS "bests"
      FROM tops
      JOIN "Exercise" e ON e."id" = tops."exerciseId"
      CROSS JOIN LATERAL (
        SELECT l."weightKg", l."reps"
        FROM "ExerciseLog" l JOIN "WorkoutSession" s ON s."id" = l."sessionId"
        WHERE l."exerciseId" = tops."exerciseId" AND l."done" AND s."localDate" < ${weekStart}
        ORDER BY l."weightKg" DESC, l."reps" DESC
        LIMIT 1
      ) old
      WHERE (old."weightKg" > 0 OR e."isBodyweight")
        AND (tops."weightKg", tops."reps") > (old."weightKg", old."reps")
      GROUP BY tops."userId"
    ),
    scored AS (
      SELECT "userId", "username", COALESCE("days", 0) AS "days", COALESCE("bests", 0) AS "bests",
        COALESCE("days", 0) * ${POINTS.perDay}::int + COALESCE("bests", 0) * ${POINTS.perBest}::int AS "points"
      FROM members LEFT JOIN days USING ("userId") LEFT JOIN bests USING ("userId")
    ),
    ranked AS (
      SELECT *,
        RANK() OVER (ORDER BY "points" DESC)::int AS "rank",
        COUNT(*) OVER ()::int AS "total",
        ROW_NUMBER() OVER (ORDER BY "points" DESC, "username") AS "row"
      FROM scored
    )
    SELECT "userId", "username", "days", "bests", "points", "rank", "total"
    FROM ranked
    WHERE "row" <= ${top} OR "userId" = ${me}
    ORDER BY "row"`;
}

//only people who were in it before this week started
export async function findLastWinners(leagueId: string, weekStart: string): Promise<string[]> {
  const last = await findStandings(leagueId, addDays(weekStart, -7), { top: 10, joinedBefore: weekStart });
  return last.filter((s) => s.rank === 1 && s.points > 0).map((s) => s.userId);
}

export async function findRunner(leagueId: string): Promise<string | undefined> {
  const first = await prisma.leagueMember.findFirst({
    where: { leagueId },
    orderBy: [{ joinedAt: "asc" }, { userId: "asc" }],
    select: { userId: true },
  });
  return first?.userId;
}
