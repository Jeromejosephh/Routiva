import { createHmac, timingSafeEqual } from "node:crypto";

//the link in a report email. Only the server can make one, so holding it is permission enough
function sign(username: string): string {
  const secret = process.env.AUTH_SECRET ?? process.env.NEXTAUTH_SECRET;
  if (!secret) throw new Error("AUTH_SECRET is not set");
  return createHmac("sha256", secret).update(`remove-name:${username}`).digest("base64url");
}

export const removeNamePath = (username: string) => `/remove-name?name=${username}&key=${sign(username)}`;

export function canRemoveName(username: unknown, key: unknown): username is string {
  if (typeof username !== "string" || typeof key !== "string") return false;
  const [given, expected] = [Buffer.from(key), Buffer.from(sign(username))];
  return given.length === expected.length && timingSafeEqual(given, expected);
}
