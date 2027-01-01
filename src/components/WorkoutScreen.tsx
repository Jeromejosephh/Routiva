"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Check } from "lucide-react";
import { saveWorkout } from "@/app/(app)/dashboard/actions";
import { saveRoutine } from "@/app/(app)/routine/actions";
import InstallApp from "@/components/InstallApp";
import Expand from "@/components/Expand";
import ExercisePicker from "@/components/ExercisePicker";
import Choice from "@/components/Choice";
import NumberStepper, { NumberBox } from "@/components/NumberStepper";
import Increase from "@/components/Increase";
import RestTimer, { useRest } from "@/components/RestTimer";
import { ACTION_BAR, BUTTON, CARD, FIELD, LINK, ON, PRIMARY } from "@/components/styles";
import { useWorkoutSaving } from "@/components/useWorkoutSaving";
import WorkoutSummary from "@/components/WorkoutSummary";
import { MAX_REPS, MAX_SETS, MAX_WEIGHT_KG } from "@/lib/limits";
import { hasSignal } from "@/lib/offline";
import { repsText } from "@/lib/routine";
import { addBests, summarise, type Best } from "@/lib/summary";
import {
  describeSets,
  eachSet,
  fromKg,
  isReadyForMore,
  resize,
  stepFor,
  toEntries,
  toKg,
  toLines,
  withDraft,
  withMoreReps,
  type Entry,
  type OneSet,
  type WeightUnit,
  type Workout,
  type WorkoutSet,
  type WorkoutView,
} from "@/lib/workout";
import { dropDraft, GUEST, putDraft, readDrafts } from "@/lib/workout-drafts";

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
  bests = {},
  restSeconds = 0,
  onNoSignal,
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
  bests?: Record<string, Best>; //before today
  restSeconds?: number;
  onNoSignal?: () => void; //opened again without signal
}) {
  const router = useRouter();
  const [workouts, setWorkouts] = useState(views);
  const [tab, setTab] = useState(initialTab ?? FREE);
  const [openRow, setOpenRow] = useState<number | null>(null);
  const [swapping, setSwapping] = useState(false);
  const [setBySet, setSetBySet] = useState(false);
  const [choosingDay, setChoosingDay] = useState(false);
  const [writingNote, setWritingNote] = useState(false);
  const [routineError, setRoutineError] = useState("");
  const [savingRoutine, setSavingRoutine] = useState(false);
  const { status, save } = useWorkoutSaving(userId);
  const rest = useRest();
  const isGuest = userId === GUEST;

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
        if (!draft) return view;
        return isPast ? { ...view, ...draft } : withDraft(view, draft);
      })
    );
  }, [userId, isPast]);

  useEffect(() => {
    //a phone left open overnight needs the new day
    const refresh = async () => {
      if (document.visibilityState !== "visible") return;
      //refreshing without signal would reload the whole page
      if (await hasSignal()) router.refresh();
      else onNoSignal?.();
    };
    document.addEventListener("visibilitychange", refresh);
    return () => document.removeEventListener("visibilitychange", refresh);
  }, [router, onNoSignal]);

  const workout = workouts.find((w) => tabKey(w) === tab) ?? workouts[0];
  const entries = toEntries(workout.lines);
  const doneCount = entries.filter((entry) => entry.done).length;
  const infoFor = (name: string): ExerciseInfo =>
    exerciseInfo[name.toLowerCase()] ?? { isBodyweight: false, stepKg: 2.5 };
  const isBodyweight = (name: string) => infoFor(name).isBodyweight;

  function change(changes: Partial<Workout>) {
    //the clock starts with the first tap
    const startedAt = workout.startedAt ?? (isPast ? undefined : new Date().toISOString());
    const next = { ...workout, startedAt, ...changes };
    setWorkouts(workouts.map((w) => (w === workout ? next : w)));
    save(toSave(next));
  }

  const setEntries = (next: Entry[]) => change({ lines: toLines(next) });
  const setEntry = (index: number, changes: Partial<Entry>) =>
    setEntries(entries.map((e, i) => (i === index ? { ...e, ...changes } : e)));

  //same day first, then any day, then a blank start
  function entryFor(name: string): Entry {
    const key = name.toLowerCase();
    const sets = workout.previous[key] ?? latest[key] ?? [
      { weightKg: 0, sets: 2, reps: workout.goals[key]?.repMin ?? 8 },
    ];
    return { name, done: false, sets: eachSet(sets) };
  }

  function openEntry(index: number | null) {
    setOpenRow(index);
    setSwapping(false);
    setSetBySet(false);
  }

  const needsWeight = ({ name, done, sets }: Entry) =>
    !done && !isBodyweight(name) && sets.every((set) => set.weightKg === 0);

  function setDone(index: number, done: boolean) {
    setEntry(index, { done });
    if (!done) return rest.stop();
    navigator.vibrate?.(10);
    //nothing to rest for after the last one
    const isLast = entries.every((entry, i) => i === index || entry.done);
    if (!isPast && !workout.finished) rest.start(isLast ? 0 : restSeconds);
    openEntry(null);
    focusOn(`exercise-${index}`);
  }

  async function makeRoutine() {
    setSavingRoutine(true);
    setRoutineError("");
    const dayId = crypto.randomUUID();
    const names = entries.map((e) => e.name).filter((n, i, all) => all.findIndex((o) => same(o, n)) === i);
    const result = await saveRoutine({
      id: crypto.randomUUID(),
      name: "My routine",
      days: [
        {
          id: dayId,
          name: "Day 1",
          weekdays: [],
          note: "",
          exercises: names.slice(0, 30).map((name) => {
            const sets = entries.filter((e) => same(e.name, name)).flatMap((e) => e.sets);
            //what they can do now, with a little room to work up to
            const repMin = Math.min(98, ...sets.map((set) => set.reps));
            return { name, targetSets: Math.min(MAX_SETS, sets.length), repMin, repMax: repMin + 2 };
          }),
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

  const doneLines = workout.lines.filter((line) => line.done);
  const addNextTime = [...new Set(doneLines.map((l) => l.name))].filter((name) =>
    isReadyForMore(
      doneLines.filter((l) => same(l.name, name)),
      workout.goals[name.toLowerCase()]?.repMax,
      0,
      isBodyweight(name)
    )
  );
  //another workout finished earlier today counts too
  const bestsBefore = workouts
    .filter((w) => w.finished && (w.startedAt ?? "") < (workout.startedAt ?? ""))
    .reduce((all, w) => addBests(all, w.lines), bests);

  const showStatus = status.state === "error" || status.conflictId !== undefined;

  return (
    <div className="flex-1 flex flex-col gap-4">
      {workout.finished && !isPast && (
        <WorkoutSummary
          summary={summarise(workout, bestsBefore, isBodyweight)}
          done={doneCount}
          total={entries.length}
          addNextTime={addNextTime}
          isBodyweight={isBodyweight}
          unit={unit}
        />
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
            <Expand open={choosingDay}>
              <div className="py-2 flex flex-wrap gap-2" role="group" aria-label="Day">
                {workouts.map((w) => (
                  <button
                    key={tabKey(w)}
                    type="button"
                    aria-pressed={w === workout}
                    className={`${BUTTON} ${w === workout ? ON : ""}`}
                    onClick={() => {
                      setTab(tabKey(w));
                      openEntry(null);
                      setChoosingDay(false);
                      setWritingNote(false);
                    }}
                  >
                    {tabKey(w) === FREE ? "Something else" : w.dayName}
                  </button>
                ))}
              </div>
            </Expand>
          </div>
        )}

        {isRestDay && tab === initialTab && doneCount === 0 && (
          <p className="mt-2 text-sm text-muted">It&apos;s a rest day. This one is next.</p>
        )}
        {workout.planNote && <p className="mt-2 text-sm text-muted">{workout.planNote}</p>}

        <ol key={tab} className="mt-2 divide-y divide-line animate-appear">
          {entries.map((entry, index) => {
            const { name, done, sets } = entry;
            const info = infoFor(name);
            const { repMin = null, repMax = null } = workout.goals[name.toLowerCase()] ?? {};
            const step = stepFor(info.stepKg, unit);
            const ready = isReadyForMore(
              workout.previous[name.toLowerCase()],
              repMax,
              Math.max(...sets.map((set) => set.weightKg)),
              info.isBodyweight
            );
            const heavier = sets.map((set) => ({
              //more weight starts again from the bottom of the range
              reps: Math.min(set.reps, repMin ?? set.reps),
              weightKg: Math.min(toKg(fromKg(set.weightKg, unit) + step, unit), MAX_WEIGHT_KG),
            }));
            const moreReps = withMoreReps(
              sets,
              workout.previous[name.toLowerCase()],
              repMax,
              info.isBodyweight
            );
            const tip = ready
              ? {
                  sets: heavier,
                  text: describeSets(heavier, info.isBodyweight, unit).weight,
                  why:
                    `You hit ${repMax} reps on every set last time.` +
                    (repMin !== repMax ? ` Add weight and start again from ${repMin}.` : ""),
                }
              : moreReps && {
                  sets: moreReps,
                  text: describeSets(moreReps, info.isBodyweight, unit).reps,
                  why: `Add a rep until every set is ${repMax}.`,
                };
            const text = describeSets(sets, info.isBodyweight, unit);
            const isOpen = openRow === index;
            const differ = toLines([entry]).length > 1;
            const muted = done ? "text-muted" : "";
            const weightLabel = `${info.isBodyweight ? "Added weight" : "Weight"} (${unit})`;
            const setSets = (next: OneSet[]) => setEntry(index, { sets: next });
            const setAll = (changes: Partial<OneSet>) =>
              setSets(sets.map((set) => ({ ...set, ...changes })));
            const setOne = (at: number, changes: Partial<OneSet>) =>
              setSets(sets.map((set, i) => (i === at ? { ...set, ...changes } : set)));
            return (
              <li key={index}>
                <div className="flex items-stretch">
                  <button
                    type="button"
                    id={`exercise-${index}`}
                    aria-expanded={isOpen}
                    className="flex-1 min-w-0 min-h-14 py-2 flex items-center gap-2 text-left tabular-nums"
                    onClick={() => openEntry(isOpen ? null : index)}
                  >
                    <span className={`flex-1 min-w-0 break-words font-medium ${muted}`}>
                      {name}
                      {tip && !done && (
                        <span className="block text-sm font-normal text-brand-text">
                          {ready ? <Increase>to {tip.text}</Increase> : `Try ${tip.text}`}
                        </span>
                      )}
                      {/* once it's finished, the summary says so */}
                      {done && !workout.finished && addNextTime.some((n) => same(n, name)) && (
                        <span className="block text-sm font-normal">
                          <Increase>next time</Increase>
                        </span>
                      )}
                    </span>
                    {needsWeight(entry) ? (
                      <span className="shrink-0 text-sm text-brand-text">Set weight</span>
                    ) : (
                      <span className={`shrink-0 ${muted}`}>{text.weight}</span>
                    )}
                    <span className={`shrink-0 min-w-12 text-right ${muted}`}>{text.reps}</span>
                  </button>
                  <button
                    type="button"
                    aria-pressed={done}
                    aria-label={`${name} done`}
                    className="group w-13 -mr-2 shrink-0 flex items-center justify-center"
                    //an exercise with no weight yet opens first, so it isn't saved as 0
                    onClick={() =>
                      needsWeight(entry) && !isOpen ? openEntry(index) : setDone(index, !done)
                    }
                  >
                    <span className="size-7 rounded-full border-2 border-muted inline-flex items-center justify-center transition duration-200 group-active:scale-90 group-aria-pressed:border-brand group-aria-pressed:bg-brand">
                      {done && <Check size={16} strokeWidth={3} className="animate-pop" aria-hidden />}
                    </span>
                  </button>
                </div>

                <Expand open={isOpen}>
                  <div className="pb-4 space-y-3">
                    {tip && !done && (
                      <div className="flex items-center justify-between gap-3">
                        <p className="text-sm text-muted">{tip.why}</p>
                        <button
                          type="button"
                          className={`${BUTTON} shrink-0`}
                          onClick={() => setSets(tip.sets)}
                        >
                          Use {tip.text}
                        </button>
                      </div>
                    )}
                    {sets.length > 1 && (
                      <Choice
                        label="Weight and reps"
                        options={[
                          { value: "same", label: "Same for all sets" },
                          { value: "each", label: "Each set" },
                        ]}
                        value={differ || setBySet ? "each" : "same"}
                        onChange={(value) => {
                          setSetBySet(value === "each");
                          if (value === "same" && differ) setAll(sets[0]);
                        }}
                      />
                    )}
                    <NumberStepper
                      label="Sets"
                      value={sets.length}
                      min={1}
                      max={MAX_SETS}
                      onChange={(count) => setSets(resize(sets, count))}
                    />
                    {differ || setBySet ? (
                      <ol className="space-y-2">
                        {sets.map((set, i) => (
                          <li key={i} className="flex items-center gap-2 text-sm">
                            <span className="flex-1 whitespace-nowrap">Set {i + 1}</span>
                            <NumberBox
                              label={`Set ${i + 1} ${weightLabel.toLowerCase()}`}
                              value={fromKg(set.weightKg, unit)}
                              min={0}
                              max={fromKg(MAX_WEIGHT_KG, unit)}
                              decimals
                              onChange={(value) => setOne(i, { weightKg: toKg(value, unit) })}
                            />
                            <span className="text-muted" aria-hidden>
                              {unit}
                            </span>
                            <NumberBox
                              label={`Set ${i + 1} reps`}
                              value={set.reps}
                              min={1}
                              max={MAX_REPS}
                              onChange={(reps) => setOne(i, { reps })}
                            />
                            <span className="text-muted" aria-hidden>
                              reps
                            </span>
                          </li>
                        ))}
                      </ol>
                    ) : (
                      <>
                        <NumberStepper
                          label={weightLabel}
                          value={fromKg(sets[0].weightKg, unit)}
                          step={step}
                          min={0}
                          max={fromKg(MAX_WEIGHT_KG, unit)}
                          decimals
                          onChange={(value) => setAll({ weightKg: toKg(value, unit) })}
                        />
                        <NumberStepper
                          label="Reps in each set"
                          value={sets[0].reps}
                          min={1}
                          max={MAX_REPS}
                          onChange={(reps) => setAll({ reps })}
                        />
                      </>
                    )}
                    {repMax !== null && (
                      <p className="text-sm text-muted">Aim for {repsText(repMin, repMax)} reps a set.</p>
                    )}
                    {!done && (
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
                          setEntries(splice(entries, index, 1));
                          openEntry(null);
                        }}
                      >
                        {isPast ? "Remove" : "Skip"}
                      </button>
                    </div>
                    {swapping && (
                      <ExercisePicker
                        startOpen
                        id="swap-exercise"
                        label={`Swap ${name} for`}
                        names={exerciseNames}
                        taken={entries.map((e) => e.name)}
                        onPick={(picked) => {
                          setEntries(splice(entries, index, 1, entryFor(picked)));
                          setSwapping(false);
                        }}
                        onClose={() => {
                          setSwapping(false);
                          focusOn("swap-button");
                        }}
                      />
                    )}
                  </div>
                </Expand>
              </li>
            );
          })}
        </ol>

        <div className="mt-3 space-y-3">
          <ExercisePicker
            key={entries.length === 0 ? "first" : "more"}
            startOpen={entries.length === 0}
            id="add-exercise"
            label="Add exercise"
            names={exerciseNames}
            taken={entries.map((e) => e.name)}
            onPick={(name) => {
              setEntries([...entries, entryFor(name)]);
              openEntry(entries.length);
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
            entries.length > 0 && (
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

      {workout.finished && !isPast && !isGuest && <InstallApp suggestion />}

      {isGuest && doneCount > 0 && (
        <section className={`${CARD} space-y-3`}>
          <p>Sign up free to keep this workout. Next time, your numbers are filled in for you.</p>
          <Link href="/sign-in" className={`${workout.finished ? PRIMARY : BUTTON} w-full`}>
            Sign up to keep it
          </Link>
        </section>
      )}

      {!hasRoutine && !isPast && !isGuest && doneCount > 0 && (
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

      {!hasRoutine && !isPast && !isGuest && doneCount === 0 && (
        <Link href="/routine" className={`${LINK} self-start min-h-11 inline-flex items-center`}>
          Set up a routine instead
        </Link>
      )}

      {entries.length > 0 && (isPast ? status.state !== "idle" : !workout.finished || showStatus) && (
        <div className={`${ACTION_BAR} ${isGuest ? "bottom-0!" : ""} mt-auto min-h-18 flex-wrap`}>
          {!workout.finished && <RestTimer rest={rest} />}
          {!isPast && (
            <span className="absolute inset-x-0 -top-px h-0.5" aria-hidden>
              <span
                className="block h-full bg-brand transition-[width] duration-400 ease-smooth"
                style={{ width: `${(doneCount / entries.length) * 100}%` }}
              />
            </span>
          )}
          <p role="status" className={`flex-1 min-w-0 text-sm ${showStatus ? "text-danger" : "text-muted"}`}>
            {status.message ??
              [
                !isPast && `${doneCount} of ${entries.length} done`,
                status.state === "saving" && "Saving...",
                status.state === "saved" && (isGuest ? "On this device" : "Saved"),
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
                  change({ finished: true, finishedAt: new Date().toISOString() });
                  rest.stop();
                  openEntry(null);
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
  const { id, splitDayId, dayName, localDate, note, finished, startedAt, finishedAt, plan, lines } =
    workout;
  return { id, splitDayId, dayName, localDate, note, finished, startedAt, finishedAt, plan, lines };
}
