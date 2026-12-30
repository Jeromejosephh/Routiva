import { describe, expect, it } from "vitest";
import { liveDatabaseUrl } from "../scripts/migrate-live.mjs";

const DATABASE_URL = "postgresql://user:pw@ep-one-two-pooler.region.neon.tech/db?sslmode=require";

describe("liveDatabaseUrl", () => {
  it("uses the direct address on a live build", () => {
    expect(liveDatabaseUrl({ VERCEL_ENV: "production", DATABASE_URL })).toBe(
      "postgresql://user:pw@ep-one-two.region.neon.tech/db?sslmode=require"
    );
  });

  it("skips previews, which share the live database", () => {
    expect(liveDatabaseUrl({ VERCEL_ENV: "preview", DATABASE_URL })).toBeNull();
    expect(liveDatabaseUrl({ DATABASE_URL })).toBeNull();
  });

  it("stops a live build that has no database address", () => {
    expect(() => liveDatabaseUrl({ VERCEL_ENV: "production" })).toThrow("DATABASE_URL");
  });
});
