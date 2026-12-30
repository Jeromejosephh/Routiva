"use client";

import { useEffect, useState, type ComponentProps } from "react";
import { useRouter } from "next/navigation";
import WorkoutScreen from "@/components/WorkoutScreen";
import { toLocalDate } from "@/lib/local-date";
import { hasSignal, isSavedCopy } from "@/lib/offline";
import { bestsBefore, buildToday, withDrafts } from "@/lib/today";
import type { PastWorkout, PlannedDay } from "@/lib/workout";
import { readDrafts } from "@/lib/workout-drafts";

type Today = ReturnType<typeof buildToday>;

export default function TodayWorkout({
  timezone,
  days,
  workouts,
  fromServer,
  bests,
  ...screen
}: {
  timezone: string;
  days: PlannedDay[];
  workouts: PastWorkout[];
  fromServer: Today;
} & Pick<
  ComponentProps<typeof WorkoutScreen>,
  "userId" | "unit" | "exerciseNames" | "exerciseInfo" | "restSeconds"
> &
  Required<Pick<ComponentProps<typeof WorkoutScreen>, "bests">>) {
  const router = useRouter();
  //worked out on this device, until the server sends something newer
  const [local, setLocal] = useState<{ insteadOf: Today; shown: Today; bests: typeof bests }>();
  const isLocal = local?.insteadOf === fromServer;
  const shown = isLocal ? local.shown : fromServer;

  function buildHere() {
    const now = new Date();
    const all = withDrafts(workouts, readDrafts(screen.userId), now);
    const next = buildToday(days, all, toLocalDate(now, timezone), now);
    setLocal({
      insteadOf: fromServer,
      shown: next,
      bests: bestsBefore(bests, all, next.views.map((view) => view.id)),
    });
  }

  useEffect(() => {
    if (!isSavedCopy()) return;
    //the copy can be days old
    buildHere();
    void hasSignal().then((ok) => ok && router.refresh());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function newDayWithoutSignal() {
    if (toLocalDate(new Date(), timezone) !== shown.today) buildHere();
  }

  return (
    <div data-today className="flex-1 flex flex-col">
      <WorkoutScreen
        //starts again when the day or the routine changes
        key={`${isLocal} ${shown.today} ${JSON.stringify(days)}`}
        {...screen}
        hasRoutine={days.length > 0}
        isRestDay={shown.isRestDay}
        initialTab={shown.dayId}
        views={shown.views}
        latest={shown.latest}
        bests={isLocal ? local.bests : bests}
        onNoSignal={newDayWithoutSignal}
      />
    </div>
  );
}
