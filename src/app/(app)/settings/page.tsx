import { requireUser } from "@/lib/auth-helpers";
import { prisma } from "@/lib/db";
import { timeZoneOptions } from "@/lib/local-date";
import ThemeSettings from "@/components/ThemeSettings";
import InstallApp from "@/components/InstallApp";
import SettingsForm from "@/components/SettingsForm";
import UnitSetting from "@/components/UnitSetting";
import DataManagementSection from "@/components/DataManagementSection";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Settings",
  description:
    "Customize your Routiva experience - manage account preferences, themes, colors, timezone settings, and data export options.",
  alternates: {
    canonical: "/settings",
  },
  openGraph: {
    title: "Settings | Routiva",
    description:
      "Personalize your gym tracking experience with custom themes, preferences, and account settings.",
  },
};

export default async function SettingsPage() {
  const user = await requireUser();

  const userSettings = await prisma.user.findUnique({
    where: { id: user.id },
    select: {
      timezone: true,
      email: true,
      createdAt: true,
    },
  });

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-semibold text-center">Settings</h1>

      <div className="border rounded-lg p-6 backdrop-blur-sm bg-gray-800/80">
        <ThemeSettings />
      </div>

      <div className="border rounded-lg p-6 backdrop-blur-sm bg-gray-800/80">
        <h2 className="text-lg font-semibold mb-4">Account Information</h2>
        <div className="space-y-2 text-sm">
          <div className="flex justify-between">
            <span className="text-white">Email:</span>
            <span className="text-white">{userSettings?.email}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-white">Member since:</span>
            <span className="text-white">
              {userSettings?.createdAt.toLocaleDateString()}
            </span>
          </div>
        </div>
      </div>

      <UnitSetting saved={user.weightUnit === "lb" ? "lb" : "kg"} />

      <SettingsForm
        userSettings={userSettings}
        timeZones={timeZoneOptions(user.timezone)}
      />

      <InstallApp />

      <DataManagementSection />

      <div className="border rounded-lg p-6 backdrop-blur-sm bg-gray-800/80">
        <h2 className="text-lg font-semibold mb-4">About Routiva</h2>
        <div className="space-y-2 text-sm text-white">
          <p>Version: 1.0.0</p>
          <p>A simple, free gym routine tracker.</p>
          <a
            href="https://jeromejoseph.dev"
            target="_blank"
            rel="noopener noreferrer"
            className="text-blue-600 underline hover:text-blue-800 transition-colors"
          >
            Contact the developer at jeromejoseph.dev
          </a>
          <p className="text-xs text-white mt-1">
            You can reach out for support, feedback, or questions.
          </p>
        </div>
      </div>
    </div>
  );
}
