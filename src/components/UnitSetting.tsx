"use client";

import { useState } from "react";
import { useThemeClasses } from "@/components/ThemeProvider";
import { BUTTON } from "@/components/styles";
import { toast } from "@/lib/toast";
import type { WeightUnit } from "@/lib/workout";

export default function UnitSetting({ saved }: { saved: WeightUnit }) {
  const theme = useThemeClasses();
  const [unit, setUnit] = useState(saved);
  const [saving, setSaving] = useState(false);

  async function choose(next: WeightUnit) {
    if (next === unit) return;
    setUnit(next);
    setSaving(true);
    const ok = await fetch("/api/user/preferences", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ weightUnit: next }),
    }).then(
      (res) => res.ok,
      () => false
    );
    setSaving(false);
    if (ok) return toast({ message: `Weights now show in ${next}`, variant: "success" });
    setUnit(unit);
    toast({ message: "Couldn't change the unit. Try again.", variant: "error" });
  }

  return (
    <section className="border rounded-lg p-6 backdrop-blur-sm bg-gray-800/80">
      <h2 id="unit-label" className="text-lg font-semibold mb-4">
        Weight unit
      </h2>
      <div role="group" aria-labelledby="unit-label" className="grid grid-cols-2 gap-2">
        {(["kg", "lb"] as const).map((option) => (
          <button
            key={option}
            type="button"
            disabled={saving}
            aria-pressed={unit === option}
            className={`${BUTTON} ${unit === option ? theme.accent : ""}`}
            onClick={() => choose(option)}
          >
            {option}
          </button>
        ))}
      </div>
    </section>
  );
}
