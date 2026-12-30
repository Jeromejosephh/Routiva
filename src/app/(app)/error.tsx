"use client";

import { useEffect } from "react";
import { CARD, PRIMARY } from "@/components/styles";
import { captureException } from "@/lib/sentry";

export default function AppError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    if (process.env.NODE_ENV === "production") {
      captureException(error, { digest: error.digest, component: "AppErrorBoundary" });
    } else {
      console.error("App error:", error);
    }
  }, [error]);

  return (
    <section className={`${CARD} space-y-4`}>
      <p>This page didn&apos;t load.</p>
      <button type="button" className={PRIMARY} onClick={reset}>
        Try again
      </button>
    </section>
  );
}
