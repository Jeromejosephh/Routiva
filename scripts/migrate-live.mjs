//updates the live database before a live build, so new code never runs without its tables
import { spawnSync } from "node:child_process";
import { pathToFileURL } from "node:url";

//previews use the live database too, so they must never change it
export function liveDatabaseUrl(env) {
  if (env.VERCEL_ENV !== "production") return null;
  if (!env.DATABASE_URL) throw new Error("DATABASE_URL is missing");
  //migrations need Neon's direct address, not the pooled one
  return env.DATABASE_URL.replace("-pooler.", ".");
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const url = liveDatabaseUrl(process.env);
  if (!url) {
    console.log("Not a live build, so the database is left alone.");
  } else {
    const { status } = spawnSync("pnpm", ["exec", "prisma", "migrate", "deploy"], {
      stdio: "inherit",
      env: { ...process.env, DATABASE_URL: url },
    });
    process.exit(status ?? 1);
  }
}
