"use client";

import { useState } from "react";
import { REST_CHOICES, restLabel } from "@/lib/rest";
import { toast } from "@/lib/toast";

export default function RestSetting({ saved }: { saved: number }) {
  const [seconds, setSeconds] = useState(saved);

  async function choose(next: number) {
    setSeconds(next);
    const ok = await fetch("/api/user/preferences", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ restSeconds: next }),
    }).then(
      (res) => res.ok,
      () => false
    );
    if (ok) return;
    setSeconds(seconds);
    toast({ message: "Couldn't change the rest timer. Try again.", variant: "error" });
  }

  return (
    <div className="flex items-center justify-between gap-4">
      <label htmlFor="rest" className="font-medium">
        Rest timer
      </label>
      <select
        id="rest"
        value={seconds}
        className="h-11 rounded-xl bg-raised px-3 text-sm"
        onChange={(e) => choose(Number(e.target.value))}
      >
        {REST_CHOICES.map((choice) => (
          <option key={choice} value={choice}>
            {restLabel(choice)}
          </option>
        ))}
      </select>
    </div>
  );
}
