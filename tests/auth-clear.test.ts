import { describe, expect, it } from "vitest";
import { NextRequest } from "next/server";
import { GET } from "@/app/auth/clear/route";

async function redirectFor(target?: string) {
  const url = new URL("https://routiva.app/auth/clear");
  if (target !== undefined) url.searchParams.set("redirect", target);
  const res = await GET(new NextRequest(url));
  return res.headers.get("location");
}

describe("GET /auth/clear", () => {
  it("defaults to the sign-in page", async () => {
    expect(await redirectFor()).toBe("https://routiva.app/sign-in");
  });

  it("follows a path on this site", async () => {
    expect(await redirectFor("/dashboard?tab=1")).toBe(
      "https://routiva.app/dashboard?tab=1"
    );
  });

  it.each([
    "https://evil.example",
    "//evil.example",
    "/\\evil.example",
    "/\t/evil.example",
    "javascript:alert(1)",
    "http://",
  ])("sends %j to sign-in instead", async (target) => {
    expect(await redirectFor(target)).toBe("https://routiva.app/sign-in");
  });
});
