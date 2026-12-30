"use client";

import { useEffect } from "react";
import { keepTodayOnDevice, refreshSavedCopy } from "@/lib/offline";

export default function OfflineCopy() {
  useEffect(() => {
    void keepTodayOnDevice();
    //picks up changes to the routine and settings when the app is put away
    const refresh = () => {
      if (document.visibilityState === "hidden" && navigator.onLine) void refreshSavedCopy();
    };
    document.addEventListener("visibilitychange", refresh);
    return () => document.removeEventListener("visibilitychange", refresh);
  }, []);

  return null;
}
