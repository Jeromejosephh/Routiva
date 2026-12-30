import { createHash, createHmac, randomBytes, randomInt } from "node:crypto";
import { prisma } from "@/lib/db";

const DAY_MS = 24 * 60 * 60 * 1000;
const CODE_LIFETIME_MS = 10 * 60 * 1000;
const TRIES_PER_CODE = 5;
//counted across codes, so asking for new ones doesn't buy more guesses.
//Running out only blocks codes: the emailed link still works
const TRIES_PER_DAY = 20;

function secret(): string {
  const value = process.env.AUTH_SECRET ?? process.env.NEXTAUTH_SECRET;
  if (!value) throw new Error("AUTH_SECRET is not set");
  return value;
}

//keyed, because a plain hash of 6 digits can be reversed in seconds
const hashCode = (email: string, code: string) =>
  createHmac("sha256", secret()).update(`${email}:${code}`).digest("hex");

export async function issueCode(email: string): Promise<string> {
  const code = randomInt(1_000_000).toString().padStart(6, "0");
  const now = Date.now();
  const fresh = {
    codeHash: hashCode(email, code),
    expires: new Date(now + CODE_LIFETIME_MS),
    triesLeft: TRIES_PER_CODE,
  };
  await prisma.signInCode.deleteMany({
    where: { dayStart: { lt: new Date(now - DAY_MS) } },
  });
  await prisma.signInCode.upsert({
    where: { email },
    create: { email, ...fresh },
    update: fresh,
  });
  return code;
}

export async function redeemCode(email: string, code: string): Promise<boolean> {
  //use up a try before checking, so guesses sent at the same moment all count
  const { count } = await prisma.signInCode.updateMany({
    where: {
      email,
      expires: { gt: new Date() },
      triesLeft: { gt: 0 },
      dayTries: { lt: TRIES_PER_DAY },
    },
    data: { triesLeft: { decrement: 1 }, dayTries: { increment: 1 } },
  });
  if (count === 0) return false;

  const used = await prisma.signInCode.deleteMany({
    where: { email, codeHash: hashCode(email, code) },
  });
  return used.count === 1;
}

//a one-minute link for NextAuth's own email sign-in, replacing the emailed one
export async function createSignInLink(email: string, callbackUrl = "/dashboard"): Promise<string> {
  const token = randomBytes(24).toString("hex");
  await prisma.$transaction([
    prisma.verificationToken.deleteMany({ where: { identifier: email } }),
    prisma.verificationToken.create({
      data: {
        identifier: email,
        //the same hash NextAuth looks tokens up by
        token: createHash("sha256").update(`${token}${secret()}`).digest("hex"),
        expires: new Date(Date.now() + 60 * 1000),
      },
    }),
  ]);
  const params = new URLSearchParams({ callbackUrl, token, email });
  return `/api/auth/callback/email?${params}`;
}
