"use client";

import { useState } from "react";
import { BUTTON } from "@/components/styles";
import { useThemeClasses } from "@/components/ThemeProvider";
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
  const theme = useThemeClasses();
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
      <div className="flex flex-wrap gap-2" role="group" aria-label="What to show">
        {metrics.map((option) => (
          <button
            key={option}
            type="button"
            aria-pressed={option === metric}
            className={`${BUTTON} ${option === metric ? theme.accent : ""}`}
            onClick={() => setMetric(option)}
          >
            {LABELS[option]}
          </button>
        ))}
      </div>

      <p>
        <span className="text-2xl font-semibold tabular-nums">{readout}</span>{" "}
        <span className="text-sm text-gray-300!">{formatLocalDate(point.localDate)}</span>
      </p>

      <div className="flex gap-2 text-xs tabular-nums">
        <div className="relative h-40 w-10 shrink-0" aria-hidden>
          {ticks.map((tick) => (
            <span
              key={tick}
              className="absolute right-0 -translate-y-1/2 text-gray-300!"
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
                className="absolute inset-x-0 border-t border-gray-700"
                style={{ top: `${y(tick)}%` }}
              />
            ))}
            <span
              className="absolute inset-y-0 border-l border-gray-400"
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
                  className={`absolute -translate-x-1/2 -translate-y-1/2 rounded-full ring-2 ring-gray-800 ${i === index ? "size-3" : "size-2"}`}
                  style={{ left: `${x(i)}%`, top: `${y(p.value)}%`, backgroundColor: MARK }}
                />
              ) : null
            )}
          </div>
          <div className="mt-2 flex justify-between text-gray-300!" aria-hidden>
            <span>{shortDate(points[0].localDate)}</span>
            {points.length > 1 && <span>{shortDate(points[points.length - 1].localDate)}</span>}
          </div>
        </div>
      </div>
    </div>
  );
}

export function WeekBars({
  title,
  weeks,
  suffix,
}: {
  title: string;
  weeks: { weekStart: string; value: number }[];
  suffix: string;
}) {
  const [picked, setPicked] = useState(weeks.length - 1);
  const highest = Math.max(1, ...weeks.map((week) => week.value));
  const week = weeks[picked];
  const weekName = (i: number) =>
    i === weeks.length - 1 ? "This week" : `Week of ${shortDate(weeks[i].weekStart)}`;
  const text = (value: number) => `${value.toLocaleString("en-NZ")}${suffix}`;

  return (
    <div className="space-y-3">
      <h2 className="font-semibold">{title}</h2>
      <p>
        <span className="text-2xl font-semibold tabular-nums">{text(week.value)}</span>{" "}
        <span className="text-sm text-gray-300!">{weekName(picked)}</span>
      </p>
      <div className="flex h-28 border-b border-gray-500" role="group" aria-label={title}>
        {weeks.map(({ weekStart, value }, i) => (
          <button
            key={weekStart}
            type="button"
            aria-pressed={i === picked}
            aria-label={`${weekName(i)}: ${text(value)}`}
            className="flex-1 flex items-end justify-center"
            onClick={() => setPicked(i)}
            onPointerEnter={() => setPicked(i)}
          >
            <span
              className={`w-3/5 max-w-6 rounded-t ${i === picked ? "" : "opacity-60"}`}
              style={{ height: `${(value / highest) * 100}%`, backgroundColor: MARK }}
            />
          </button>
        ))}
      </div>
      <div className="flex justify-between text-xs text-gray-300!" aria-hidden>
        <span>{shortDate(weeks[0].weekStart)}</span>
        <span>This week</span>
      </div>
    </div>
  );
}
