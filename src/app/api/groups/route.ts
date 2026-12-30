import { NextResponse, NextRequest } from "next/server";
import { prisma } from "@/lib/db";
import { requireUserApi } from "@/lib/auth-helpers";
import { logger } from "@/lib/logger";
import { z } from "zod";

const createGroupSchema = z.object({
  name: z.string().trim().min(1, "Group name is required").max(50),
  color: z.string().min(1, "Color is required"),
  icon: z.string().nullable().optional(),
});

export async function GET() {
  try {
    const { user, res } = await requireUserApi();
    if (res) return res;
    
    const groups = await prisma.habitGroup.findMany({
      where: { userId: user.id },
      include: {
        _count: {
          select: { habits: true }
        }
      },
      orderBy: [{ order: "asc" }, { createdAt: "asc" }],
    });

    return NextResponse.json(groups);
  } catch (error) {
    logger.error("Failed to get groups", { error: error instanceof Error ? error : new Error(String(error)) });
    return NextResponse.json({ error: "Failed to get groups" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const { user, res } = await requireUserApi();
    if (res) return res;
    const body = await req.json();
    
    const parsed = createGroupSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.format() }, { status: 400 });
    }

    const existing = await prisma.habitGroup.findFirst({
      where: { userId: user.id, name: parsed.data.name }
    });

    if (existing) {
      return NextResponse.json({ error: "Group name already exists" }, { status: 400 });
    }

    const group = await prisma.habitGroup.create({
      data: {
        userId: user.id,
        name: parsed.data.name,
        color: parsed.data.color,
        icon: parsed.data.icon,
      },
    });

    return NextResponse.json(group);
  } catch (error) {
    logger.error("Failed to create group", { error: error instanceof Error ? error : new Error(String(error)) });
    return NextResponse.json({ error: "Failed to create group" }, { status: 500 });
  }
}