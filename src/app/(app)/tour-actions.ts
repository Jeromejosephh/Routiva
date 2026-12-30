"use server";

import { requireUserApi } from "@/lib/auth-helpers";
import { prisma } from "@/lib/db";

//kept on the account, so it isn't shown again on another phone or laptop
export async function markTourSeen(): Promise<void> {
  const { user, res } = await requireUserApi();
  if (res) return;
  await prisma.user.updateMany({
    where: { id: user.id, NOT: { toursSeen: { has: "today" } } },
    data: { toursSeen: { push: "today" } },
  });
}
