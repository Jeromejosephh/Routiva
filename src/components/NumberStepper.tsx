"use client";

import { useState } from "react";
import { Minus, Plus } from "lucide-react";
import { BUTTON } from "@/components/styles";
import { rangeMessage } from "@/lib/limits";
import { toast } from "@/lib/toast";

type NumberProps = {
  label: string;
  value: number;
  min: number;
  max: number;
  decimals?: boolean;
  onChange: (value: number) => void;
};

export function NumberBox({ label, value, min, max, decimals = false, onChange }: NumberProps) {
  //what's being typed, which can be unfinished ("52." or empty)
  const [typing, setTyping] = useState<string | null>(null);

  return (
    <input
      aria-label={label}
      className="w-16 min-[22rem]:w-20 h-11 rounded-xl border border-line bg-ink text-center text-base font-semibold tabular-nums focus:border-brand-text focus:outline-none"
      inputMode={decimals ? "decimal" : "numeric"}
      value={typing ?? String(value)}
      onFocus={(e) => e.target.select()}
      onChange={(e) => {
        const text = e.target.value.replace(",", ".").trim();
        if (!(decimals ? /^\d*\.?\d{0,2}$/ : /^\d*$/).test(text)) return;
        setTyping(text);
        if (/\d/.test(text)) onChange(clamp(Number(text), min, max));
      }}
      onBlur={() => {
        const problem = typing && /\d/.test(typing) && rangeMessage(label, Number(typing), min, max);
        if (problem) toast(problem);
        setTyping(null);
      }}
    />
  );
}

export default function NumberStepper({ step = 1, ...number }: NumberProps & { step?: number }) {
  const { label, value, min, max, onChange } = number;
  const nudge = (by: number) => onChange(clamp(value + by, min, max));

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
      <NumberBox {...number} />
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

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));
