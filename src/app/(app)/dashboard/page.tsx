import type { Metadata } from "next";
import TimezoneSync from "@/components/TimezoneSync";
import { requireUser } from "@/lib/auth-helpers";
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

  return (
    <div className="space-y-6">
      <TimezoneSync userId={user.id} savedTimezone={user.timezone} />

      <div>
        <h1 className="text-xl font-semibold">Today</h1>
        <p className="text-sm">{formatLocalDate(today)}</p>
      </div>

      <div className="border rounded-lg p-6 backdrop-blur-sm bg-gray-200 dark:bg-gray-800/80">
        <p>You don&apos;t have a workout split yet.</p>
      </div>
    </div>
  );
}
