"use server";

import { randomBytes } from "node:crypto";
import { Prisma } from "@prisma/client";
import { requireUserApi } from "@/lib/auth-helpers";
import { prisma } from "@/lib/db";
import {
  codeSchema,
  leagueNameSchema,
  MAX_LEAGUES,
  MAX_MEMBERS,
  PUBLIC_LEAGUE,
  usernameSchema,
} from "@/lib/league";
import { findRunner } from "@/lib/league-queries";
import { sendEmail } from "@/lib/email";
import { logger } from "@/lib/logger";
import { removeNamePath } from "@/lib/remove-name";

type Result = { error?: string; id?: string };
type Me = { id: string; username: string | null };

const REPORTS_PER_DAY = 5;

const newCode = () => randomBytes(9).toString("base64url");
const NOT_FOUND = { error: "League not found" };

async function run(change: (me: Me) => Promise<Result>): Promise<Result> {
  const { user, res } = await requireUserApi();
  if (res) return { error: res.status === 429 ? "Too fast. Wait a minute." : "You're signed out." };
  try {
    return await change(user);
  } catch (error) {
    logger.error("Failed to change a league", {
      userId: user.id,
      error: error instanceof Error ? error : new Error(String(error)),
    });
    return { error: "That didn't work. Try again." };
  }
}

async function whyNotJoin(me: Me): Promise<string | undefined> {
  if (!me.username) return "Pick a username first";
  const joined = await prisma.leagueMember.count({
    where: { userId: me.id, leagueId: { not: PUBLIC_LEAGUE } },
  });
  if (joined >= MAX_LEAGUES) return `You can be in up to ${MAX_LEAGUES} leagues`;
}

export async function setUsername(input: unknown): Promise<Result> {
  const username = usernameSchema.safeParse(input);
  if (!username.success) return { error: username.error.issues[0].message };
  return run(async (me) => {
    if (await prisma.blockedName.findUnique({ where: { username: username.data } })) {
      return { error: "Pick a different username" };
    }
    try {
      await prisma.user.update({ where: { id: me.id }, data: { username: username.data } });
      return {};
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
        return { error: "That username is taken" };
      }
      throw error;
    }
  });
}

export async function createLeague(input: unknown): Promise<Result> {
  const name = leagueNameSchema.safeParse(input);
  if (!name.success) return { error: name.error.issues[0].message };
  return run(async (me) => {
    const error = await whyNotJoin(me);
    if (error) return { error };
    return prisma.league.create({
      data: { name: name.data, code: newCode(), members: { create: { userId: me.id } } },
      select: { id: true },
    });
  });
}

export async function joinLeague(input: unknown): Promise<Result> {
  const code = codeSchema.safeParse(input);
  if (!code.success) return NOT_FOUND;
  return run(async (me) => {
    const league = await prisma.league.findUnique({
      where: { code: code.data },
      select: { id: true, members: { select: { userId: true } } },
    });
    if (!league) return NOT_FOUND;
    if (league.members.some((m) => m.userId === me.id)) return { id: league.id };
    if (league.members.length >= MAX_MEMBERS) return { error: "This league is full" };
    const error = await whyNotJoin(me);
    if (error) return { error };
    await prisma.leagueMember.createMany({
      data: { leagueId: league.id, userId: me.id },
      skipDuplicates: true,
    });
    return { id: league.id };
  });
}

export async function joinPublicLeague(): Promise<Result> {
  return run(async (me) => {
    if (!me.username) return { error: "Pick a username first" };
    await prisma.leagueMember.createMany({
      data: { leagueId: PUBLIC_LEAGUE, userId: me.id },
      skipDuplicates: true,
    });
    return { id: PUBLIC_LEAGUE };
  });
}

export async function leaveLeague(leagueId: unknown): Promise<Result> {
  if (typeof leagueId !== "string") return NOT_FOUND;
  return run(async (me) => {
    await prisma.$transaction([
      prisma.leagueMember.deleteMany({ where: { leagueId, userId: me.id } }),
      //nobody left to run it
      prisma.league.deleteMany({
        where: { id: leagueId, NOT: { id: PUBLIC_LEAGUE }, members: { none: {} } },
      }),
    ]);
    return {};
  });
}

export async function removeMember(leagueId: unknown, userId: unknown): Promise<Result> {
  if (typeof leagueId !== "string" || typeof userId !== "string") return NOT_FOUND;
  return run(async (me) => {
    if (leagueId === PUBLIC_LEAGUE || userId === me.id || (await findRunner(leagueId)) !== me.id) {
      return NOT_FOUND;
    }
    await prisma.$transaction([
      prisma.leagueMember.deleteMany({ where: { leagueId, userId } }),
      //the old invite link would let them straight back in
      prisma.league.update({ where: { id: leagueId }, data: { code: newCode() } }),
    ]);
    return {};
  });
}

export async function reportName(userId: unknown): Promise<Result> {
  if (typeof userId !== "string") return NOT_FOUND;
  return run(async (me) => {
    const owner = process.env.REPORT_EMAIL;
    const inPublic = { leagues: { some: { leagueId: PUBLIC_LEAGUE } } };
    const [reporter, reported] = await Promise.all([
      prisma.user.findFirst({ where: { id: me.id, ...inPublic }, select: { id: true } }),
      prisma.user.findFirst({ where: { id: userId, NOT: { id: me.id }, ...inPublic }, select: { username: true } }),
    ]);
    if (!owner || !reporter || !reported?.username) return { error: "Name not found" };

    const { username } = reported;
    const [already, today] = await Promise.all([
      prisma.nameReport.findMany({ where: { username }, select: { reporterId: true } }),
      prisma.nameReport.count({
        where: { reporterId: me.id, createdAt: { gt: new Date(Date.now() - 24 * 60 * 60 * 1000) } },
      }),
    ]);
    if (already.some((report) => report.reporterId === me.id)) return {};
    if (today >= REPORTS_PER_DAY) return { error: "That's all the reports you can send today" };

    const report = { reporterId: me.id, username };
    await prisma.nameReport.createMany({ data: report, skipDuplicates: true });
    if (already.length > 0) return {}; //one email for each name is enough
    try {
      await sendEmail({
        to: owner,
        subject: `Routiva username reported: ${username}`,
        text: `Someone in the public league reported the username "${username}".

If it's rude, remove it here:
${process.env.NEXTAUTH_URL}${removeNamePath(username)}

If it's fine, you don't need to do anything.`,
      });
    } catch (error) {
      await prisma.nameReport.deleteMany({ where: report });
      throw error;
    }
    return {};
  });
}
