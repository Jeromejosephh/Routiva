import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Crown } from "lucide-react";
import { InviteFriends, LeaveLeague, RemoveMember, ReportName } from "@/components/LeagueForms";
import { CARD } from "@/components/styles";
import { requireUser } from "@/lib/auth-helpers";
import { prisma } from "@/lib/db";
import { MAX_MEMBERS, PUBLIC_LEAGUE } from "@/lib/league";
import { findLastWinners, findRunner, findStandings, weekFor } from "@/lib/league-queries";

export const metadata: Metadata = { title: "League" };

const count = (n: number, one: string) => `${n} ${n === 1 ? one : `${one}s`}`;

export default async function LeagueBoardPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await requireUser(`/league/${id}`);
  const league = await prisma.league.findFirst({
    where: { id, members: { some: { userId: user.id } } },
    select: { name: true, code: true },
  });
  if (!league) notFound();

  const week = weekFor(user.timezone);
  const [standings, winners, runner] = await Promise.all([
    findStandings(id, week, { top: MAX_MEMBERS, me: user.id }),
    findLastWinners(id, week),
    findRunner(id),
  ]);
  const me = standings.find((s) => s.userId === user.id);
  //nobody runs the public league, so reports go to whoever runs Routiva
  const canReport = id === PUBLIC_LEAGUE && Boolean(process.env.REPORT_EMAIL);
  const canRemove = league.code !== null && runner === user.id;

  return (
    <div className="space-y-3">
      <div className="mb-4">
        <h1 className="text-2xl font-bold break-words">{league.name}</h1>
        <p className="text-sm text-muted">This week&apos;s points</p>
      </div>
      <section className={`${CARD} py-1!`}>
        <ol className="divide-y divide-line">
          {standings.map(({ userId, username, points, rank }) => (
            <li
              key={userId}
              aria-current={userId === user.id || undefined}
              className="min-h-14 py-1 flex items-center gap-3 tabular-nums aria-[current]:font-semibold aria-[current]:text-brand-text"
            >
              <span className="min-w-6 text-muted">{rank}</span>
              <span className="flex-1 min-w-0 flex items-center gap-2">
                <span className="min-w-0 break-words">{username}</span>
                {winners.includes(userId) && (
                  <Crown size={18} className="shrink-0 text-amber-300" role="img" aria-label="Won last week" />
                )}
              </span>
              <span>{points}</span>
              {canRemove && userId !== user.id && (
                <RemoveMember leagueId={id} userId={userId} username={username} />
              )}
              {canReport &&
                (userId === user.id ? <span className="-mr-3 size-11" /> : <ReportName userId={userId} username={username} />)}
            </li>
          ))}
        </ol>
      </section>
      {me && (
        <p className="px-4 text-sm text-muted">
          You: {count(me.days, "day")} trained, {count(me.bests, "new best")}
        </p>
      )}
      {league.code && <InviteFriends name={league.name} code={league.code} />}
      <LeaveLeague id={id} isLast={league.code !== null && standings.length === 1} />
    </div>
  );
}
