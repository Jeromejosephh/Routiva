"use client";

import { useState } from "react";
import { TrendingUp } from "lucide-react";
import Choice from "@/components/Choice";
import { chartPoints, niceTicks, type ExerciseEntry, type Metric } from "@/lib/history";
import { formatLocalDate } from "@/lib/local-date";
import { fromKg, type WeightUnit } from "@/lib/workout";

const MARK = "#3987e5";
const LABELS: Record<Metric, string> = {
  weight: "Best weight",
  max: "Estimated 1-rep max",
  reps: "Best reps",
};
const round = (value: number) => Math.round(value * 10) / 10;
const shortDate = (localDate: string) => {
  const [, day, month] = /, (\d+) (\w{3})/.exec(formatLocalDate(localDate))!;
  return `${day} ${month}`;
};

export function ExerciseChart({
  entries,
  metrics,
  unit,
}: {
  entries: ExerciseEntry[];
  metrics: Metric[];
  unit: WeightUnit;
}) {
  const [metric, setMetric] = useState(metrics[0]);
  const [picked, setPicked] = useState<number | null>(null);

  const inUnit = (value: number) => (metric === "reps" ? value : round(fromKg(value, unit)));
  const points = chartPoints(entries, metric).map((p) => ({ ...p, value: inUnit(p.value) }));
  const values = points.map((p) => p.value);
  const ticks = niceTicks(Math.min(...values), Math.max(...values));
  const [low, high] = [ticks[0], ticks[ticks.length - 1]];
  const times = points.map((p) => Date.parse(p.localDate));
  const [start, end] = [times[0], times[times.length - 1]];
  const x = (i: number) => (end === start ? 50 : ((times[i] - start) / (end - start)) * 100);
  const y = (value: number) => 100 - ((value - low) / (high - low)) * 100;

  const index = Math.min(picked ?? points.length - 1, points.length - 1);
  const point = points[index];
  const suffix = metric === "reps" ? " reps" : unit;
  const readout = `${point.value}${suffix}`;

  function pickNearest(event: React.PointerEvent<HTMLDivElement>) {
    const box = event.currentTarget.getBoundingClientRect();
    const at = ((event.clientX - box.left) / box.width) * 100;
    const distances = points.map((_, i) => Math.abs(x(i) - at));
    setPicked(distances.indexOf(Math.min(...distances)));
  }

  return (
    <div className="space-y-4">
      {metrics.length > 1 ? (
        <Choice
          label="What to show"
          options={metrics.map((option) => ({ value: option, label: LABELS[option] }))}
          value={metric}
          onChange={(next) => {
            setMetric(next);
            setPicked(null);
          }}
        />
      ) : (
        <h2 className="text-lg font-semibold">{LABELS[metric]}</h2>
      )}

      <p>
        <span className="text-2xl font-semibold tabular-nums">{readout}</span>{" "}
        <span className="text-sm text-muted">{formatLocalDate(point.localDate)}</span>
      </p>

      <div className="flex gap-2 text-xs tabular-nums">
        <div className="relative h-40 w-10 shrink-0" aria-hidden>
          {ticks.map((tick) => (
            <span
              key={tick}
              className="absolute right-0 -translate-y-1/2 text-muted"
              style={{ top: `${y(tick)}%` }}
            >
              {tick.toLocaleString("en-NZ")}
            </span>
          ))}
        </div>
        <div className="flex-1 min-w-0 px-2">
          <div
            role="slider"
            tabIndex={0}
            aria-label={`${LABELS[metric]} by workout`}
            aria-valuemin={0}
            aria-valuemax={points.length - 1}
            aria-valuenow={index}
            aria-valuetext={`${readout}, ${formatLocalDate(point.localDate)}`}
            className="relative h-40 touch-pan-y cursor-crosshair"
            onPointerDown={pickNearest}
            onPointerMove={pickNearest}
            onKeyDown={(e) => {
              const by = { ArrowLeft: -1, ArrowDown: -1, ArrowRight: 1, ArrowUp: 1 }[e.key];
              if (!by) return;
              e.preventDefault();
              setPicked(Math.min(points.length - 1, Math.max(0, index + by)));
            }}
          >
            {ticks.map((tick) => (
              <span
                key={tick}
                className="absolute inset-x-0 border-t border-line"
                style={{ top: `${y(tick)}%` }}
              />
            ))}
            <span
              className="absolute inset-y-0 border-l border-muted"
              style={{ left: `${x(index)}%` }}
            />
            <svg
              className="absolute inset-0 size-full overflow-visible"
              viewBox="0 0 100 100"
              preserveAspectRatio="none"
              aria-hidden
            >
              <polyline
                points={points.map((p, i) => `${x(i)},${y(p.value)}`).join(" ")}
                fill="none"
                stroke={MARK}
                strokeWidth={2}
                strokeLinejoin="round"
                strokeLinecap="round"
                vectorEffect="non-scaling-stroke"
              />
            </svg>
            {points.map((p, i) =>
              //every dot when there are few, otherwise only the picked one
              points.length <= 20 || i === index ? (
                <span
                  key={p.localDate}
                  className={`absolute -translate-x-1/2 -translate-y-1/2 rounded-full ring-2 ring-card ${i === index ? "size-3" : "size-2"}`}
                  style={{ left: `${x(i)}%`, top: `${y(p.value)}%`, backgroundColor: MARK }}
                />
              ) : null
            )}
          </div>
          <div className="mt-2 flex justify-between text-muted" aria-hidden>
            <span>{shortDate(points[0].localDate)}</span>
            {points.length > 1 && <span>{shortDate(points[points.length - 1].localDate)}</span>}
          </div>
        </div>
      </div>
    </div>
  );
}

//in place of a chart that doesn't have enough to draw yet
export function ChartLater({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-3 py-8 text-center">
      <TrendingUp size={28} className="text-brand-text" aria-hidden />
      <p className="max-w-xs text-muted text-balance">{children}</p>
    </div>
  );
}

type Week = { weekStart: string; workouts: number; volume: number };

export function WeekBars({
  weeks,
  unit,
  hasVolume,
}: {
  weeks: Week[];
  unit: WeightUnit;
  hasVolume: boolean;
}) {
  const [shown, setShown] = useState<"workouts" | "volume">("workouts");
  const [picked, setPicked] = useState(weeks.length - 1);
  const highest = Math.max(1, ...weeks.map((week) => week[shown]));
  const weekName = (i: number) =>
    i === weeks.length - 1 ? "this week" : `week of ${shortDate(weeks[i].weekStart)}`;
  const text = (week: Week) =>
    shown === "volume"
      ? `${week.volume.toLocaleString("en-NZ")}${unit}`
      : `${week.workouts} ${week.workouts === 1 ? "workout" : "workouts"}`;

  return (
    <div className="space-y-4">
      {hasVolume && (
        <Choice
          label="What to show"
          options={[
            { value: "workouts", label: "Workouts" },
            { value: "volume", label: "Total lifted" },
          ]}
          value={shown}
          onChange={setShown}
        />
      )}
      <p>
        <span className="text-2xl font-semibold tabular-nums">{text(weeks[picked])}</span>{" "}
        <span className="text-sm text-muted">{weekName(picked)}</span>
      </p>
      <div className="flex h-28 border-b border-line" role="group" aria-label="Last 8 weeks">
        {weeks.map((week, i) => (
          <button
            key={week.weekStart}
            type="button"
            aria-pressed={i === picked}
            aria-label={`${text(week)}, ${weekName(i)}`}
            className="flex-1 flex items-end justify-center"
            onClick={() => setPicked(i)}
            onPointerEnter={() => setPicked(i)}
          >
            <span
              className={`w-3/5 max-w-6 rounded-t transition-[height] ${i === picked ? "" : "opacity-50"}`}
              style={{ height: `${(week[shown] / highest) * 100}%`, backgroundColor: MARK }}
            />
          </button>
        ))}
      </div>
      <div className="flex justify-between text-xs text-muted" aria-hidden>
        <span>{shortDate(weeks[0].weekStart)}</span>
        <span>This week</span>
      </div>
      {shown === "volume" && (
        <p className="text-sm text-muted">Weight × sets × reps, without your own bodyweight.</p>
      )}
    </div>
  );
}
