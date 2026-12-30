"use client";
export const dynamic = "force-dynamic";
export const fetchCache = "force-no-store";

import { useSearchParams } from "next/navigation";
import CenteredPage from "@/components/CenteredPage";
import { PRIMARY } from "@/components/styles";

const REASONS: Record<string, string> = {
  AccessDenied: "This email isn't allowed to sign in.",
  Verification: "That sign-in link has expired or was already used.",
};

export default function AuthErrorPage() {
  const error = useSearchParams().get("error") ?? "";

  return (
    <CenteredPage title="Couldn't sign you in" text={REASONS[error] ?? "Something went wrong."}>
      {/* a full page load: clears the old sign-in before trying again */}
      <a href="/auth/clear?redirect=/sign-in" className={`${PRIMARY} w-full`}>
        Try again
      </a>
    </CenteredPage>
  );
}
