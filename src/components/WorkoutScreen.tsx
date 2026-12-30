"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Check, Plus } from "lucide-react";
import { saveWorkout } from "@/app/(app)/dashboard/actions";
import { saveRoutine } from "@/app/(app)/routine/actions";
import InstallApp from "@/components/InstallApp";
import ExercisePicker from "@/components/ExercisePicker";
import NumberStepper from "@/components/NumberStepper";
import { ACTION_BAR, BUTTON, CARD, FIELD, LINK, ON, PRIMARY } from "@/components/styles";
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
  showHelp = false,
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
  showHelp?: boolean; //until they have ticked off their first exercise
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
  const router = useRouter();
  const [workouts, setWorkouts] = useState(views);
  const [tab, setTab] = useState(initialTab ?? FREE);
  const [openRow, setOpenRow] = useState<number | null>(null);
  const [swapping, setSwapping] = useState(false);
  const [choosingDay, setChoosingDay] = useState(false);
  const [writingNote, setWritingNote] = useState(false);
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
  const needsWeight = (line: WorkoutLine) =>
    line.weightKg === 0 && !line.done && !infoFor(line.name).isBodyweight;

  function setDone(index: number, done: boolean) {
    setLine(index, { done });
    if (!done) return;
    navigator.vibrate?.(10);
    openLine(null);
    focusOn(`exercise-${index}`);
  }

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

  const showStatus = status.state === "error" || status.conflictId !== undefined;

  return (
    <div className="flex-1 flex flex-col gap-4">
      {workout.finished && !isPast && (
        <section className={`${CARD} animate-rise text-center py-8!`}>
          <span className="mb-4 size-14 inline-flex items-center justify-center rounded-full bg-brand">
            <Check size={28} strokeWidth={3} className="animate-pop" aria-hidden />
          </span>
          <h2 id="finished" tabIndex={-1} className="text-xl font-semibold outline-none">Workout finished</h2>
          <p className="text-muted">
            {doneCount} of {lines.length} done.
            {addNextTime.length > 0 && ` Add weight next time: ${addNextTime.join(", ")}.`}
          </p>
        </section>
      )}

      <section className={CARD}>
        <div className="flex items-baseline gap-3">
          <h2 className="text-2xl font-bold min-w-0 break-words">{workout.dayName}</h2>
          <span className="flex-1 border-b border-line" aria-hidden />
          <span className="tabular-nums text-muted">{shortDate(workout.localDate)}</span>
        </div>

        {hasRoutine && (
          <div className="mt-1">
            <button
              type="button"
              aria-expanded={choosingDay}
              className={`${LINK} min-h-11 text-sm`}
              onClick={() => setChoosingDay(!choosingDay)}
            >
              Change day
            </button>
            {choosingDay && (
              <div className="py-2 flex flex-wrap gap-2" role="group" aria-label="Day">
                {workouts.map((w) => (
                  <button
                    key={tabKey(w)}
                    type="button"
                    aria-pressed={w === workout}
                    className={`${BUTTON} ${w === workout ? ON : ""}`}
                    onClick={() => {
                      setTab(tabKey(w));
                      openLine(null);
                      setChoosingDay(false);
                      setWritingNote(false);
                    }}
                  >
                    {tabKey(w) === FREE ? "Something else" : w.dayName}
                  </button>
                ))}
              </div>
            )}
          </div>
        )}

        {isRestDay && tab === initialTab && doneCount === 0 && (
          <p className="mt-2 text-sm text-muted">It&apos;s a rest day. This one is next.</p>
        )}
        {workout.planNote && <p className="mt-2 text-sm text-muted">{workout.planNote}</p>}
        {showHelp && lines.length > 0 && doneCount === 0 && (
          <p className="mt-3 rounded-xl bg-raised p-3 text-sm">
            Tap an exercise to set your weight and reps. Next time they&apos;ll be filled in, so you
            just tap the circle.
          </p>
        )}

        <ol className="mt-2 divide-y divide-line">
          {lines.map((line, index) => {
            const info = infoFor(line.name);
            const step = stepFor(info.stepKg, unit);
            const previous = workout.previous[line.name.toLowerCase()];
            const ready = isReadyForMore(previous, workout.targetReps, line.weightKg);
            const isOpen = openRow === index;
            const heavier = toKg(fromKg(line.weightKg, unit) + step, unit);
            const muted = line.done ? "text-muted" : "";
            return (
              <li key={index}>
                <div className="flex items-stretch">
                  <button
                    type="button"
                    id={`exercise-${index}`}
                    aria-expanded={isOpen}
                    className="flex-1 min-w-0 min-h-14 py-2 flex items-center gap-2 text-left tabular-nums"
                    onClick={() => openLine(isOpen ? null : index)}
                  >
                    <span className={`flex-1 min-w-0 break-words font-medium ${muted}`}>
                      {line.name}
                      {ready && !line.done && (
                        <span className="block text-sm font-normal text-brand-text">
                          Try {weightText({ ...line, weightKg: heavier })}
                        </span>
                      )}
                    </span>
                    {needsWeight(line) ? (
                      <span className="shrink-0 text-sm text-brand-text">Set weight</span>
                    ) : (
                      <span className={`shrink-0 ${muted}`}>{weightText(line)}</span>
                    )}
                    <span className={`shrink-0 w-12 text-right ${muted}`}>
                      {line.sets}×{line.reps}
                    </span>
                  </button>
                  <button
                    type="button"
                    aria-pressed={line.done}
                    aria-label={`${line.name} done`}
                    className="group w-13 -mr-2 shrink-0 flex items-center justify-center"
                    //an exercise with no weight yet opens first, so it isn't saved as 0
                    onClick={() =>
                      needsWeight(line) && !isOpen ? openLine(index) : setDone(index, !line.done)
                    }
                  >
                    <span className="size-7 rounded-full border-2 border-muted inline-flex items-center justify-center transition group-active:scale-90 group-aria-pressed:border-brand group-aria-pressed:bg-brand">
                      {line.done && <Check size={16} strokeWidth={3} className="animate-pop" aria-hidden />}
                    </span>
                  </button>
                </div>

                {isOpen && (
                  <div className="pb-4 space-y-3 animate-appear">
                    {ready && !line.done && (
                      <div className="flex items-center justify-between gap-3">
                        <p className="text-sm text-muted">
                          You hit {workout.targetReps} reps on every set last time.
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
                      min={1}
                      max={50}
                      onChange={(sets) => setLine(index, { sets })}
                    />
                    <NumberStepper
                      label="Reps in each set"
                      value={line.reps}
                      min={1}
                      max={999}
                      onChange={(reps) => setLine(index, { reps })}
                    />
                    {!line.done && (
                      <button
                        type="button"
                        className={`${PRIMARY} w-full`}
                        onClick={() => setDone(index, true)}
                      >
                        Done
                      </button>
                    )}
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        className={BUTTON}
                        onClick={() => {
                          change({ lines: splice(lines, index + 1, 0, { ...line, done: false }) });
                          openLine(index + 1);
                        }}
                      >
                        <Plus size={16} aria-hidden /> Other weight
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
                        className="ml-auto h-11 px-2 text-sm font-medium text-danger"
                        onClick={() => {
                          change({ lines: splice(lines, index, 1) });
                          openLine(null);
                        }}
                      >
                        {isPast ? "Remove" : "Skip"}
                      </button>
                    </div>
                    {swapping && (
                      <ExercisePicker
                        startOpen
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

        <div className="mt-3 space-y-3">
          <ExercisePicker
            key={lines.length === 0 ? "first" : "more"}
            startOpen={lines.length === 0}
            id="add-exercise"
            label="Add exercise"
            names={exerciseNames}
            taken={lines.map((l) => l.name)}
            onPick={(name) => {
              change({ lines: [...lines, ...linesFor(name)] });
              openLine(lines.length);
            }}
          />
          {workout.note || writingNote ? (
            <textarea
              aria-label="Note"
              rows={2}
              maxLength={1000}
              autoFocus={writingNote}
              placeholder="Anything to remember?"
              className={`${FIELD} h-auto! py-3`}
              value={workout.note}
              onChange={(e) => {
                setWritingNote(true);
                change({ note: e.target.value });
              }}
            />
          ) : (
            lines.length > 0 && (
              <button
                type="button"
                className={`${LINK} min-h-11 text-sm`}
                onClick={() => setWritingNote(true)}
              >
                Add a note
              </button>
            )
          )}
        </div>
      </section>

      {workout.finished && !isPast && <InstallApp suggestion />}

      {!hasRoutine && !isPast && doneCount > 0 && (
        <section className={`${CARD} space-y-3`}>
          <p>Do this again next time? Save it and it&apos;s filled in for you.</p>
          <p role="alert" className="text-sm text-danger empty:hidden">
            {routineError}
          </p>
          <button type="button" className={BUTTON} disabled={savingRoutine} onClick={makeRoutine}>
            {savingRoutine ? "Saving..." : "Save as my routine"}
          </button>
        </section>
      )}

      {!hasRoutine && !isPast && doneCount === 0 && (
        <Link href="/routine" className={`${LINK} self-start min-h-11 inline-flex items-center`}>
          Set up a routine instead
        </Link>
      )}

      {lines.length > 0 && (isPast ? status.state !== "idle" : !workout.finished || showStatus) && (
        <div className={`${ACTION_BAR} mt-auto min-h-18`}>
          {!isPast && (
            <span className="absolute inset-x-0 -top-px h-0.5" aria-hidden>
              <span
                className="block h-full bg-brand transition-[width] duration-300"
                style={{ width: `${(doneCount / lines.length) * 100}%` }}
              />
            </span>
          )}
          <p role="status" className={`flex-1 min-w-0 text-sm ${showStatus ? "text-danger" : "text-muted"}`}>
            {status.message ??
              [
                !isPast && `${doneCount} of ${lines.length} done`,
                status.state === "saving" && "Saving...",
                status.state === "saved" && "Saved",
              ]
                .filter(Boolean)
                .join(" · ")}
          </p>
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
                className={`${PRIMARY} shrink-0`}
                onClick={() => {
                  change({ finished: true });
                  openLine(null);
                  window.scrollTo({ top: 0 });
                  focusOn("finished");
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

//keeps keyboard and screen reader users in place when the button they pressed goes away
function focusOn(id: string) {
  requestAnimationFrame(() => document.getElementById(id)?.focus({ preventScroll: true }));
}

function toSave(workout: Workout): Workout {
  const { id, splitDayId, dayName, localDate, note, finished, lines } = workout;
  return { id, splitDayId, dayName, localDate, note, finished, lines };
}
