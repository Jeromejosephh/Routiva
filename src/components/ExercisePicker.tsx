"use client";

import { useState } from "react";
import { FIELD } from "@/components/styles";
import { findExercises } from "@/lib/routine";

export default function ExercisePicker({
  id,
  label,
  names,
  taken,
  onPick,
}: {
  id: string;
  label: string;
  names: string[];
  taken: string[];
  onPick: (name: string) => void;
}) {
  const [query, setQuery] = useState("");
  const typed = query.trim().replace(/\s+/g, " ");
  const same = (a: string) => (b: string) => a.toLowerCase() === b.toLowerCase();
  const isTaken = (name: string) => taken.some(same(name));
  const options = findExercises(typed, names.filter((name) => !isTaken(name)));
  const canCreate = typed !== "" && !isTaken(typed) && !names.some(same(typed));

  function pick(name: string) {
    onPick(name);
    setQuery("");
  }

  return (
    <div>
      <label htmlFor={id} className="block text-sm mb-1">
        {label}
      </label>
      <input
        id={id}
        className={FIELD}
        value={query}
        maxLength={60}
        autoComplete="off"
        placeholder="Search or type your own"
        onChange={(e) => setQuery(e.target.value)}
        onKeyDown={(e) => {
          if (e.key !== "Enter") return;
          e.preventDefault();
          //Enter only picks an exact match, or adds exactly what was typed
          const exact = names.find(same(typed));
          if (exact && !isTaken(exact)) pick(exact);
          else if (canCreate) pick(typed);
        }}
      />
      {typed !== "" && (
        <ul className="border border-t-0 rounded-b divide-y divide-gray-700">
          {options.map((name) => (
            <li key={name}>
              <button
                type="button"
                className="w-full min-h-11 px-3 text-left hover:bg-gray-700"
                onClick={() => pick(name)}
              >
                {name}
              </button>
            </li>
          ))}
          {canCreate && (
            <li>
              <button
                type="button"
                className="w-full min-h-11 px-3 text-left hover:bg-gray-700"
                onClick={() => pick(typed)}
              >
                Add “{typed}”
              </button>
            </li>
          )}
          {isTaken(typed) && <li className="px-3 py-3 text-sm">Already on this day</li>}
        </ul>
      )}
    </div>
  );
}
