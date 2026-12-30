import Link from "next/link";
import { CARD } from "@/components/styles";
import { dateWithYear } from "@/lib/history";
import { describeSets, toEntries, type PastWorkout, type WeightUnit } from "@/lib/workout";

//a past workout, which opens to edit it
export default function WorkoutCard({
  workout,
  info,
  unit,
  today,
}: {
  workout: PastWorkout;
  info: Record<string, { isBodyweight: boolean }>;
  unit: WeightUnit;
  today: string;
}) {
  return (
    <Link href={`/history/${workout.id}`} className={`${CARD} block`}>
      <div className="flex items-baseline justify-between gap-3">
        <h3 className="text-lg font-semibold min-w-0 break-words">{workout.dayName}</h3>
        <p className="shrink-0 text-sm text-muted">{dateWithYear(workout.localDate, today)}</p>
      </div>
      <ul className="mt-2 space-y-1.5 text-muted tabular-nums">
        {toEntries(workout.lines.filter((line) => line.done)).map(({ name, sets }, i) => {
          const { weight, reps } = describeSets(sets, info[name.toLowerCase()].isBodyweight, unit);
          return (
            <li key={i} className="flex gap-3">
              <span className="flex-1 min-w-0 break-words">{name}</span>
              <span>{weight}</span>
              <span className="min-w-12 text-right">{reps}</span>
            </li>
          );
        })}
      </ul>
      {workout.note && (
        <p className="mt-3 text-sm whitespace-pre-line break-words">{workout.note}</p>
      )}
    </Link>
  );
}
