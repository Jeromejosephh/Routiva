import { z } from "zod";

export const PUBLIC_LEAGUE = "public";
export const MAX_LEAGUES = 10;
export const MAX_MEMBERS = 50; //in a friends' league

export const POINTS = { perDay: 10, maxDays: 5, perBest: 5, maxBests: 5 };

const RESERVED = ["admin", "administrator", "moderator", "official", "support", "routiva"];
//strangers see usernames in the public league. Only words that don't turn up inside normal ones
const BLOCKED = ["fuck", "shit", "cunt", "nigg", "fagg", "hitler", "nazi", "porn", "bitch", "whore"];
const LOOKALIKES: Record<string, string> = { "0": "o", "1": "i", "3": "e", "4": "a", "5": "s", "7": "t", _: "" };

export function isAllowedName(name: string): boolean {
  const plain = name.toLowerCase().replace(/[013457_]/g, (c) => LOOKALIKES[c]);
  return !RESERVED.includes(plain) && !BLOCKED.some((word) => plain.includes(word));
}

export const usernameSchema = z
  .string()
  .trim()
  .toLowerCase()
  .min(3, "Use at least 3 characters")
  .max(20, "Use up to 20 characters")
  .regex(/^[a-z0-9_]+$/, "Use only letters, numbers and _")
  .refine(isAllowedName, "Pick a different username");

export const leagueNameSchema = z
  .string()
  .trim()
  .min(1, "Give your league a name")
  .max(30, "Use up to 30 characters");

export const codeSchema = z.string().regex(/^[\w-]{12}$/);

export const invitePath = (code: string) => `/league?join=${code}`;

//where to go after signing in: an invite survives it, anything else goes to Today
export function afterSignIn(next: unknown): string {
  const code = typeof next === "string" ? next.match(/^\/league\?join=(.*)$/)?.[1] : undefined;
  return codeSchema.safeParse(code).success ? invitePath(code!) : "/dashboard";
}

//1 -> "1st"
export function place(rank: number): string {
  const suffix = { one: "st", two: "nd", few: "rd", other: "th" } as Record<string, string>;
  return rank + suffix[new Intl.PluralRules("en", { type: "ordinal" }).select(rank)];
}
