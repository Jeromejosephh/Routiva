"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowUp, Circle, CircleCheck, Minus, Plus, Trash2 } from "lucide-react";
import { saveWorkout } from "@/app/(app)/dashboard/actions";
import { saveRoutine } from "@/app/(app)/routine/actions";
import InstallApp from "@/components/InstallApp";
import ExercisePicker from "@/components/ExercisePicker";
import { useThemeClasses } from "@/components/ThemeProvider";
import { ACTION_BAR, BUTTON, CARD, FIELD } from "@/components/styles";
import { useWorkoutSaving } from "@/components/useWorkoutSaving";
import {
  formatWeight,
  fromKg,
  isReadyForMore,
  stepFor,
  toKg,
  type WeightUnit,
  type Workout,
  type WorkoutLine,
  type WorkoutSet,
  type WorkoutView,
} from "@/lib/workout";
import { dropDraft, putDraft, readDrafts } from "@/lib/workout-drafts";

const FREE = "free";
const tabKey = (workout: Workout) => workout.splitDayId ?? FREE;
//"2026-12-30" -> "30/12", like the title of a note
const shortDate = (localDate: string) => localDate.split("-").reverse().slice(0, 2).join("/");
const same = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();

function splice<T>(list: T[], start: number, remove: number, ...add: T[]): T[] {
  return [...list.slice(0, start), ...add, ...list.slice(start + remove)];
}

type ExerciseInfo = { isBodyweight: boolean; stepKg: number };

export default function WorkoutScreen({
  isPast = false,
  userId,
  unit,
  hasRoutine,
  isRestDay,
  initialTab,
  views,
  exerciseNames,
  exerciseInfo,
  latest,
}: {
  isPast?: boolean; //opened from History to fix something
  userId: string;
  unit: WeightUnit;
  hasRoutine: boolean;
  isRestDay: boolean;
  initialTab: string | null;
  views: WorkoutView[];
  exerciseNames: string[];
  exerciseInfo: Record<string, ExerciseInfo>;
  latest: Record<string, WorkoutSet[]>;
}) {
  const theme = useThemeClasses();
  const router = useRouter();
  const [workouts, setWorkouts] = useState(views);
  const [tab, setTab] = useState(initialTab ?? FREE);
  const [openRow, setOpenRow] = useState<number | null>(null);
  const [swapping, setSwapping] = useState(false);
  const [routineError, setRoutineError] = useState("");
  const [savingRoutine, setSavingRoutine] = useState(false);
  const { status, save } = useWorkoutSaving(userId);

  useEffect(() => {
    //changes this device hasn't managed to save yet win over the stored copy
    const drafts = readDrafts(userId);
    if (!drafts.length) return;
    //has to wait until the page has loaded: the server can't see the device's storage
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setWorkouts((current) =>
      current.map((view) => {
        const draft = drafts.find(
          (d) =>
            d.id === view.id ||
            (!isPast && tabKey(d) === tabKey(view) && d.localDate === view.localDate)
        );
        return draft ? { ...view, ...draft } : view;
      })
    );
  }, [userId, isPast]);

  useEffect(() => {
    //a phone left open overnight needs the new day
    const refresh = () => {
      if (document.visibilityState === "visible") router.refresh();
    };
    document.addEventListener("visibilitychange", refresh);
    return () => document.removeEventListener("visibilitychange", refresh);
  }, [router]);

  const workout = workouts.find((w) => tabKey(w) === tab) ?? workouts[0];
  const { lines } = workout;
  const doneCount = lines.filter((line) => line.done).length;
  const infoFor = (name: string): ExerciseInfo =>
    exerciseInfo[name.toLowerCase()] ?? { isBodyweight: false, stepKg: 2.5 };

  function change(changes: Partial<Workout>) {
    const next = { ...workout, ...changes };
    setWorkouts(workouts.map((w) => (w === workout ? next : w)));
    save(toSave(next));
  }

  const setLine = (index: number, changes: Partial<WorkoutLine>) =>
    change({ lines: lines.map((l, i) => (i === index ? { ...l, ...changes } : l)) });

  //same day first, then any day, then a blank start
  function linesFor(name: string): WorkoutLine[] {
    const key = name.toLowerCase();
    const sets = workout.previous[key] ?? latest[key] ?? [
      { weightKg: 0, sets: 2, reps: workout.targetReps ?? 8 },
    ];
    return sets.map((set) => ({ name, ...set, done: false }));
  }

  function openLine(index: number | null) {
    setOpenRow(index);
    setSwapping(false);
  }

  const weightText = (line: WorkoutLine) =>
    formatWeight(line.weightKg, infoFor(line.name).isBodyweight, unit);

  async function makeRoutine() {
    setSavingRoutine(true);
    setRoutineError("");
    const dayId = crypto.randomUUID();
    const names = lines.map((l) => l.name).filter((n, i, all) => all.findIndex((o) => same(o, n)) === i);
    const result = await saveRoutine({
      id: crypto.randomUUID(),
      name: "My routine",
      days: [
        {
          id: dayId,
          name: "Day 1",
          weekdays: [],
          targetReps: null,
          note: "",
          exercises: names.slice(0, 30).map((name) => ({
            name,
            targetSets: Math.min(
              20,
              lines.filter((l) => same(l.name, name)).reduce((sum, l) => sum + l.sets, 0)
            ),
          })),
        },
      ],
    }).catch(() => ({ error: "Couldn't reach Routiva. Try again." }));
    if (result.error) {
      setRoutineError(result.error);
      return setSavingRoutine(false);
    }
    //link today's workout to the new day, so its numbers are filled in next time
    const linked = { ...toSave(workout), splitDayId: dayId };
    putDraft(userId, linked);
    const saved = await saveWorkout(linked).catch(() => ({ error: "offline" }));
    if (!saved.error) dropDraft(userId, linked.id);
    window.location.assign("/routine");
  }

  const addNextTime = workout.finished
    ? [...new Set(lines.filter((l) => l.done).map((l) => l.name))].filter((name) =>
        isReadyForMore(
          lines.filter((l) => l.done && same(l.name, name)),
          workout.targetReps,
          0
        )
      )
    : [];

  return (
    <div className="space-y-4">
      {hasRoutine && (
        <div className="flex flex-wrap gap-2" role="group" aria-label="Workout">
          {workouts.map((w) => (
            <button
              key={tabKey(w)}
              type="button"
              aria-pressed={w === workout}
              className={`${BUTTON} ${w === workout ? theme.accent : "bg-gray-800/80"}`}
              onClick={() => {
                setTab(tabKey(w));
                openLine(null);
              }}
            >
              {tabKey(w) === FREE ? "Just log" : w.dayName}
            </button>
          ))}
        </div>
      )}
      {isRestDay && tab === initialTab && doneCount === 0 && (
        <p className="text-sm">Nothing planned today. This is next if you feel like training.</p>
      )}

      <section className={CARD}>
        <div className="flex items-baseline gap-3">
          <h1 className="text-2xl font-semibold min-w-0 break-words">{workout.dayName}</h1>
          <span className="flex-1 border-b border-gray-500" aria-hidden />
          <span className="tabular-nums">{shortDate(workout.localDate)}</span>
        </div>
        {workout.lastDate && (
          <p className="text-sm text-gray-300!">Last time {shortDate(workout.lastDate)}</p>
        )}

        <ol className="mt-2">
          {lines.map((line, index) => {
            const info = infoFor(line.name);
            const step = stepFor(info.stepKg, unit);
            const previous = workout.previous[line.name.toLowerCase()];
            const ready = isReadyForMore(previous, workout.targetReps, line.weightKg);
            const isOpen = openRow === index;
            const heavier = toKg(fromKg(line.weightKg, unit) + step, unit);
            const muted = line.done ? "text-gray-300!" : "";
            return (
              <li key={index} className="border-b border-gray-600">
                <div className="flex items-stretch">
                  <button
                    type="button"
                    aria-expanded={isOpen}
                    className="flex-1 min-w-0 min-h-12 py-2 flex items-center gap-2 text-left tabular-nums"
                    onClick={() => openLine(isOpen ? null : index)}
                  >
                    <span className={`flex-1 min-w-0 break-words ${muted}`}>
                      {line.name}
                      {ready && (
                        <ArrowUp
                          size={16}
                          className="inline ml-1 stroke-green-400"
                          role="img"
                          aria-label="Ready to add weight"
                        />
                      )}
                    </span>
                    <span className={`shrink-0 ${muted}`}>{weightText(line)}</span>
                    <span className={`shrink-0 w-12 text-right ${muted}`}>
                      {line.sets}×{line.reps}
                    </span>
                  </button>
                  <button
                    type="button"
                    aria-pressed={line.done}
                    aria-label={`${line.name} done`}
                    className="w-12 shrink-0 flex items-center justify-end"
                    onClick={() => setLine(index, { done: !line.done })}
                  >
                    {line.done ? (
                      <CircleCheck size={26} className="stroke-green-400" aria-hidden />
                    ) : (
                      <Circle size={26} className="stroke-gray-400" aria-hidden />
                    )}
                  </button>
                </div>

                {isOpen && (
                  <div className="pb-4 space-y-2">
                    {ready && (
                      <div className="flex items-center justify-between gap-3">
                        <p className="text-sm">
                          You reached {workout.targetReps} reps on every set last time.
                        </p>
                        <button
                          type="button"
                          className={`${BUTTON} shrink-0`}
                          onClick={() => setLine(index, { weightKg: heavier })}
                        >
                          Use {weightText({ ...line, weightKg: heavier })}
                        </button>
                      </div>
                    )}
                    <NumberStepper
                      label={`${info.isBodyweight ? "Added weight" : "Weight"} (${unit})`}
                      value={fromKg(line.weightKg, unit)}
                      step={step}
                      min={0}
                      max={2000}
                      decimals
                      onChange={(value) => setLine(index, { weightKg: toKg(value, unit) })}
                    />
                    <NumberStepper
                      label="Sets"
                      value={line.sets}
                      step={1}
                      min={1}
                      max={50}
                      onChange={(sets) => setLine(index, { sets })}
                    />
                    <NumberStepper
                      label="Reps"
                      value={line.reps}
                      step={1}
                      min={1}
                      max={999}
                      onChange={(reps) => setLine(index, { reps })}
                    />
                    <div className="flex flex-wrap gap-2 pt-1">
                      <button
                        type="button"
                        className={BUTTON}
                        onClick={() => {
                          change({ lines: splice(lines, index + 1, 0, { ...line, done: false }) });
                          openLine(index + 1);
                        }}
                      >
                        <Plus size={16} aria-hidden /> Line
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
                        className={`${BUTTON} ml-auto`}
                        onClick={() => {
                          change({ lines: splice(lines, index, 1) });
                          openLine(null);
                        }}
                      >
                        <Trash2 size={16} aria-hidden /> {isPast ? "Remove" : "Skip today"}
                      </button>
                    </div>
                    {swapping && (
                      <ExercisePicker
                        id="swap-exercise"
                        label={`Swap ${line.name} for`}
                        names={exerciseNames}
                        taken={lines.map((l) => l.name)}
                        onPick={(name) => {
                          change({ lines: splice(lines, index, 1, ...linesFor(name)) });
                          setSwapping(false);
                        }}
                      />
                    )}
                  </div>
                )}
              </li>
            );
          })}
        </ol>

        <div className="mt-4 space-y-4">
          <ExercisePicker
            id="add-exercise"
            label={lines.length ? "Add an exercise" : "What are you doing first?"}
            names={exerciseNames}
            taken={lines.map((l) => l.name)}
            onPick={(name) => {
              change({ lines: [...lines, ...linesFor(name)] });
              openLine(lines.length);
            }}
          />
          <div>
            <label htmlFor="workout-note" className="block text-sm mb-1">
              Note
            </label>
            {workout.planNote && <p className="text-sm text-gray-300! mb-1">{workout.planNote}</p>}
            <textarea
              id="workout-note"
              rows={2}
              maxLength={1000}
              className={`${FIELD} h-auto! py-2`}
              value={workout.note}
              onChange={(e) => change({ note: e.target.value })}
            />
          </div>
        </div>
      </section>

      {workout.finished && !isPast && (
        <section className={`${CARD} space-y-2`}>
          <h2 className="font-semibold">Workout finished</h2>
          <p className="text-sm">
            {doneCount === lines.length
              ? "Everything done."
              : `${doneCount} of ${lines.length} done. The rest won't count.`}
          </p>
          {addNextTime.length > 0 && (
            <p className="text-sm">Add weight next time: {addNextTime.join(", ")}.</p>
          )}
        </section>
      )}

      {workout.finished && !isPast && <InstallApp suggestion />}

      {!hasRoutine && !isPast && (
        <section className={`${CARD} space-y-3`}>
          <p className="text-sm">
            {doneCount > 0
              ? "Do this workout again? Save it as a routine and it's filled in next time."
              : "Train the same way each week? Set up a routine and it's filled in for you."}
          </p>
          <p role="alert" className="text-sm text-red-300! empty:hidden">
            {routineError}
          </p>
          {doneCount > 0 ? (
            <button type="button" className={BUTTON} disabled={savingRoutine} onClick={makeRoutine}>
              {savingRoutine ? "Saving..." : "Save as my routine"}
            </button>
          ) : (
            <Link href="/routine" className={BUTTON}>
              Set up your routine
            </Link>
          )}
        </section>
      )}

      {lines.length > 0 && (
        <div className={`${ACTION_BAR} flex items-center gap-3`}>
          <div className="flex-1 min-w-0 text-sm">
            <p>
              {doneCount} of {lines.length} done
            </p>
            <p role="status" className={status.state === "error" ? "text-red-300!" : "text-gray-300!"}>
              {status.state === "saving" && "Saving..."}
              {status.state === "saved" && "Saved"}
              {status.message}
            </p>
          </div>
          {status.conflictId ? (
            <button
              type="button"
              className={BUTTON}
              onClick={() => {
                dropDraft(userId, status.conflictId!);
                window.location.reload();
              }}
            >
              Load that one
            </button>
          ) : (
            !workout.finished &&
            !isPast && (
              <button
                type="button"
                disabled={doneCount === 0}
                className={`${theme.button} h-11 px-5 rounded font-medium shrink-0 disabled:opacity-40`}
                onClick={() => {
                  change({ finished: true });
                  openLine(null);
                }}
              >
                Finish
              </button>
            )
          )}
        </div>
      )}
    </div>
  );
}

function toSave(workout: Workout): Workout {
  const { id, splitDayId, dayName, localDate, note, finished, lines } = workout;
  return { id, splitDayId, dayName, localDate, note, finished, lines };
}

function NumberStepper({
  label,
  value,
  step,
  min,
  max,
  decimals = false,
  onChange,
}: {
  label: string;
  value: number;
  step: number;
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
        className="w-20 h-11 border rounded text-center tabular-nums bg-gray-900"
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
