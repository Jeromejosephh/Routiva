import { Check, ChevronDown, ChevronRight } from "lucide-react";
import type { TourPage } from "@/lib/tours";

export type TourStep = { page: string; title: string; text: string; example: React.ReactNode };

function Lift({ name, weight, tryNext, done }: { name: string; weight: string; tryNext?: string; done?: boolean }) {
  return (
    <div className="flex min-h-14 items-center gap-3 tabular-nums">
      <span className={`flex-1 font-medium ${done ? "text-muted" : ""}`}>
        {name}
        {tryNext && <span className="block text-sm font-normal text-brand-text">Try {tryNext}</span>}
      </span>
      <span className={done ? "text-muted" : ""}>{weight}</span>
      <span className={done ? "text-muted" : ""}>3×8</span>
      <span
        className={`size-7 inline-flex items-center justify-center rounded-full border-2 ${done ? "border-brand bg-brand" : "border-muted"}`}
      >
        {done && <Check size={16} strokeWidth={3} />}
      </span>
    </div>
  );
}

function Pills({ names, on }: { names: string[]; on: number[] }) {
  return (
    <div className="flex justify-center gap-2">
      {names.map((name, i) => (
        <span
          key={i}
          className={`h-10 flex-1 inline-flex items-center justify-center rounded-xl text-sm font-medium ${on.includes(i) ? "bg-brand" : "bg-raised"}`}
        >
          {name}
        </span>
      ))}
    </div>
  );
}

export const TOURS: Record<TourPage, TourStep[]> = {
  today: [
    {
      page: "Today",
      title: "Tap an exercise to change it",
      text: "Set your weight, sets and reps. 3×8 means 3 sets of 8 reps. Next time they're filled in for you.",
      example: <Lift name="Squat" weight="80kg" />,
    },
    {
      page: "Today",
      title: "Tap the circle when it's done",
      text: "Your workout saves as you go. Tap Finish at the end.",
      example: (
        <div className="divide-y divide-line">
          <Lift name="Squat" weight="80kg" done />
          <Lift name="Leg Press" weight="140kg" />
        </div>
      ),
    },
    {
      page: "Today",
      title: "Know when to lift heavier",
      text: "Hit your rep goal on every set and we'll suggest your next weight.",
      example: <Lift name="Squat" weight="80kg" tryNext="82.5kg" />,
    },
  ],
  routine: [
    {
      page: "Routine",
      title: "A routine is a set of gym days",
      text: "Tap a day to see its exercises, or add a new one.",
      example: <Pills names={["Upper", "Lower", "Full body"]} on={[0]} />,
    },
    {
      page: "Routine",
      title: "Make it yours",
      text: "Tap an exercise to change its sets, swap it or remove it.",
      example: (
        <div className="flex min-h-14 items-center gap-3">
          <span className="flex-1 font-medium">Bench Press</span>
          <span className="text-sm text-muted">3 sets</span>
          <ChevronDown size={18} className="text-muted" />
        </div>
      ),
    },
    {
      page: "Routine",
      title: "Choose when you train",
      text: "Pick weekdays under Day options. Skip it and your days just go in order.",
      example: <Pills names={["M", "T", "W", "T", "F", "S", "S"]} on={[0, 3]} />,
    },
  ],
  history: [
    {
      page: "History",
      title: "Every workout is kept here",
      text: "Tap one to fix a number or delete it.",
      example: (
        <div className="space-y-2 py-1 tabular-nums">
          <div className="flex items-baseline justify-between">
            <span className="text-lg font-semibold">Lower</span>
            <span className="text-sm text-muted">Monday</span>
          </div>
          <div className="flex gap-3 text-muted">
            <span className="flex-1">Squat</span>
            <span>80kg</span>
            <span>3×8</span>
          </div>
          <div className="flex gap-3 text-muted">
            <span className="flex-1">Leg Press</span>
            <span>140kg</span>
            <span>3×10</span>
          </div>
        </div>
      ),
    },
  ],
  progress: [
    {
      page: "Progress",
      title: "See how often you train",
      text: "Each bar is a week. Tap one to see its total.",
      example: (
        <div className="flex h-24 items-end gap-3 border-b border-line px-2">
          {[40, 70, 70, 100, 70, 100].map((height, i) => (
            <span
              key={i}
              className={`flex-1 rounded-t bg-[#3987e5] ${i === 5 ? "" : "opacity-50"}`}
              style={{ height: `${height}%` }}
            />
          ))}
        </div>
      ),
    },
    {
      page: "Progress",
      title: "Watch a lift go up",
      text: "Tap an exercise to see its chart and every time you've done it.",
      example: (
        <div className="flex min-h-14 items-center gap-2 tabular-nums">
          <span className="flex-1">Squat</span>
          <span className="font-medium">80kg</span>
          <ChevronRight size={18} className="text-muted" />
        </div>
      ),
    },
  ],
  settings: [
    {
      page: "Settings",
      title: "Use kg or lb",
      text: "Switch any time and your past workouts change too.",
      example: <Pills names={["kg", "lb"]} on={[0]} />,
    },
  ],
};
