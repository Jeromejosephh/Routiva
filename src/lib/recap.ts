import { addDays } from "@/lib/history";
import { beats, type Best } from "@/lib/summary";
import { fromKg, type PastWorkout, type WeightUnit } from "@/lib/workout";

const WEEKS = 4;
const list = new Intl.ListFormat("en", { type: "conjunction" });

type Day = { id: string; name: string; weekdays: number[]; since: string }; //since: last changed

//the last 4 weeks in a sentence or two, or null when there's nothing worth saying
export function recap(
  workouts: PastWorkout[],
  days: Day[],
  today: string,
  unit: WeightUnit
): string | null {
  const from = addDays(today, 1 - WEEKS * 7);
  const gains = findGains(workouts, from, unit);
  const missed = findMostMissed(workouts, days, today);
  return (
    [
      gains.length > 0 && `In the last ${WEEKS} weeks, ${list.format(gains)}.`,
      missed && `You missed ${missed.name} ${missed.times === 2 ? "twice" : `${missed.times} times`}${gains.length > 0 ? "" : ` in the last ${WEEKS} weeks`}.`,
    ]
      .filter(Boolean)
      .join(" ") || null
  );
}

//the two biggest, compared with the weeks before
function findGains(workouts: PastWorkout[], from: string, unit: WeightUnit): string[] {
  const before = new Map<string, Best>();
  const now = new Map<string, Best & { name: string }>();
  for (const { localDate, lines } of workouts) {
    const bests: Map<string, Best> = localDate < from ? before : now;
    for (const { name, weightKg, reps, done } of lines) {
      const old = bests.get(name.toLowerCase());
      const next = { name, weightKg, reps };
      if (done && (!old || beats(next, old))) bests.set(name.toLowerCase(), next);
    }
  }
  return [...now]
    .flatMap(([key, { name, weightKg, reps }]) => {
      const old = before.get(key);
      if (!old) return [];
      if (old.weightKg > 0 && weightKg > old.weightKg) {
        const more = Math.round((fromKg(weightKg, unit) - fromKg(old.weightKg, unit)) * 100) / 100;
        return [{ size: weightKg / old.weightKg, text: `${name} went up ${more}${unit}` }];
      }
      if (weightKg === old.weightKg && reps > old.reps) {
        const more = reps - old.reps;
        return [{ size: reps / old.reps / 10, text: `${name} went up ${more} ${more === 1 ? "rep" : "reps"}` }];
      }
      return [];
    })
    .sort((a, b) => b.size - a.size)
    .slice(0, 2)
    .map((gain) => gain.text);
}

//only days with weekdays set can be missed. Doing one late still counts, and once isn't worth a mention
function findMostMissed(workouts: PastWorkout[], days: Day[], today: string) {
  const missed = days.map(({ id, name, weekdays, since }) => {
    //only whole weeks since the routine last changed: before that the plan could have been different
    const weeks = Array.from({ length: WEEKS }, (_, i) => addDays(today, -7 * (i + 1))).filter(
      (start) => start > since
    ).length;
    const done = workouts.filter(
      (w) =>
        w.splitDayId === id &&
        w.localDate >= addDays(today, -7 * weeks) &&
        w.lines.some((line) => line.done)
    ).length;
    return { name, times: weekdays.length * weeks - done };
  });
  const [most] = missed.sort((a, b) => b.times - a.times);
  return most && most.times >= 2 ? most : null;
}
