import type { Metadata } from "next";
import Link from "next/link";
import TimezoneSync from "@/components/TimezoneSync";
import { requireUser } from "@/lib/auth-helpers";
import { prisma } from "@/lib/db";
import { formatLocalDate, isValidTimeZone, toLocalDate } from "@/lib/local-date";

export const metadata: Metadata = {
  title: "Today",
  description: "Today's workout.",
  alternates: {
    canonical: "/dashboard",
  },
};

export default async function TodayPage() {
  const user = await requireUser();
  const timezone = isValidTimeZone(user.timezone) ? user.timezone : "UTC";
  const today = toLocalDate(new Date(), timezone);

  const routine = await prisma.split.findFirst({
    where: { userId: user.id, isActive: true },
    orderBy: { updatedAt: "desc" },
    select: {
      name: true,
      days: { orderBy: { order: "asc" }, select: { id: true, name: true } },
    },
  });

  return (
    <div className="space-y-6">
      <TimezoneSync userId={user.id} savedTimezone={user.timezone} />

      <div>
        <h1 className="text-xl font-semibold">Today</h1>
        <p className="text-sm">{formatLocalDate(today)}</p>
      </div>

      <div className="border rounded-lg p-6 backdrop-blur-sm bg-gray-800/80 space-y-3">
        {routine ? (
          <>
            <h2 className="font-semibold">{routine.name}</h2>
            <p>{routine.days.map((day) => day.name).join(", ")}</p>
          </>
        ) : (
          <p>Set up your days and exercises to get started.</p>
        )}
        <Link
          href="/routine"
          className="inline-flex items-center h-11 px-5 border rounded font-medium hover:bg-gray-700"
        >
          {routine ? "Edit routine" : "Set up your routine"}
        </Link>
      </div>
    </div>
  );
}
