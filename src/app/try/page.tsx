import type { Metadata } from "next";
import Link from "next/link";
import Logo from "@/components/Logo";
import { LINK } from "@/components/styles";
import Toaster from "@/components/Toaster";
import TryWorkout from "@/components/TryWorkout";

export const metadata: Metadata = {
  title: "Try it",
  description: "Log a gym workout without signing up.",
  alternates: { canonical: "/try" },
};

export default function TryPage() {
  return (
    <>
      <header className="w-full max-w-xl mx-auto h-16 px-4 flex items-center justify-between">
        <Link href="/">
          <Logo />
        </Link>
        <Link href="/sign-in" className={`${LINK} min-h-11 inline-flex items-center font-medium`}>
          Sign in
        </Link>
      </header>
      <main className="flex-1 w-full max-w-xl mx-auto px-4 pt-2 pb-6 flex flex-col">
        <h1 className="sr-only">Log a workout</h1>
        <TryWorkout />
      </main>
      <Toaster />
    </>
  );
}
