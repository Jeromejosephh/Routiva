// src/lib/auth-helpers.ts
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { redirect } from "next/navigation";
import { NextResponse } from "next/server";
import { rateLimit } from "@/lib/rate-limit";
import { logger } from "@/lib/logger";

//for Server Components / Pages
export async function requireUser(redirectTo: string = "/dashboard") {
  const session = await getServerSession(authOptions);
  const id = session?.user?.id;
  if (!id) redirect(`/sign-in?next=${encodeURIComponent(redirectTo)}`);

  const user = await prisma.user.findUnique({ where: { id } });
  if (!user) redirect(`/sign-in?next=${encodeURIComponent(redirectTo)}`);
  return user;
}

//for API route handlers: returns a 401 or 429 response instead of redirecting
export async function requireUserApi() {
  const session = await getServerSession(authOptions);
  const id = session?.user?.id;
  if (!id) return { user: null, res: unauthorized() };

  const limited = await checkRateLimit(id);
  if (limited) return { user: null, res: limited };

  const user = await prisma.user.findUnique({ where: { id } });
  if (!user) return { user: null, res: unauthorized() };

  return { user, res: null };
}

function unauthorized() {
  return NextResponse.json({ error: "UNAUTHORIZED" }, { status: 401 });
}

async function checkRateLimit(userId: string) {
  try {
    const { success, reset } = await rateLimit(`user:${userId}`);
    if (success) return null;

    const retryAfter = Math.max(1, Math.ceil((reset - Date.now()) / 1000));
    return NextResponse.json(
      { error: "Too many requests" },
      { status: 429, headers: { "Retry-After": String(retryAfter) } }
    );
  } catch (error) {
    //a rate limiter outage shouldn't take the app down with it
    logger.error("Rate limit check failed", {
      error: error instanceof Error ? error : new Error(String(error)),
    });
    return null;
  }
}
