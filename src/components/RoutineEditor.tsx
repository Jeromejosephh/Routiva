"use client";

import { useEffect, useState, useTransition } from "react";
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp, Minus, Plus, Trash2 } from "lucide-react";
import { saveRoutine } from "@/app/(app)/routine/actions";
import { useThemeClasses } from "@/components/ThemeProvider";
import {
  emptyDay,
  findExercises,
  routineFromTemplate,
  TEMPLATES,
  type Routine,
  type RoutineDay,
} from "@/lib/routine";
import { toast } from "@/lib/toast";

const CARD = "border rounded-lg p-4 bg-gray-800/80";
const FIELD = "w-full h-11 border rounded px-3 bg-gray-900 placeholder:text-gray-400!";
const BUTTON =
  "h-11 min-w-11 px-3 border rounded inline-flex items-center justify-center gap-2 text-sm hover:bg-gray-700 disabled:opacity-40";
//Monday first, using JavaScript's day numbers (0 = Sunday)
const WEEKDAYS = [
  [1, "Mon"],
  [2, "Tue"],
  [3, "Wed"],
  [4, "Thu"],
  [5, "Fri"],
  [6, "Sat"],
  [0, "Sun"],
] as const;

const newId = () => crypto.randomUUID();

function move<T>(list: T[], from: number, to: number): T[] {
  const next = [...list];
  next.splice(to, 0, ...next.splice(from, 1));
  return next;
}

export default function RoutineEditor({
  saved,
  exerciseNames,
}: {
  saved: Routine | null;
  exerciseNames: string[];
}) {
  const theme = useThemeClasses();
  const [routine, setRoutine] = useState(saved);
  const [dayIndex, setDayIndex] = useState(0);
  const [dirty, setDirty] = useState(false);
  const [error, setError] = useState("");
  const [saving, startSaving] = useTransition();

  useEffect(() => {
    if (!dirty) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  function change(next: Routine | null) {
    setRoutine(next);
    setDirty(next !== null);
    setError("");
  }

  if (!routine) return <StartChoice onStart={change} />;

  const day = routine.days[dayIndex];
  const setDays = (days: RoutineDay[]) => change({ ...routine, days });
  const setDay = (changes: Partial<RoutineDay>) =>
    setDays(routine.days.map((d, i) => (i === dayIndex ? { ...d, ...changes } : d)));

  function moveDay(to: number) {
    setDays(move(routine!.days, dayIndex, to));
    setDayIndex(to);
  }

  function removeDay() {
    const hasExercises = day.exercises.length > 0;
    if (hasExercises && !confirm(`Remove ${day.name || "this day"}? Past workouts are kept.`)) return;
    setDays(routine!.days.filter((_, i) => i !== dayIndex));
    setDayIndex(Math.max(0, dayIndex - 1));
  }

  function save() {
    const sent = routine;
    startSaving(async () => {
      const result = await saveRoutine(sent).catch(() => ({
        error: "Couldn't reach Routiva. Check your connection and try again.",
      }));
      if (result.error) return setError(result.error);
      setDirty(false);
      toast({ message: "Routine saved", variant: "success" });
    });
  }

  return (
    <fieldset disabled={saving} className="space-y-4 min-w-0">
      <h1 className="text-xl font-semibold">Your routine</h1>
      <div>
        <label htmlFor="routine-name" className="block text-sm mb-1">
          Routine name
        </label>
        <input
          id="routine-name"
          className={FIELD}
          value={routine.name}
          maxLength={50}
          onChange={(e) => change({ ...routine, name: e.target.value })}
        />
      </div>

      <div className="flex flex-wrap gap-2" role="group" aria-label="Days">
        {routine.days.map((d, i) => (
          <button
            key={d.id}
            type="button"
            aria-pressed={i === dayIndex}
            className={`${BUTTON} ${i === dayIndex ? theme.accent : ""}`}
            onClick={() => setDayIndex(i)}
          >
            {d.name || "Unnamed"}
          </button>
        ))}
        {routine.days.length < 14 && (
          <button
            type="button"
            className={BUTTON}
            onClick={() => {
              setDays([...routine.days, emptyDay(newId(), `Day ${routine.days.length + 1}`)]);
              setDayIndex(routine.days.length);
            }}
          >
            <Plus size={16} aria-hidden /> Day
          </button>
        )}
      </div>

      {day && (
        <DayEditor
          key={day.id}
          day={day}
          exerciseNames={exerciseNames}
          onChange={setDay}
          actions={
            <>
              <button
                type="button"
                className={BUTTON}
                aria-label="Move day earlier"
                disabled={dayIndex === 0}
                onClick={() => moveDay(dayIndex - 1)}
              >
                <ArrowLeft size={16} aria-hidden />
              </button>
              <button
                type="button"
                className={BUTTON}
                aria-label="Move day later"
                disabled={dayIndex === routine.days.length - 1}
                onClick={() => moveDay(dayIndex + 1)}
              >
                <ArrowRight size={16} aria-hidden />
              </button>
              <button type="button" className={`${BUTTON} ml-auto`} onClick={removeDay}>
                <Trash2 size={16} aria-hidden /> Remove day
              </button>
            </>
          }
        />
      )}

      <div className="sticky bottom-0 -mx-4 px-4 py-3 bg-gray-900 border-t border-gray-700 space-y-2">
        <p role="alert" className="text-sm text-red-300! empty:hidden">
          {error}
        </p>
        <div className="flex items-center gap-3">
          <button
            type="button"
            className={`${theme.button} h-11 px-5 rounded font-medium disabled:opacity-40`}
            disabled={!dirty}
            onClick={save}
          >
            {saving ? "Saving..." : "Save routine"}
          </button>
          <span className="text-sm">{dirty ? "Not saved yet" : "Saved"}</span>
          {!saved && dirty && (
            <button
              type="button"
              className="ml-auto h-11 px-2 text-sm underline"
              onClick={() => {
                setDayIndex(0);
                change(null);
              }}
            >
              Start again
            </button>
          )}
        </div>
      </div>
    </fieldset>
  );
}

function StartChoice({ onStart }: { onStart: (routine: Routine) => void }) {
  const theme = useThemeClasses();
  return (
    <div className="space-y-4">
      <h1 className="text-xl font-semibold">How do you want to start?</h1>
      <section className={`${CARD} space-y-3`}>
        <h2 className="font-semibold">Build my own</h2>
        <p className="text-sm">Any days, any exercises, in any order.</p>
        <button
          type="button"
          className={`${theme.button} h-11 px-5 rounded font-medium`}
          onClick={() =>
            onStart({ id: newId(), name: "My routine", days: [emptyDay(newId(), "Day 1")] })
          }
        >
          Start from scratch
        </button>
      </section>

      <section className={`${CARD} space-y-3`}>
        <h2 className="font-semibold">Use a template</h2>
        <p className="text-sm">Just a starting point. You can change everything.</p>
        <ul className="space-y-2">
          {TEMPLATES.map((template) => (
            <li key={template.name}>
              <button
                type="button"
                className="w-full min-h-11 px-3 py-2 border rounded flex items-center justify-between gap-3 text-left hover:bg-gray-700"
                onClick={() => onStart(routineFromTemplate(template, newId))}
              >
                <span>{template.name}</span>
                <span className="text-sm shrink-0">{template.summary}</span>
              </button>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}

function DayEditor({
  day,
  exerciseNames,
  onChange,
  actions,
}: {
  day: RoutineDay;
  exerciseNames: string[];
  onChange: (changes: Partial<RoutineDay>) => void;
  actions: React.ReactNode;
}) {
  const [openRow, setOpenRow] = useState<number | null>(null);
  const [swapping, setSwapping] = useState(false);
  const { exercises } = day;

  const setExercises = (next: RoutineDay["exercises"]) => onChange({ exercises: next });
  const updateRow = (index: number, changes: Partial<(typeof exercises)[number]>) =>
    setExercises(exercises.map((e, i) => (i === index ? { ...e, ...changes } : e)));

  function toggleRow(index: number) {
    setOpenRow(openRow === index ? null : index);
    setSwapping(false);
  }

  return (
    <section className={`${CARD} space-y-4`}>
      <div>
        <label htmlFor="day-name" className="block text-sm mb-1">
          Day name
        </label>
        <input
          id="day-name"
          className={FIELD}
          value={day.name}
          maxLength={30}
          onChange={(e) => onChange({ name: e.target.value })}
        />
      </div>

      <div role="group" aria-labelledby="weekdays-label">
        <p id="weekdays-label" className="text-sm mb-1">
          Days of the week (optional)
        </p>
        <div className="grid grid-cols-7 gap-1">
          {WEEKDAYS.map(([number, label]) => {
            const on = day.weekdays.includes(number);
            return (
              <button
                key={number}
                type="button"
                aria-pressed={on}
                className={`h-11 border rounded text-xs ${on ? "bg-white text-gray-900!" : "hover:bg-gray-700"}`}
                onClick={() =>
                  onChange({
                    weekdays: on
                      ? day.weekdays.filter((d) => d !== number)
                      : [...day.weekdays, number],
                  })
                }
              >
                {label}
              </button>
            );
          })}
        </div>
      </div>

      <div>
        <h2 className="text-sm mb-1">Exercises</h2>
        <ol className="border-t border-gray-600">
          {exercises.map((exercise, index) => (
            <li key={exercise.name} className="border-b border-gray-600">
              <button
                type="button"
                className="w-full min-h-12 py-2 flex items-center justify-between gap-3 text-left"
                aria-expanded={openRow === index}
                onClick={() => toggleRow(index)}
              >
                <span className="min-w-0 break-words">{exercise.name}</span>
                <span className="text-sm shrink-0 tabular-nums">
                  {exercise.targetSets} {exercise.targetSets === 1 ? "set" : "sets"}
                </span>
              </button>
              {openRow === index && (
                <div className="pb-3 space-y-3">
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      className={BUTTON}
                      aria-label="One set fewer"
                      disabled={exercise.targetSets <= 1}
                      onClick={() => updateRow(index, { targetSets: exercise.targetSets - 1 })}
                    >
                      <Minus size={16} aria-hidden />
                    </button>
                    <button
                      type="button"
                      className={BUTTON}
                      aria-label="One set more"
                      disabled={exercise.targetSets >= 20}
                      onClick={() => updateRow(index, { targetSets: exercise.targetSets + 1 })}
                    >
                      <Plus size={16} aria-hidden />
                    </button>
                    <button
                      type="button"
                      className={BUTTON}
                      aria-label="Move up"
                      disabled={index === 0}
                      onClick={() => {
                        setExercises(move(exercises, index, index - 1));
                        setOpenRow(index - 1);
                      }}
                    >
                      <ArrowUp size={16} aria-hidden />
                    </button>
                    <button
                      type="button"
                      className={BUTTON}
                      aria-label="Move down"
                      disabled={index === exercises.length - 1}
                      onClick={() => {
                        setExercises(move(exercises, index, index + 1));
                        setOpenRow(index + 1);
                      }}
                    >
                      <ArrowDown size={16} aria-hidden />
                    </button>
                    <button
                      type="button"
                      className={BUTTON}
                      aria-expanded={swapping}
                      onClick={() => setSwapping(!swapping)}
                    >
                      Swap
                    </button>
                    <button
                      type="button"
                      className={BUTTON}
                      aria-label={`Remove ${exercise.name}`}
                      onClick={() => {
                        setExercises(exercises.filter((_, i) => i !== index));
                        setOpenRow(null);
                      }}
                    >
                      <Trash2 size={16} aria-hidden />
                    </button>
                  </div>
                  {swapping && (
                    <ExercisePicker
                      id="swap-exercise"
                      label={`Swap ${exercise.name} for`}
                      names={exerciseNames}
                      taken={exercises.map((e) => e.name)}
                      onPick={(name) => {
                        updateRow(index, { name });
                        setSwapping(false);
                      }}
                    />
                  )}
                </div>
              )}
            </li>
          ))}
        </ol>
        {exercises.length < 30 && (
          <div className="mt-3">
            <ExercisePicker
              id="add-exercise"
              label="Add an exercise"
              names={exerciseNames}
              taken={exercises.map((e) => e.name)}
              onPick={(name) => setExercises([...exercises, { name, targetSets: 2 }])}
            />
          </div>
        )}
      </div>

      <div>
        <label htmlFor="target-reps" className="block text-sm mb-1">
          Add weight after reaching this many reps (optional)
        </label>
        <input
          id="target-reps"
          className={FIELD}
          inputMode="numeric"
          placeholder="No target"
          value={day.targetReps ?? ""}
          onChange={(e) => {
            const digits = e.target.value.replace(/\D/g, "").slice(0, 3);
            onChange({ targetReps: digits ? Number(digits) : null });
          }}
        />
      </div>

      <div>
        <label htmlFor="day-note" className="block text-sm mb-1">
          Note (optional)
        </label>
        <input
          id="day-note"
          className={FIELD}
          value={day.note}
          maxLength={200}
          onChange={(e) => onChange({ note: e.target.value })}
        />
      </div>

      <div className="flex gap-2">{actions}</div>
    </section>
  );
}

function ExercisePicker({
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
