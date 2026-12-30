import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

const { getServerSession, limit, findUser } = vi.hoisted(() => ({
  getServerSession: vi.fn(),
  limit: vi.fn(),
  findUser: vi.fn(),
}));

// Only the outside services are faked: the session, the database and Redis.
vi.mock("next-auth", () => ({ getServerSession }));
vi.mock("@/lib/db", () => ({ prisma: { user: { findUnique: findUser } } }));
vi.mock("@upstash/redis", () => ({ Redis: class {} }));
vi.mock("@upstash/ratelimit", () => ({
  Ratelimit: class {
    static slidingWindow() {}
    limit = limit;
  },
}));

vi.stubEnv("UPSTASH_REDIS_REST_URL", "https://redis.test");
vi.stubEnv("UPSTASH_REDIS_REST_TOKEN", "test");

const { requireUserApi } = await import("@/lib/auth-helpers");
const habits = await import("@/app/api/habits/route");
const habit = await import("@/app/api/habits/[id]/route");
const logs = await import("@/app/api/habits/[id]/logs/route");
const groups = await import("@/app/api/groups/route");
const group = await import("@/app/api/groups/[id]/route");
const exportData = await import("@/app/api/user/export/route");
const deleteUser = await import("@/app/api/user/delete/route");
const preferences = await import("@/app/api/user/preferences/route");

const req = (method: string) =>
  new NextRequest("https://routiva.app/api/habits/h1/logs", { method });
const ctx = { params: Promise.resolve({ id: "x1" }) };

const routes: [string, () => Promise<Response>][] = [
  ["GET habits", () => habits.GET(req("GET"))],
  ["POST habits", () => habits.POST(req("POST"))],
  ["PATCH habit", () => habit.PATCH(req("PATCH"), ctx)],
  ["DELETE habit", () => habit.DELETE(req("DELETE"), ctx)],
  ["POST logs", () => logs.POST(req("POST"))],
  ["DELETE logs", () => logs.DELETE(req("DELETE"))],
  ["GET groups", () => groups.GET()],
  ["POST groups", () => groups.POST(req("POST"))],
  ["PUT group", () => group.PUT(req("PUT"), ctx)],
  ["PATCH group", () => group.PATCH(req("PATCH"), ctx)],
  ["DELETE group", () => group.DELETE(req("DELETE"), ctx)],
  ["GET export", () => exportData.GET()],
  ["DELETE user", () => deleteUser.DELETE()],
  ["PATCH preferences", () => preferences.PATCH(req("PATCH"))],
];

beforeEach(() => {
  getServerSession.mockReset().mockResolvedValue({ user: { id: "u1" } });
  findUser.mockReset().mockResolvedValue({ id: "u1" });
  limit.mockReset().mockResolvedValue({ success: true, reset: Date.now() });
});

describe.each(routes)("%s", (_name, call) => {
  it("returns 401 when signed out", async () => {
    getServerSession.mockResolvedValue(null);
    expect((await call()).status).toBe(401);
  });

  it("returns 429 when over the limit", async () => {
    limit.mockResolvedValue({ success: false, reset: Date.now() + 30_000 });
    const res = await call();
    expect(res.status).toBe(429);
    expect(Number(res.headers.get("retry-after"))).toBeGreaterThan(0);
  });
});

describe("requireUserApi", () => {
  it("lets a signed-in user under the limit through", async () => {
    const { user, res } = await requireUserApi();
    expect(user?.id).toBe("u1");
    expect(res).toBeNull();
  });

  it("counts requests per user", async () => {
    await requireUserApi();
    expect(limit).toHaveBeenCalledWith("user:u1");
  });

  it("still works when the rate limit service is down", async () => {
    limit.mockRejectedValue(new Error("redis down"));
    const { user } = await requireUserApi();
    expect(user?.id).toBe("u1");
  });
});
