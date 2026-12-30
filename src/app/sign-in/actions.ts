"use server";

import { z } from "zod";
import { afterSignIn } from "@/lib/league";
import { logger } from "@/lib/logger";
import { createSignInLink, redeemCode } from "@/lib/sign-in-code";

const inputSchema = z.object({
  email: z.string().trim().toLowerCase().max(320).includes("@"),
  code: z
    .string()
    .max(20)
    .transform((s) => s.replace(/\D/g, ""))
    .pipe(z.string().length(6)),
});

//never says whether the email exists
const WRONG = "That code didn't work. Check it, or ask for a new email.";

export async function signInWithCode(
  email: unknown,
  code: unknown,
  next?: unknown
): Promise<{ url?: string; error?: string }> {
  const parsed = inputSchema.safeParse({ email, code });
  if (!parsed.success) return { error: WRONG };

  try {
    if (!(await redeemCode(parsed.data.email, parsed.data.code))) return { error: WRONG };
    return { url: await createSignInLink(parsed.data.email, afterSignIn(next)) };
  } catch (error) {
    logger.error("Failed to sign in with a code", {
      error: error instanceof Error ? error : new Error(String(error)),
    });
    return { error: "Something went wrong. Try again." };
  }
}
