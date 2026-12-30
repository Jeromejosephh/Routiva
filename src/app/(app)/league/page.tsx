import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ChevronRight } from "lucide-react";
import { ChangeUsername, CreateLeague, JoinLeague, PickUsername } from "@/components/LeagueForms";
import { CARD } from "@/components/styles";
import { requireUser } from "@/lib/auth-helpers";
import { prisma } from "@/lib/db";
import { codeSchema, invitePath, place, POINTS, PUBLIC_LEAGUE } from "@/lib/league";
import { findStandings, weekFor } from "@/lib/league-queries";

export const metadata: Metadata = {
  title: "League",
  description: "Compete with friends on weekly points.",
  alternates: { canonical: "/league" },
};

export default async function LeaguePage({
  searchParams,
}: {
  searchParams: Promise<{ join?: string }>;
}) {
  const code = codeSchema.safeParse((await searchParams).join).data;
  const user = await requireUser(code ? invitePath(code) : "/league");
  const [memberships, invite] = await Promise.all([
    prisma.leagueMember.findMany({
      where: { userId: user.id },
      orderBy: { joinedAt: "asc" },
      select: { league: { select: { id: true, name: true } } },
    }),
    code
      ? prisma.league.findUnique({
          where: { code },
          select: { id: true, name: true, _count: { select: { members: true } } },
        })
      : null,
  ]);
  const leagues = memberships.map((m) => m.league);
  if (invite && leagues.some((league) => league.id === invite.id)) redirect(`/league/${invite.id}`);

  const invitation = code && (
    <section className={`${CARD} space-y-3`}>
      {invite ? (
        <>
          <div>
            <h2 className="text-lg font-semibold break-words">Join {invite.name}?</h2>
            <p className="text-sm text-muted">
              {invite._count.members} {invite._count.members === 1 ? "person" : "people"} so far.
              They&apos;ll see your username and points.
            </p>
          </div>
          {user.username ? <JoinLeague code={code} /> : <PickUsername />}
        </>
      ) : (
        <p>This invite link doesn&apos;t work any more. Ask for a new one.</p>
      )}
    </section>
  );

  if (!user.username) {
    return (
      <div className="space-y-3">
        {invitation}
        {!invite && (
          <section className={`${CARD} space-y-4`}>
            <h2 className="text-lg font-semibold">Compete with your friends each week</h2>
            <PickUsername />
          </section>
        )}
        <HowPointsWork />
      </div>
    );
  }

  const week = weekFor(user.timezone);
  const mine = await Promise.all(
    leagues.map(async (league) => {
      const [me] = await findStandings(league.id, week, { top: 0, me: user.id });
      return { ...league, me };
    })
  );

  return (
    <div className="space-y-3">
      {invitation}
      {mine.length > 0 && (
        <section className={`${CARD} py-1!`}>
          <ul className="divide-y divide-line">
            {mine.map(({ id, name, me }) => (
              <li key={id}>
                <Link href={`/league/${id}`} className="min-h-14 py-2 flex items-center gap-2 tabular-nums">
                  <span className="flex-1 min-w-0 font-medium break-words">{name}</span>
                  {me && (
                    <span className="text-muted">
                      {me.points === 0 ? "No points yet" : `${place(me.rank)} of ${me.total}`}
                    </span>
                  )}
                  <ChevronRight size={18} className="shrink-0 text-muted" aria-hidden />
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
      <CreateLeague />
      {!leagues.some((league) => league.id === PUBLIC_LEAGUE) && (
        <section className={`${CARD} space-y-3`}>
          <div>
            <h2 className="text-lg font-semibold">Public league</h2>
            <p className="text-sm text-muted">
              Open to everyone on Routiva. They&apos;ll see your username and points.
            </p>
          </div>
          <JoinLeague />
        </section>
      )}
      <HowPointsWork />
      <ChangeUsername username={user.username} />
    </div>
  );
}

function HowPointsWork() {
  return (
    <section className={CARD}>
      <h2 className="font-medium">How points work</h2>
      <ul className="mt-1 list-disc pl-5 text-sm text-muted">
        <li>
          {POINTS.perDay} for each day you train, up to {POINTS.maxDays} days
        </li>
        <li>
          {POINTS.perBest} for each exercise where you beat your best, up to {POINTS.maxBests}
        </li>
        <li>Everyone starts again on Monday</li>
      </ul>
    </section>
  );
}
