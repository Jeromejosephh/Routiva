import { describe, expect, it } from "vitest";
import { isValidTimeZone, startOfWeek, toLocalDate } from "@/lib/local-date";

const NZ = "Pacific/Auckland";

describe("toLocalDate", () => {
  it.each([
    ["NZ morning, still yesterday in UTC", "2026-12-06T18:00:00Z", NZ, "2026-12-07"],
    ["one minute before NZ midnight (summer)", "2026-12-07T10:59:00Z", NZ, "2026-12-07"],
    ["NZ midnight (summer)", "2026-12-07T11:00:00Z", NZ, "2026-12-08"],
    ["one minute before NZ midnight (winter)", "2026-07-01T11:59:00Z", NZ, "2026-07-01"],
    ["NZ midnight (winter)", "2026-07-01T12:00:00Z", NZ, "2026-07-02"],
    // Daylight saving ends 5 April 2026 and starts 27 September 2026.
    ["start of the 25-hour day", "2026-04-04T11:00:00Z", NZ, "2026-04-05"],
    ["end of the 25-hour day", "2026-04-05T11:59:00Z", NZ, "2026-04-05"],
    ["start of the 23-hour day", "2026-09-26T12:00:00Z", NZ, "2026-09-27"],
    ["end of the 23-hour day", "2026-09-27T10:59:00Z", NZ, "2026-09-27"],
    ["evening in New York", "2026-12-08T01:00:00Z", "America/New_York", "2026-12-07"],
    ["new year in NZ", "2026-12-31T11:00:00Z", NZ, "2027-01-01"],
  ])("%s", (_name, instant, zone, expected) => {
    expect(toLocalDate(new Date(instant), zone)).toBe(expected);
  });

  it("throws on an unknown timezone instead of guessing", () => {
    expect(() => toLocalDate(new Date(), "Mars/Base")).toThrow(RangeError);
  });
});

describe("isValidTimeZone", () => {
  it("accepts real zones", () => {
    expect(isValidTimeZone(NZ)).toBe(true);
    expect(isValidTimeZone("UTC")).toBe(true);
  });

  it("rejects anything else", () => {
    expect(isValidTimeZone("Mars/Base")).toBe(false);
    expect(isValidTimeZone("")).toBe(false);
  });
});

describe("startOfWeek", () => {
  it.each([
    ["2026-12-07", "monday", "2026-12-07"],
    ["2026-12-13", "monday", "2026-12-07"],
    ["2026-12-13", "sunday", "2026-12-13"],
    ["2026-12-12", "sunday", "2026-12-06"],
    ["2027-01-01", "monday", "2026-12-28"],
    ["2026-04-05", "monday", "2026-03-30"],
  ] as const)("week of %s starting %s", (date, weekStart, expected) => {
    expect(startOfWeek(date, weekStart)).toBe(expected);
  });
});
