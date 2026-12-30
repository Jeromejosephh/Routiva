"use client";

import { useEffect, useState } from "react";
import { BUTTON } from "@/components/styles";
import { clock } from "@/lib/rest";
import { playSound, prepareSound } from "@/lib/rest-sound";

//when the rest ends. Kept here so looking at another page doesn't lose it
let current: number | null = null;

export function useRest() {
  const [endsAt, setEndsAt] = useState(() => current);
  function set(next: number | null) {
    current = next;
    setEndsAt(next);
  }
  return {
    endsAt,
    start: (seconds: number) => {
      if (seconds > 0) prepareSound();
      set(seconds > 0 ? Date.now() + seconds * 1000 : null);
    },
    add: (seconds: number) => set(Math.max(Date.now(), endsAt ?? 0) + seconds * 1000),
    stop: () => set(null),
  };
}

export default function RestTimer({ rest }: { rest: ReturnType<typeof useRest> }) {
  const { endsAt } = rest;
  return endsAt === null ? null : <Countdown rest={rest} endsAt={endsAt} />;
}

function Countdown({ rest, endsAt }: { rest: ReturnType<typeof useRest>; endsAt: number }) {
  const [left, setLeft] = useState(() => secondsTo(endsAt));
  const { stop } = rest;
  const isOver = left <= 0;

  useEffect(() => {
    //counts to a time, not down by one, so a locked phone can't make it run slow
    const timer = setInterval(() => {
      const now = secondsTo(endsAt);
      setLeft(now);
      if (now > 0) return;
      clearInterval(timer);
      //not when coming back to the app long after
      if (now <= -5) return;
      navigator.vibrate?.([200, 100, 200]);
      void playSound();
    }, 250);
    return () => clearInterval(timer);
  }, [endsAt]);

  useEffect(() => {
    if (!isOver) return;
    const timer = setTimeout(stop, 10_000);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOver]);

  return (
    <div className="w-full flex items-center gap-2 animate-appear" role="group" aria-label="Rest timer">
      <p className="flex-1 min-w-0 text-lg font-semibold tabular-nums">
        <span role="status">{isOver ? "Rest over" : <span className="font-normal text-muted">Rest</span>}</span>
        {!isOver && <span role="timer"> {clock(left)}</span>}
      </p>
      <button type="button" className={BUTTON} onClick={() => rest.add(30)}>
        +30 sec
      </button>
      <button
        type="button"
        className={BUTTON}
        aria-label={isOver ? "Close rest timer" : "Skip rest"}
        onClick={stop}
      >
        {isOver ? "Close" : "Skip"}
      </button>
    </div>
  );
}

const secondsTo = (time: number) => Math.ceil((time - Date.now()) / 1000);
