"use client";

import { useEffect, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp, ChevronDown, Plus } from "lucide-react";
import { saveRoutine } from "@/app/(app)/routine/actions";
import Expand from "@/components/Expand";
import ExercisePicker from "@/components/ExercisePicker";
import NumberStepper from "@/components/NumberStepper";
import { ACTION_BAR, BUTTON, CARD, FIELD, LINK, ON, PRIMARY } from "@/components/styles";
import { MAX_REPS, MAX_SETS, MAX_WEIGHT_KG } from "@/lib/limits";
import {
  DEFAULT_REPS,
  emptyDay,
  planText,
  type OneSet,
  type Routine,
  type RoutineDay,
  type RoutineExercise,
} from "@/lib/routine";
import { toast } from "@/lib/toast";
import { describeSets, fromKg, resize, stepFor, toKg, type WeightUnit } from "@/lib/workout";

//Monday first, using JavaScript's day numbers (0 = Sunday)
const WEEKDAYS = [
  [1, "Monday"],
  [2, "Tuesday"],
  [3, "Wednesday"],
  [4, "Thursday"],
  [5, "Friday"],
  [6, "Saturday"],
  [0, "Sunday"],
] as const;

const newId = () => crypto.randomUUID();

function move<T>(list: T[], from: number, to: number): T[] {
  const next = [...list];
  next.splice(to, 0, ...next.splice(from, 1));
  return next;
}

export default function RoutineEditor({
  start,
  isNew,
  exerciseNames,
  fromNotes,
}: {
  start: Routine;
  isNew: boolean; //picked just now and not saved yet
  exerciseNames: string[];
  fromNotes?: { unit: WeightUnit; summary: React.ReactNode }; //just read, so there are things to check
}) {
  const router = useRouter();
  const [routine, setRoutine] = useState(start);
  const [dayIndex, setDayIndex] = useState(0);
  const [edited, setEdited] = useState(fromNotes !== undefined);
  const [error, setError] = useState("");
  const [saving, startSaving] = useTransition();

  useEffect(() => {
    if (!edited) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    //the tabs don't reload the page, so they need their own warning
    const warnOnLink = (event: MouseEvent) => {
      if (!(event.target as Element).closest("a")) return;
      if (confirm("Leave without saving your changes?")) return;
      event.preventDefault();
      event.stopPropagation();
    };
    window.addEventListener("beforeunload", warn);
    document.addEventListener("click", warnOnLink, true);
    return () => {
      window.removeEventListener("beforeunload", warn);
      document.removeEventListener("click", warnOnLink, true);
    };
  }, [edited]);

  const day = routine.days[dayIndex];

  function setDays(days: RoutineDay[]) {
    setRoutine({ ...routine, days });
    setEdited(true);
    setError("");
  }

  const setDay = (changes: Partial<RoutineDay>) =>
    setDays(routine.days.map((d, i) => (i === dayIndex ? { ...d, ...changes } : d)));

  function moveDay(to: number) {
    setDays(move(routine.days, dayIndex, to));
    setDayIndex(to);
  }

  function removeDay() {
    const hasExercises = day.exercises.length > 0;
    if (hasExercises && !confirm(`Remove ${day.name || "this day"}? Past workouts are kept.`)) return;
    setDays(routine.days.filter((_, i) => i !== dayIndex));
    setDayIndex(Math.max(0, dayIndex - 1));
  }

  function save() {
    startSaving(async () => {
      const result = await saveRoutine(routine).catch(() => ({
        error: "No connection. Try again.",
      }));
      if (result.error) return setError(result.error);
      setEdited(false);
      if (isNew || fromNotes) router.push("/dashboard");
      else toast({ message: "Routine saved", variant: "success" });
    });
  }

  return (
    <div className="flex-1 flex flex-col">
    <fieldset disabled={saving} className="contents">
    <div className="flex-1 flex flex-col gap-4">
      {fromNotes?.summary}
      <div className="flex flex-wrap gap-2" role="group" aria-label="Days">
        {routine.days.map((d, i) => (
          <button
            key={d.id}
            type="button"
            aria-pressed={i === dayIndex}
            className={`${BUTTON} ${i === dayIndex ? ON : ""}`}
            onClick={() => setDayIndex(i)}
          >
            {d.name || "Unnamed"}
          </button>
        ))}
        {routine.days.length < 14 && (
          <button
            type="button"
            className={`${BUTTON} bg-transparent!`}
            onClick={() => {
              setDays([...routine.days, emptyDay(newId(), `Day ${routine.days.length + 1}`)]);
              setDayIndex(routine.days.length);
            }}
          >
            <Plus size={16} aria-hidden /> Add day
          </button>
        )}
      </div>

      {day && (
        <DayEditor
          key={day.id}
          day={day}
          exerciseNames={exerciseNames}
          startUnit={fromNotes?.unit}
          onChange={setDay}
          actions={
            <div className="flex items-center gap-2">
              {routine.days.length > 1 && (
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
                </>
              )}
              <button
                type="button"
                className="ml-auto h-11 px-2 text-sm font-medium text-danger"
                onClick={removeDay}
              >
                Remove day
              </button>
            </div>
          }
        />
      )}

      {!isNew && !fromNotes && !edited && (
        <Link href="/routine?start=paste" className={`${LINK} min-h-11 self-start inline-flex items-center text-sm`}>
          Paste days from Notes
        </Link>
      )}

      {(isNew || edited) && (
        <div className={`${ACTION_BAR} mt-auto flex-wrap`}>
          <p role="alert" className="w-full text-sm text-danger empty:hidden">
            {error}
          </p>
          <button type="button" className={`${PRIMARY} flex-1`} onClick={save}>
            {saving ? "Saving..." : isNew ? "Save and start training" : "Save changes"}
          </button>
        </div>
      )}
    </div>
    </fieldset>
    </div>
  );
}

function DayEditor({
  day,
  exerciseNames,
  startUnit,
  onChange,
  actions,
}: {
  day: RoutineDay;
  exerciseNames: string[];
  startUnit?: WeightUnit; //only while checking pasted notes: later, their workouts hold the weights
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

  function moveRow(from: number, to: number) {
    setExercises(move(exercises, from, to));
    setOpenRow(to);
  }

  return (
    <>
      <section className={`${CARD} space-y-3 animate-appear`}>
        {exercises.length > 0 && (
          <ol className="-mt-2 divide-y divide-line" aria-label={`Exercises on ${day.name}`}>
            {exercises.map((exercise, index) => (
              <li key={exercise.name}>
                <button
                  type="button"
                  className="w-full min-h-13 py-2 flex items-center gap-3 text-left"
                  aria-expanded={openRow === index}
                  onClick={() => toggleRow(index)}
                >
                  <span className="flex-1 min-w-0 break-words font-medium">
                    {exercise.name}
                    {startUnit && exercise.start && (
                      <span className="block text-sm font-normal text-muted">{startText(resize(exercise.start, exercise.targetSets), startUnit)}</span>
                    )}
                  </span>
                  <span className="shrink-0 text-sm text-muted tabular-nums">
                    {planText(exercise)}
                  </span>
                  <ChevronDown
                    size={18}
                    className={`shrink-0 text-muted transition ${openRow === index ? "rotate-180" : ""}`}
                    aria-hidden
                  />
                </button>
                <Expand open={openRow === index}>
                  <div className="pb-4 space-y-3">
                    <NumberStepper
                      label="Sets"
                      value={exercise.targetSets}
                      min={1}
                      max={MAX_SETS}
                      onChange={(targetSets) => updateRow(index, { targetSets })}
                    />
                    {startUnit && (
                      <NumberStepper
                        label={`Starting weight (${startUnit})`}
                        value={fromKg(Math.max(0, ...(exercise.start ?? []).map((set) => set.weightKg)), startUnit)}
                        min={0}
                        max={fromKg(MAX_WEIGHT_KG, startUnit)}
                        step={stepFor(2.5, startUnit)}
                        decimals
                        onChange={(weight) =>
                          updateRow(index, {
                            start: (exercise.start ?? [{ reps: exercise.repMin ?? 8 }]).map((set) => ({
                              reps: set.reps,
                              weightKg: toKg(weight, startUnit),
                            })),
                          })
                        }
                      />
                    )}
                    <RepRange exercise={exercise} onChange={(range) => updateRow(index, range)} />
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        className={BUTTON}
                        aria-label="Move up"
                        disabled={index === 0}
                        onClick={() => moveRow(index, index - 1)}
                      >
                        <ArrowUp size={16} aria-hidden />
                      </button>
                      <button
                        type="button"
                        className={BUTTON}
                        aria-label="Move down"
                        disabled={index === exercises.length - 1}
                        onClick={() => moveRow(index, index + 1)}
                      >
                        <ArrowDown size={16} aria-hidden />
                      </button>
                      <button
                        type="button"
                        id="swap-button"
                        className={BUTTON}
                        aria-expanded={swapping}
                        onClick={() => setSwapping(!swapping)}
                      >
                        Swap
                      </button>
                      <button
                        type="button"
                        className="ml-auto h-11 px-2 text-sm font-medium text-danger"
                        onClick={() => {
                          setExercises(exercises.filter((_, i) => i !== index));
                          setOpenRow(null);
                        }}
                      >
                        Remove
                      </button>
                    </div>
                    {swapping && (
                      <ExercisePicker
                        startOpen
                        id="swap-exercise"
                        label={`Swap ${exercise.name} for`}
                        names={exerciseNames}
                        taken={exercises.map((e) => e.name)}
                        onPick={(name) => {
                          updateRow(index, { name, start: undefined });
                          setSwapping(false);
                        }}
                        onClose={() => {
                          setSwapping(false);
                          requestAnimationFrame(() => document.getElementById("swap-button")?.focus());
                        }}
                      />
                    )}
                  </div>
                </Expand>
              </li>
            ))}
          </ol>
        )}
        {exercises.length < 30 && (
          <ExercisePicker
            key={exercises.length === 0 ? "first" : "more"}
            startOpen={exercises.length === 0}
            id="add-exercise"
            label="Add exercise"
            names={exerciseNames}
            taken={exercises.map((e) => e.name)}
            onPick={(name) => setExercises([...exercises, { name, targetSets: 2, ...DEFAULT_REPS }])}
          />
        )}
      </section>

      <details className={`${CARD} group`}>
        <summary className="-m-4 p-4 flex items-center justify-between font-medium list-none [&::-webkit-details-marker]:hidden">
          Day options
          <ChevronDown size={18} className="text-muted transition group-open:rotate-180" aria-hidden />
        </summary>
        <div className="mt-6 space-y-5">
          <div>
            <label htmlFor="day-name" className="block text-sm font-medium mb-2">
              Name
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
            <p id="weekdays-label" className="text-sm font-medium">
              Train on
            </p>
            <p className="text-sm text-muted">Leave empty to do your days in order.</p>
            <div className="mt-2 grid grid-cols-7 gap-1">
              {WEEKDAYS.map(([number, name]) => {
                const on = day.weekdays.includes(number);
                return (
                  <button
                    key={number}
                    type="button"
                    aria-pressed={on}
                    aria-label={name}
                    className={`h-11 rounded-xl bg-raised text-sm font-medium transition ${on ? ON : "text-muted"}`}
                    onClick={() =>
                      onChange({
                        weekdays: on
                          ? day.weekdays.filter((d) => d !== number)
                          : [...day.weekdays, number],
                      })
                    }
                  >
                    {name[0]}
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <label htmlFor="day-note" className="block text-sm font-medium mb-2">
              Reminder to yourself
            </label>
            <input
              id="day-note"
              className={FIELD}
              placeholder="Shown when you train this day"
              value={day.note}
              maxLength={200}
              onChange={(e) => onChange({ note: e.target.value })}
            />
          </div>

          {actions}
        </div>
      </details>
    </>
  );
}

function startText(start: OneSet[], unit: WeightUnit): string {
  const { weight, reps } = describeSets(start, false, unit);
  return start.some((set) => set.weightKg > 0) ? `Starts at ${weight}, ${reps}` : `Starts at ${reps}`;
}

//reach the highest on every set and Today suggests more weight
function RepRange({
  exercise: { repMin, repMax },
  onChange,
}: {
  exercise: RoutineExercise;
  onChange: (range: Pick<RoutineExercise, "repMin" | "repMax">) => void;
}) {
  if (repMin === null || repMax === null) {
    return (
      <button type="button" className={`${LINK} min-h-11 text-sm`} onClick={() => onChange(DEFAULT_REPS)}>
        Add a rep range
      </button>
    );
  }
  return (
    <>
      <NumberStepper
        label="Lowest reps"
        value={repMin}
        min={1}
        max={MAX_REPS}
        onChange={(low) => onChange({ repMin: low, repMax: Math.max(low, repMax) })}
      />
      <NumberStepper
        label="Highest reps"
        value={repMax}
        min={repMin}
        max={MAX_REPS}
        onChange={(high) => onChange({ repMin, repMax: high })}
      />
      <div className="flex items-center justify-between gap-4 text-sm">
        <p className="text-muted">Hit the highest on every set and we&apos;ll suggest more weight.</p>
        <button
          type="button"
          className={`${LINK} min-h-11 shrink-0`}
          onClick={() => onChange({ repMin: null, repMax: null })}
        >
          No range
        </button>
      </div>
    </>
  );
}
