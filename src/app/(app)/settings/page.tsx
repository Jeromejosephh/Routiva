import { requireUser } from "@/lib/auth-helpers";
import { prisma } from "@/lib/db";
import { timeZoneOptions } from "@/lib/local-date";
import InstallApp from "@/components/InstallApp";
import SettingsForm from "@/components/SettingsForm";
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
    <div className="space-y-3">
      <section className={`${CARD} space-y-4`}>
        <UnitSetting saved={user.weightUnit === "lb" ? "lb" : "kg"} />
        <SettingsForm
          userSettings={userSettings}
          timeZones={timeZoneOptions(user.timezone)}
        />
      </section>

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

      <DataManagementSection />
    </div>
  );
}
