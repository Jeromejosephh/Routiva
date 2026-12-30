"use client";

import { useEffect } from "react";
import CenteredPage from "@/components/CenteredPage";
import { PRIMARY } from "@/components/styles";
import { captureException } from "@/lib/sentry";

export default function RootError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    if (process.env.NODE_ENV === "production") {
      captureException(error, { digest: error.digest, component: "RootErrorBoundary" });
    } else {
      console.error("Application error:", error);
    }
  }, [error]);

  return (
    <CenteredPage title="Something went wrong">
      <button type="button" className={`${PRIMARY} w-full`} onClick={reset}>
        Try again
      </button>
    </CenteredPage>
  );
}
