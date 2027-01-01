//the most anyone can enter, for logging, past workouts and routines
export const MAX_REPS = 100;
export const MAX_SETS = 20;
export const MAX_WEIGHT_KG = 1000;

export const LIMITS = {
  repsLow: "Reps start at 1",
  repsHigh: `Reps can be up to ${MAX_REPS}`,
  setsLow: "Sets start at 1",
  setsHigh: `Sets can be up to ${MAX_SETS}`,
  weightLow: "Weight can't be below 0",
  weightHigh: `Weight can be up to ${MAX_WEIGHT_KG}kg (2204.5lb)`,
};

//for a number box, which puts the number back inside the range by itself
export function rangeMessage(label: string, value: number, min: number, max: number): string | null {
  if (value > max) return `${label} can be up to ${max}`;
  if (value < min) return `${label} can't be below ${min}`;
  return null;
}
