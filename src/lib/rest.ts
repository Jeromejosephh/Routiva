export const DEFAULT_REST = 120;
export const REST_CHOICES = [0, 30, 60, 90, 120, 150, 180, 240, 300];

//125 -> "2:05"
export function clock(seconds: number): string {
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
}

export function restLabel(seconds: number): string {
  if (seconds === 0) return "Off";
  const [min, sec] = [Math.floor(seconds / 60), seconds % 60];
  return [min && `${min} min`, sec && `${sec} sec`].filter(Boolean).join(" ");
}
