import { beforeEach, describe, expect, it, vi } from "vitest";

const { updateMany, requireUserApi } = vi.hoisted(() => ({
  updateMany: vi.fn(),
  requireUserApi: vi.fn(),
}));
vi.mock("@/lib/db", () => ({ prisma: { user: { updateMany } } }));
vi.mock("@/lib/auth-helpers", () => ({ requireUserApi }));

import { markTourSeen } from "@/app/(app)/tour-actions";

describe("markTourSeen", () => {
  beforeEach(() => {
    updateMany.mockReset();
    requireUserApi.mockResolvedValue({ user: { id: "me" }, res: null });
  });

  it("saves it once, on the signed-in user only", async () => {
    await markTourSeen();
    expect(updateMany).toHaveBeenCalledWith({
      where: { id: "me", NOT: { toursSeen: { has: "today" } } },
      data: { toursSeen: { push: "today" } },
    });
  });

  it("saves nothing when signed out", async () => {
    requireUserApi.mockResolvedValue({ user: null, res: { status: 401 } });
    await markTourSeen();
    expect(updateMany).not.toHaveBeenCalled();
  });
});
