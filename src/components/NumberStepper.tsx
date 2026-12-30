"use client";

import { useState } from "react";
import { Minus, Plus } from "lucide-react";
import { BUTTON } from "@/components/styles";

export default function NumberStepper({
  label,
  value,
  step = 1,
  min,
  max,
  decimals = false,
  onChange,
}: {
  label: string;
  value: number;
  step?: number;
  min: number;
  max: number;
  decimals?: boolean;
  onChange: (value: number) => void;
}) {
  //what's being typed, which can be unfinished ("52." or empty)
  const [typing, setTyping] = useState<string | null>(null);
  const set = (next: number) => onChange(Math.min(max, Math.max(min, next)));

  function nudge(by: number) {
    setTyping(null);
    set(value + by);
  }

  return (
    <div className="flex items-center gap-2" role="group" aria-label={label}>
      <span className="flex-1 text-sm">{label}</span>
      <button
        type="button"
        className={BUTTON}
        aria-label={`${label} down`}
        disabled={value <= min}
        onClick={() => nudge(-step)}
      >
        <Minus size={16} aria-hidden />
      </button>
      <input
        aria-label={label}
        className="w-20 h-11 rounded-xl border border-line bg-ink text-center text-base font-semibold tabular-nums focus:border-brand-text focus:outline-none"
        inputMode={decimals ? "decimal" : "numeric"}
        value={typing ?? String(value)}
        onFocus={(e) => e.target.select()}
        onChange={(e) => {
          const text = e.target.value.replace(",", ".").trim();
          if (!(decimals ? /^\d*\.?\d{0,2}$/ : /^\d*$/).test(text)) return;
          setTyping(text);
          if (/\d/.test(text)) set(Number(text));
        }}
        onBlur={() => setTyping(null)}
      />
      <button
        type="button"
        className={BUTTON}
        aria-label={`${label} up`}
        disabled={value >= max}
        onClick={() => nudge(step)}
      >
        <Plus size={16} aria-hidden />
      </button>
    </div>
  );
}
