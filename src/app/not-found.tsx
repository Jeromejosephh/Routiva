import Link from "next/link";

export default function NotFound() {
  return (
    <main className="min-h-screen flex flex-col items-center justify-center gap-4 p-4 text-center">
      <h1 className="text-xl font-semibold">This page doesn&apos;t exist</h1>
      <Link href="/dashboard" className="underline">
        Go to Today
      </Link>
    </main>
  );
}
