import { Check } from "lucide-react";
import Increase from "@/components/Increase";
import { CARD } from "@/components/styles";
import type { summarise } from "@/lib/summary";
import { formatWeight, fromKg, type WeightUnit } from "@/lib/workout";

//shown at the top of Today once a workout is finished
export default function WorkoutSummary({
  summary,
  done,
  total,
  addNextTime,
  isBodyweight,
  unit,
}: {
  summary: ReturnType<typeof summarise>;
  done: number;
  total: number;
  addNextTime: string[];
  isBodyweight: (name: string) => boolean;
  unit: WeightUnit;
}) {
  const { time, volumeKg, records } = summary;
  const facts = [
    { label: "Time", value: time },
    {
      label: "Total lifted",
      value: volumeKg > 0 && `${Math.round(fromKg(volumeKg, unit)).toLocaleString("en-NZ")}${unit}`,
    },
    { label: "Exercises", value: done === total ? String(done) : `${done} of ${total}` },
  ].filter((fact) => fact.value);

  return (
    <section className={`${CARD} animate-rise py-8! text-center`}>
      <span className="mb-4 size-14 inline-flex items-center justify-center rounded-full bg-brand">
        <Check size={28} strokeWidth={3} className="animate-pop" aria-hidden />
      </span>
      <h2 id="finished" tabIndex={-1} className="text-xl font-semibold outline-none">
        Workout finished
      </h2>

      <dl className="mt-6 grid auto-cols-fr grid-flow-col gap-2">
        {facts.map(({ label, value }) => (
          <div key={label} className="flex flex-col-reverse">
            <dt className="text-sm text-muted">{label}</dt>
            <dd className="text-lg font-semibold tabular-nums">{value}</dd>
          </div>
        ))}
      </dl>

      {records.length > 0 && (
        <div className="mt-6 text-left">
          <h3 className="font-semibold">
            {records.length === 1 ? "New personal record" : `${records.length} new personal records`}
          </h3>
          <ul className="mt-1 divide-y divide-line">
            {records.map(({ name, weightKg, reps }) => (
              <li key={name} className="flex gap-3 py-2 tabular-nums">
                <span className="flex-1 min-w-0 break-words">{name}</span>
                <span className="shrink-0 text-brand-text">
                  {weightKg > 0 && `${formatWeight(weightKg, isBodyweight(name), unit)} × `}
                  {reps} {reps === 1 ? "rep" : "reps"}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {addNextTime.length > 0 && (
        <div className="mt-6 text-left">
          <h3 className="font-semibold">
            <Increase>next time</Increase>
          </h3>
          <p className="mt-1 text-muted">{addNextTime.join(", ")}</p>
        </div>
      )}
    </section>
  );
}
