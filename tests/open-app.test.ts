import { NextRequest } from "next/server";
import { encode } from "next-auth/jwt";
import { beforeAll, describe, expect, it, vi } from "vitest";
import { middleware } from "@/middleware";

const secret = "test-secret";
const visit = (path: string, cookie?: string) =>
  middleware(
    new NextRequest(`http://localhost${path}`, {
      headers: cookie ? { cookie: `next-auth.session-token=${cookie}` } : {},
    })
  );

describe("opening the site", () => {
  beforeAll(() => {
    vi.stubEnv("AUTH_SECRET", "");
    vi.stubEnv("NEXTAUTH_SECRET", secret);
  });

  it("takes signed-in people straight to their workout", async () => {
    const res = await visit("/", await encode({ token: { sub: "u1" }, secret }));
    expect(res.headers.get("location")).toBe("http://localhost/dashboard");
  });

  it("shows the landing page to everyone else", async () => {
    const expired = await encode({ token: { sub: "u1" }, secret, maxAge: -60 });
    for (const cookie of [undefined, "made-up", expired]) {
      expect((await visit("/", cookie)).headers.get("location")).toBeNull();
    }
  });
});
