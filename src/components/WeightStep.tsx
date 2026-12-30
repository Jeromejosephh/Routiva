"use client";

import { useState, useTransition } from "react";
import { setWeightStep } from "@/app/(app)/history/actions";
import { useThemeClasses } from "@/components/ThemeProvider";
import { BUTTON } from "@/components/styles";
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
  const theme = useThemeClasses();
  const [step, setStep] = useState(saved);
  const [saving, startSaving] = useTransition();

  function choose(next: number) {
    if (next === step) return;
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
    <div role="group" aria-labelledby="step-label">
      <h2 id="step-label" className="font-semibold">
        Add weight in steps of
      </h2>
      <div className="mt-3 grid grid-cols-4 gap-2">
        {WEIGHT_STEPS.map((option) => (
          <button
            key={option}
            type="button"
            disabled={saving}
            aria-pressed={option === step}
            className={`${BUTTON} ${option === step ? theme.accent : ""}`}
            onClick={() => choose(option)}
          >
            {stepFor(option, unit)}
            {unit}
          </button>
        ))}
      </div>
    </div>
  );
}
