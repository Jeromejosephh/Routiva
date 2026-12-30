"use client";

import { useRef, useState } from "react";
import { Plus } from "lucide-react";
import { BUTTON, FIELD } from "@/components/styles";
import { findExercises } from "@/lib/routine";

export default function ExercisePicker({
  id,
  label,
  names,
  taken,
  startOpen = false,
  onPick,
  onClose,
}: {
  id: string;
  label: string;
  names: string[];
  taken: string[];
  startOpen?: boolean; //show the search box straight away instead of a button
  onPick: (name: string) => void;
  onClose?: () => void; //when Escape closes it
}) {
  const [open, setOpen] = useState(startOpen);
  const [query, setQuery] = useState("");
  const opener = useRef<HTMLButtonElement>(null);
  const typed = query.trim().replace(/\s+/g, " ");
  const same = (a: string) => (b: string) => a.toLowerCase() === b.toLowerCase();
  const isTaken = (name: string) => taken.some(same(name));
  const options = findExercises(typed, names.filter((name) => !isTaken(name)));
  const canCreate = typed !== "" && !isTaken(typed) && !names.some(same(typed));

  function pick(name: string) {
    onPick(name);
    setQuery("");
    setOpen(startOpen);
  }

  function close() {
    setQuery("");
    setOpen(false);
    onClose?.();
    //back to the button, so the keyboard doesn't lose its place
    requestAnimationFrame(() => opener.current?.focus());
  }

  if (!open) {
    return (
      <button
        type="button"
        ref={opener}
        className={`${BUTTON} w-full`}
        onClick={() => setOpen(true)}
      >
        <Plus size={18} aria-hidden /> {label}
      </button>
    );
  }

  return (
    <div>
      <input
        id={id}
        aria-label={label}
        className={FIELD}
        value={query}
        maxLength={60}
        autoComplete="off"
        autoFocus={!startOpen || onClose !== undefined}
        placeholder="Search, or type your own exercise"
        onChange={(e) => setQuery(e.target.value)}
        onBlur={() => open && query === "" && setOpen(startOpen)}
        onKeyDown={(e) => {
          if (e.key === "Escape") return close();
          if (e.key !== "Enter") return;
          e.preventDefault();
          //Enter only picks an exact match, or adds exactly what was typed
          const exact = names.find(same(typed));
          if (exact && !isTaken(exact)) pick(exact);
          else if (canCreate) pick(typed);
        }}
      />
      {typed !== "" && (
        <ul className="mt-2 rounded-xl border border-line divide-y divide-line">
          {options.map((name) => (
            <li key={name}>
              <button type="button" className="w-full min-h-12 px-3 text-left" onClick={() => pick(name)}>
                {name}
              </button>
            </li>
          ))}
          {canCreate && (
            <li>
              <button
                type="button"
                className="w-full min-h-12 px-3 text-left text-brand-text"
                onClick={() => pick(typed)}
              >
                Add “{typed}”
              </button>
            </li>
          )}
          {isTaken(typed) && <li className="p-3 text-sm text-muted">Already on this day</li>}
        </ul>
      )}
    </div>
  );
}
