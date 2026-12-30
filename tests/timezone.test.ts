import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { formatLocalDate, timezoneToSave } from "@/lib/local-date";

const { getServerSession, findUser, updateUser } = vi.hoisted(() => ({
  getServerSession: vi.fn(),
  findUser: vi.fn(),
  updateUser: vi.fn(),
}));
vi.mock("next-auth", () => ({ getServerSession }));
vi.mock("@/lib/db", () => ({
  prisma: { user: { findUnique: findUser, update: updateUser } },
}));

const { PATCH } = await import("@/app/api/user/preferences/route");
const patch = (body: unknown) =>
  PATCH(
    new NextRequest("https://routiva.app/api/user/preferences", {
      method: "PATCH",
      body: JSON.stringify(body),
    })
  );

const NZ = "Pacific/Auckland";

describe("timezoneToSave", () => {
  it("replaces the default UTC with the browser's timezone", () => {
    expect(timezoneToSave("UTC", NZ, false)).toBe(NZ);
  });

  it("never replaces a timezone the user already has", () => {
    expect(timezoneToSave("Europe/London", NZ, false)).toBeNull();
  });

  it("only detects once, so choosing UTC later sticks", () => {
    expect(timezoneToSave("UTC", NZ, true)).toBeNull();
  });

  it("does nothing when the browser is in UTC or gives nothing usable", () => {
    expect(timezoneToSave("UTC", "UTC", false)).toBeNull();
    expect(timezoneToSave("UTC", "Mars/Base", false)).toBeNull();
    expect(timezoneToSave("UTC", undefined, false)).toBeNull();
  });
});

describe("formatLocalDate", () => {
  it("shows the same calendar day it was given", () => {
    expect(formatLocalDate("2026-12-07")).toBe("Monday, 7 December");
  });
});

describe("PATCH preferences timezone", () => {
  beforeEach(() => {
    getServerSession.mockResolvedValue({ user: { id: "u1" } });
    findUser.mockResolvedValue({ id: "u1" });
    updateUser.mockReset().mockResolvedValue({ id: "u1" });
  });

  it("saves a real timezone for the signed-in user", async () => {
    expect((await patch({ timezone: NZ })).status).toBe(200);
    expect(updateUser).toHaveBeenCalledWith({
      where: { id: "u1" },
      data: { timezone: NZ },
    });
  });

  it("rejects a made-up timezone", async () => {
    expect((await patch({ timezone: "Mars/Base" })).status).toBe(400);
    expect(updateUser).not.toHaveBeenCalled();
  });
});
