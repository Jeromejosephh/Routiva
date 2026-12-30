"use client";

import { useEffect, useState } from "react";
import PageSkeleton from "@/components/Skeleton";
import WorkoutScreen from "@/components/WorkoutScreen";
import { STARTER_EXERCISES } from "@/lib/exercises";
import { toLocalDate } from "@/lib/local-date";
import { DEFAULT_REST } from "@/lib/rest";
import { bestsBefore, buildToday, withDrafts } from "@/lib/today";
import { GUEST, readDrafts } from "@/lib/workout-drafts";

const names = STARTER_EXERCISES.map((e) => e.name);
const info = Object.fromEntries(
  STARTER_EXERCISES.map((e) => [e.name.toLowerCase(), { isBodyweight: e.isBodyweight ?? false, stepKg: 2.5 }])
);

function build() {
  const now = new Date();
  const { timeZone } = Intl.DateTimeFormat().resolvedOptions();
  const workouts = withDrafts([], readDrafts(GUEST), now);
  const today = buildToday([], workouts, toLocalDate(now, timeZone), now);
  return { ...today, bests: bestsBefore({}, workouts, today.views.map((view) => view.id)) };
}

//today's screen for someone without an account. Nothing leaves the device
export default function TryWorkout() {
  const [shown, setShown] = useState<ReturnType<typeof build>>();

  useEffect(() => {
    const refresh = () => {
      if (document.visibilityState !== "visible") return;
      const next = build();
      //only a new day replaces what's on the screen
      setShown((current) => (current?.today === next.today ? current : next));
    };
    refresh();
    document.addEventListener("visibilitychange", refresh);
    return () => document.removeEventListener("visibilitychange", refresh);
  }, []);

  if (!shown) return <PageSkeleton />;
  return (
    <WorkoutScreen
      key={shown.today}
      userId={GUEST}
      unit="kg"
      hasRoutine={false}
      isRestDay={false}
      initialTab={null}
      views={shown.views}
      exerciseNames={names}
      exerciseInfo={info}
      latest={shown.latest}
      bests={shown.bests}
      restSeconds={DEFAULT_REST}
    />
  );
}
