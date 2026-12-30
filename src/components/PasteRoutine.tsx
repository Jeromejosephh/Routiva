"use client";

import { useState } from "react";
import RoutineEditor from "@/components/RoutineEditor";
import { CARD, FIELD, LINK, PRIMARY } from "@/components/styles";
import { MAX_NOTES, readNotes, type NotesResult } from "@/lib/read-notes";
import { mergeDays, newRoutine, type Routine } from "@/lib/routine";
import type { WeightUnit } from "@/lib/workout";

const newId = () => crypto.randomUUID();

const EXAMPLE = `Push
Bench Press 60kg 3x8
Shoulder Press 20kg 3x10

Pull
Lat Pulldown 50kg 3x8-12`;

export default function PasteRoutine({
  saved,
  exerciseNames,
  unit,
}: {
  saved: Routine | null;
  exerciseNames: string[];
  unit: WeightUnit;
}) {
  const [notes, setNotes] = useState("");
  const [error, setError] = useState("");
  const [result, setResult] = useState<(NotesResult & { routine: Routine }) | null>(null);

  function read() {
    const found = readNotes(notes, { known: exerciseNames, unit, newId });
    if (found.days.length === 0) {
      return setError("We couldn't find any exercises. Put each one on its own line, like the example.");
    }
    const routine = saved ? mergeDays(saved, found.days) : newRoutine(newId(), found.days);
    if (routine.days.length > 14) {
      return setError("That's more than 14 days with the ones you have. Remove some, then try again.");
    }
    setError("");
    setResult({ ...found, routine });
    window.scrollTo(0, 0);
  }

  if (result) {
    return (
      <RoutineEditor
        start={result.routine}
        isNew={!saved}
        exerciseNames={exerciseNames}
        fromNotes={{
          unit,
          summary: <Summary result={result} hasRoutine={saved !== null} onBack={() => setResult(null)} />,
        }}
      />
    );
  }

  return (
    <form
      className="space-y-4"
      onSubmit={(event) => {
        event.preventDefault();
        read();
      }}
    >
      <div>
        <h2 className="text-xl font-semibold">
          <label htmlFor="notes">Paste your routine</label>
        </h2>
        <p className="mt-1 text-muted">
          Copy it from Notes or anywhere else. It&apos;s read on this device, and you can check it before saving.
        </p>
      </div>
      <textarea
        id="notes"
        className={`${FIELD} h-72 py-3`}
        placeholder={EXAMPLE}
        value={notes}
        maxLength={MAX_NOTES}
        autoCapitalize="off"
        autoCorrect="off"
        spellCheck={false}
        onChange={(event) => setNotes(event.target.value)}
      />
      <p role="alert" className="text-sm text-danger empty:hidden">
        {error}
      </p>
      <button type="submit" className={`${PRIMARY} w-full`} disabled={!notes.trim()}>
        Read my notes
      </button>
    </form>
  );
}

function Summary({
  result: { days, renamed, check, skipped },
  hasRoutine,
  onBack,
}: {
  result: NotesResult;
  hasRoutine: boolean;
  onBack: () => void;
}) {
  const exercises = days.reduce((total, day) => total + day.exercises.length, 0);
  const count = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;

  return (
    <section className={`${CARD} space-y-3 text-sm`}>
      <div>
        <h2 className="text-base font-medium">
          We found {count(days.length, "day")} and {count(exercises, "exercise")}
        </h2>
        <p className="mt-1 text-muted">
          Check each day, then save.
          {hasRoutine && " Days with the same name as yours were replaced, and the rest were added."}
        </p>
      </div>
      <List title="Please check" items={check} open />
      <List title="Lines we skipped" items={skipped} />
      <List title="Names we changed" items={renamed.map(({ from, to }) => `${from} is now ${to}`)} />
      <button type="button" className={`${LINK} min-h-11`} onClick={onBack}>
        Change my notes
      </button>
    </section>
  );
}

function List({ title, items, open = false }: { title: string; items: string[]; open?: boolean }) {
  if (items.length === 0) return null;
  return (
    <details open={open}>
      <summary className="min-h-8 font-medium">
        {title} ({items.length})
      </summary>
      <ul className="mt-1 space-y-1 text-muted break-words">
        {items.map((item) => (
          <li key={item}>{item}</li>
        ))}
      </ul>
    </details>
  );
}
