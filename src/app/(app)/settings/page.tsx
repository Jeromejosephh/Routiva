import { requireUser } from "@/lib/auth-helpers";
import { prisma } from "@/lib/db";
import { timeZoneOptions } from "@/lib/local-date";
import InstallApp from "@/components/InstallApp";
import SiteCredit from "@/components/SiteCredit";
import RestSetting from "@/components/RestSetting";
import SettingsForm from "@/components/SettingsForm";
import { ReplayTour } from "@/components/Tour";
import UnitSetting from "@/components/UnitSetting";
import DataManagementSection from "@/components/DataManagementSection";
import { BUTTON, CARD } from "@/components/styles";
import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Settings",
  description:
    "Your units, timezone, data and account.",
  alternates: {
    canonical: "/settings",
  },
  openGraph: {
    title: "Settings | Routiva",
    description:
      "Your units, timezone, data and account.",
  },
};

export default async function SettingsPage() {
  const user = await requireUser();

  const userSettings = await prisma.user.findUnique({
    where: { id: user.id },
    select: {
      timezone: true,
      email: true,
    },
  });

  return (
    <div className="flex-1 flex flex-col gap-3">
      <section className={`${CARD} space-y-4`}>
        <UnitSetting saved={user.weightUnit === "lb" ? "lb" : "kg"} />
        <RestSetting saved={user.restSeconds} />
        <SettingsForm
          userSettings={userSettings}
          timeZones={timeZoneOptions(user.timezone)}
        />
      </section>

      <ReplayTour />

      <InstallApp />

      <section className={`${CARD} flex items-center justify-between gap-4`}>
        <div className="min-w-0">
          <h2 className="font-medium">Signed in as</h2>
          <p className="text-sm text-muted break-words">{userSettings?.email}</p>
        </div>
        <Link href="/sign-out" className={`${BUTTON} shrink-0`}>
          Sign out
        </Link>
      </section>

      <DataManagementSection userId={user.id} />

      <div className="mt-auto pt-6">
        <SiteCredit />
      </div>
    </div>
  );
}
