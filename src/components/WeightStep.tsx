"use client";

import { useState, useTransition } from "react";
import { setWeightStep } from "@/app/(app)/history/actions";
import Choice from "@/components/Choice";
import { toast } from "@/lib/toast";
import { stepFor, WEIGHT_STEPS, type WeightUnit } from "@/lib/workout";

export default function WeightStep({
  exerciseId,
  saved,
  unit,
}: {
  exerciseId: string;
  saved: number;
  unit: WeightUnit;
}) {
  const [step, setStep] = useState(saved);
  const [saving, startSaving] = useTransition();

  function choose(next: number) {
    const before = step;
    setStep(next);
    startSaving(async () => {
      const { error } = await setWeightStep(exerciseId, next).catch(() => ({
        error: "No connection. Try again.",
      }));
      if (!error) return;
      setStep(before);
      toast({ message: error, variant: "error" });
    });
  }

  return (
    <div>
      <h2 className="text-lg font-semibold">Go up by</h2>
      <p className="mt-1 mb-3 text-sm text-muted">The next weight we suggest for this exercise.</p>
      <Choice
        label="Go up by"
        options={WEIGHT_STEPS.map((kg) => ({ value: kg, label: `${stepFor(kg, unit)}${unit}` }))}
        value={step}
        disabled={saving}
        onChange={choose}
      />
    </div>
  );
}
