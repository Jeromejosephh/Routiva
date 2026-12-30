"use client";

import { useEffect } from "react";
import Link from "next/link";
import CenteredPage from "@/components/CenteredPage";
import { BUTTON } from "@/components/styles";

export default function VerifyRequestPage() {
  //clear any old sign-in that's still around
  useEffect(() => {
    void fetch("/auth/clear?redirect=__noop", {
      credentials: "include",
      cache: "no-store",
    });
  }, []);

  return (
    <CenteredPage title="Check your email" text="We sent you a sign-in link. It lasts 10 minutes.">
      <Link href="/sign-in" className={BUTTON}>
        Back to sign in
      </Link>
    </CenteredPage>
  );
}
