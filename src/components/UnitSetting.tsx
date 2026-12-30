"use client";

import { useState } from "react";
import Choice from "@/components/Choice";
import { toast } from "@/lib/toast";
import type { WeightUnit } from "@/lib/workout";

export default function UnitSetting({ saved }: { saved: WeightUnit }) {
  const [unit, setUnit] = useState(saved);
  const [saving, setSaving] = useState(false);

  async function choose(next: WeightUnit) {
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
    if (ok) return;
    setUnit(unit);
    toast({ message: "Couldn't change the unit. Try again.", variant: "error" });
  }

  return (
    <div className="flex items-center justify-between gap-4">
      <span className="font-medium">Weights in</span>
      <div className="w-36">
        <Choice
          label="Weights in"
          options={[
            { value: "kg", label: "kg" },
            { value: "lb", label: "lb" },
          ]}
          value={unit}
          disabled={saving}
          onChange={choose}
        />
      </div>
    </div>
  );
}
