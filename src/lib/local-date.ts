//calendar dates are "YYYY-MM-DD" strings in the user's own timezone, never UTC

export function toLocalDate(instant: Date, timeZone: string): string {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    calendar: "gregory",
    numberingSystem: "latn",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(instant);
  const get = (type: string) => parts.find((p) => p.type === type)!.value;
  return `${get("year")}-${get("month")}-${get("day")}`;
}

export function isValidTimeZone(timeZone: string): boolean {
  try {
    new Intl.DateTimeFormat("en-US", { timeZone });
    return true;
  } catch {
    return false;
  }
}

export function startOfWeek(
  localDate: string,
  weekStart: "monday" | "sunday"
): string {
  //UTC here is only for calendar arithmetic, so daylight saving can't shift it
  const date = new Date(`${localDate}T00:00:00Z`);
  const offset = weekStart === "monday" ? 6 : 0;
  date.setUTCDate(date.getUTCDate() - ((date.getUTCDay() + offset) % 7));
  return date.toISOString().slice(0, 10);
}

export function formatLocalDate(localDate: string): string {
  const date = new Date(`${localDate}T00:00:00Z`);
  const part = (options: Intl.DateTimeFormatOptions) =>
    new Intl.DateTimeFormat("en-NZ", { ...options, timeZone: "UTC" }).format(date);
  return `${part({ weekday: "long" })}, ${date.getUTCDate()} ${part({ month: "long" })}`;
}

//new accounts start on "UTC", so swap that for the browser's timezone once
export function timezoneToSave(
  saved: string,
  detected: string | undefined,
  alreadyChecked: boolean
): string | null {
  if (alreadyChecked || saved !== "UTC") return null;
  if (!detected || detected === saved || !isValidTimeZone(detected)) return null;
  return detected;
}

export function timeZoneOptions(saved: string): string[] {
  const zones = new Set(["UTC", ...Intl.supportedValuesOf("timeZone")]);
  if (isValidTimeZone(saved)) zones.add(saved);
  return [...zones];
}
