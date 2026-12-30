import { beforeEach, describe, expect, it, vi } from "vitest";

const { updateMany, requireUserApi } = vi.hoisted(() => ({
  updateMany: vi.fn(),
  requireUserApi: vi.fn(),
}));
vi.mock("@/lib/db", () => ({ prisma: { user: { updateMany } } }));
vi.mock("@/lib/auth-helpers", () => ({ requireUserApi }));

import { markTourSeen } from "@/app/(app)/tour-actions";
import { shouldShowTour } from "@/lib/tours";

describe("shouldShowTour", () => {
  it("shows a page's tutorial until that user has seen it", () => {
    expect(shouldShowTour("today", [], new Set())).toBe(true);
    expect(shouldShowTour("today", ["routine"], new Set())).toBe(true);
    expect(shouldShowTour("today", ["today"], new Set())).toBe(false);
  });

  it("stays closed when going back to a page loaded before it was closed", () => {
    expect(shouldShowTour("today", [], new Set(["today"]))).toBe(false);
  });
});

describe("markTourSeen", () => {
  beforeEach(() => {
    updateMany.mockReset();
    requireUserApi.mockResolvedValue({ user: { id: "me" }, res: null });
  });

  it("saves it once, on the signed-in user only", async () => {
    await markTourSeen("history");
    expect(updateMany).toHaveBeenCalledWith({
      where: { id: "me", NOT: { toursSeen: { has: "history" } } },
      data: { toursSeen: { push: "history" } },
    });
  });

  it("ignores names that aren't a tutorial", async () => {
    await markTourSeen("anything");
    expect(updateMany).not.toHaveBeenCalled();
  });

  it("saves nothing when signed out", async () => {
    requireUserApi.mockResolvedValue({ user: null, res: { status: 401 } });
    await markTourSeen("history");
    expect(updateMany).not.toHaveBeenCalled();
  });
});
