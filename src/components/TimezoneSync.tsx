"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { timezoneToSave } from "@/lib/local-date";

export default function TimezoneSync({
  userId,
  savedTimezone,
}: {
  userId: string;
  savedTimezone: string;
}) {
  const router = useRouter();

  useEffect(() => {
    const key = `timezoneChecked:${userId}`;
    const timezone = timezoneToSave(
      savedTimezone,
      Intl.DateTimeFormat().resolvedOptions().timeZone,
      localStorage.getItem(key) !== null
    );
    if (!timezone) {
      localStorage.setItem(key, "1");
      return;
    }

    fetch("/api/user/preferences", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ timezone }),
    })
      .then((res) => {
        if (!res.ok) return;
        localStorage.setItem(key, "1");
        router.refresh();
      })
      .catch(() => {
        //offline: try again on the next visit
      });
  }, [userId, savedTimezone, router]);

  return null;
}
