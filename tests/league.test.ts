import { describe, expect, it } from "vitest";
import { afterSignIn, place, usernameSchema } from "@/lib/league";

describe("usernames", () => {
  it.each(["jerome", "Big_Lifter99", "  sam  "])("allows %j", (name) => {
    expect(usernameSchema.safeParse(name).success).toBe(true);
  });
  it("ignores capitals, so nobody can copy a name", () => {
    expect(usernameSchema.parse("Jerome")).toBe("jerome");
  });
  it.each(["ab", "a".repeat(21), "two words", "jérôme", "admin", "Rout1va", "sh1t_head", "f_u_c_k"])(
    "refuses %j",
    (name) => {
      expect(usernameSchema.safeParse(name).success).toBe(false);
    }
  );
});

describe("after signing in", () => {
  it("goes back to an invite", () => {
    expect(afterSignIn("/league?join=abcDEF123_-x")).toBe("/league?join=abcDEF123_-x");
  });
  it.each([null, undefined, "/settings", "//evil.com", "https://evil.com/league?join=abcDEF123_-x", "/league?join=short", "/league?join=abcDEF123_-x&x=//evil.com"])(
    "sends %j to Today",
    (next) => {
      expect(afterSignIn(next)).toBe("/dashboard");
    }
  );
});

it("names places", () => {
  expect([1, 2, 3, 4, 11, 12, 13, 21, 22].map(place)).toEqual(
    ["1st", "2nd", "3rd", "4th", "11th", "12th", "13th", "21st", "22nd"]
  );
});
