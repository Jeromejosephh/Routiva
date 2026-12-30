"use server";

import { requireUserApi } from "@/lib/auth-helpers";
import { prisma } from "@/lib/db";
import { isTourPage } from "@/lib/tours";

//kept on the account, so it isn't shown again on another phone or laptop
export async function markTourSeen(page: unknown): Promise<void> {
  if (!isTourPage(page)) return;
  const { user, res } = await requireUserApi();
  if (res) return;
  await prisma.user.updateMany({
    where: { id: user.id, NOT: { toursSeen: { has: page } } },
    data: { toursSeen: { push: page } },
  });
}
