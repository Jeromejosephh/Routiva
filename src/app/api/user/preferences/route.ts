import { NextResponse, NextRequest } from "next/server";
import { prisma } from "@/lib/db";
import { requireUserApi } from "@/lib/auth-helpers";
import { logger } from "@/lib/logger";
import { isValidTimeZone } from "@/lib/local-date";
import { z } from "zod";

const updatePreferencesSchema = z.object({
  theme: z.enum(['light', 'dark', 'system']).optional(),
  primaryColor: z.enum(['blue', 'green', 'purple', 'red', 'orange', 'yellow', 'pink', 'teal', 'indigo', 'cyan', 'emerald', 'lime', 'amber', 'rose', 'violet', 'sky']).optional(),
  timezone: z.string().refine(isValidTimeZone, "Unknown timezone").optional(),
  weightUnit: z.enum(['kg', 'lb']).optional(),
  restSeconds: z.number().int().min(0).max(600).optional(),
});

export async function PATCH(req: NextRequest) {
  try {
    const { user, res } = await requireUserApi();
    if (res) return res;
    const body = await req.json();
    
    const parsed = updatePreferencesSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.format() }, { status: 400 });
    }

    const updated = await prisma.user.update({
      where: { id: user.id },
      data: {
        ...(parsed.data.theme && { theme: parsed.data.theme }),
        ...(parsed.data.primaryColor && { primaryColor: parsed.data.primaryColor }),
        ...(parsed.data.timezone && { timezone: parsed.data.timezone }),
        ...(parsed.data.weightUnit && { weightUnit: parsed.data.weightUnit }),
        ...(parsed.data.restSeconds !== undefined && { restSeconds: parsed.data.restSeconds }),
      },
    });

    return NextResponse.json(updated);
  } catch (error) {
    logger.error("Failed to update user preferences", { error: error instanceof Error ? error : new Error(String(error)) });
    return NextResponse.json({ error: "Failed to update preferences" }, { status: 500 });
  }
}