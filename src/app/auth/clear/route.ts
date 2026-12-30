import { NextRequest, NextResponse } from "next/server";

const NAMES = [
  "next-auth.callback-url",
  "next-auth.state",
  "next-auth.csrf-token",
  "authjs.callback-url",
  "authjs.state",
  "authjs.csrf-token",
];

//only follow redirects that stay on this site
function sameSiteUrl(target: string | null, base: URL): URL {
  const fallback = new URL("/sign-in", base);
  if (!target?.startsWith("/")) return fallback;
  try {
    const resolved = new URL(target, base);
    return resolved.origin === base.origin ? resolved : fallback;
  } catch {
    return fallback;
  }
}

export async function GET(req: NextRequest) {
  const url = new URL(req.url);
  const res = NextResponse.redirect(
    sameSiteUrl(url.searchParams.get("redirect"), url)
  );

  for (const name of NAMES) {
    res.cookies.set({ name, value: "", maxAge: 0, path: "/" });
    res.cookies.set({ name: `__Secure-${name}`, value: "", maxAge: 0, path: "/" });
  }

  return res;
}
