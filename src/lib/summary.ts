import type { Workout, WorkoutLine } from "@/lib/workout";

//an exercise's heaviest weight, and the most reps done with it
export type Best = { weightKg: number; reps: number };

export const beats = (a: Best, b: Best) =>
  a.weightKg > b.weightKg || (a.weightKg === b.weightKg && a.reps > b.reps);

export function addBests(bests: Record<string, Best>, lines: WorkoutLine[]): Record<string, Best> {
  const next = { ...bests };
  for (const { name, weightKg, reps, done } of lines) {
    const key = name.toLowerCase();
    if (done && (!next[key] || beats({ weightKg, reps }, next[key]))) next[key] = { weightKg, reps };
  }
  return next;
}

function duration(startedAt?: string, finishedAt?: string): string | null {
  const minutes = (Date.parse(finishedAt ?? "") - Date.parse(startedAt ?? "")) / 60_000;
  if (!(minutes >= 0)) return null;
  if (minutes < 1) return "< 1 min";
  const [h, min] = [Math.floor(minutes / 60), Math.floor(minutes % 60)];
  return [h && `${h} h`, min && `${min} min`].filter(Boolean).join(" ");
}

//bests are from every workout before this one
export function summarise(
  workout: Pick<Workout, "lines" | "startedAt" | "finishedAt">,
  bests: Record<string, Best>,
  isBodyweight: (name: string) => boolean
) {
  const done = workout.lines.filter((line) => line.done);
  const today = addBests({}, done);
  const names = [...new Map(done.map(({ name }) => [name.toLowerCase(), name])).values()];

  return {
    time: duration(workout.startedAt, workout.finishedAt),
    volumeKg: done.reduce((sum, l) => sum + l.weightKg * l.sets * l.reps, 0),
    records: names.flatMap((name) => {
      const [now, before] = [today[name.toLowerCase()], bests[name.toLowerCase()]];
      //a first try, or a weight that was never filled in, isn't something to beat
      if (!before || (before.weightKg === 0 && !isBodyweight(name))) return [];
      return beats(now, before) ? [{ name, ...now }] : [];
    }),
  };
}
