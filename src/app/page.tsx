import Image from "next/image";
import Link from "next/link";
import { BUTTON, CARD } from "@/components/styles";

const SHOTS = [
  {
    src: "/app-today.jpg",
    alt: "A leg day in Routiva: five exercises with weight, sets and reps, two of them ticked off",
    title: "Tick it off",
    text: "Today's workout opens with last time's weights and reps filled in. Same again? One tap.",
  },
  {
    src: "/app-progress.jpg",
    alt: "A chart of squat weight going up from 72.5kg to 80kg over eight weeks",
    title: "See it go up",
    text: "Every exercise keeps its full log and a chart. An arrow shows when you're ready for more weight.",
  },
  {
    src: "/app-routine.jpg",
    alt: "The routine page with three days and the exercises for the first one",
    title: "Make it yours",
    text: "Any split, any exercises, any days. Start from a template, build your own, or just log today.",
  },
];

const FACTS = [
  { title: "Free", text: "No ads, no paid plan, and your data is never sold." },
  { title: "On your Home Screen", text: "Add it to your phone and it opens like an app." },
  { title: "Your data", text: "Download your workouts as a spreadsheet any time." },
];

export default function Home() {
  return (
    <main className="mx-auto max-w-5xl px-4 py-10 sm:py-16 space-y-14">
      <header className="space-y-6 text-center">
        <div className="flex items-center justify-center gap-3">
          <Image
            src="/Routivalogo.png"
            alt=""
            width={48}
            height={48}
            className="rounded-xl"
            priority
          />
          <span className="text-2xl font-bold">Routiva</span>
        </div>
        <h1 className="mx-auto max-w-2xl text-3xl sm:text-5xl font-bold text-balance">
          Your gym log, as quick as your Notes app
        </h1>
        <p className="mx-auto max-w-xl text-lg text-gray-300! text-pretty">
          Routiva remembers what you lifted last time, so you can log a workout in a few taps and get
          back to it. Free, and it works with any routine.
        </p>
        <Link href="/sign-in" className={`${BUTTON} bg-blue-600 hover:bg-blue-700! px-8 font-semibold`}>
          Start for free
        </Link>
        <p className="text-sm text-gray-300!">Just your email. No password.</p>
      </header>

      <section aria-label="How it works" className="grid gap-10 sm:grid-cols-3 sm:gap-6">
        {SHOTS.map(({ src, alt, title, text }, i) => (
          <div key={src} className="space-y-4 text-center">
            <Image
              src={src}
              alt={alt}
              width={780}
              height={1560}
              sizes="(min-width: 640px) 300px, 280px"
              priority={i === 0}
              className="mx-auto h-auto w-full max-w-[280px] rounded-3xl border border-gray-700"
            />
            <h2 className="text-xl font-semibold">{title}</h2>
            <p className="mx-auto max-w-xs text-gray-300!">{text}</p>
          </div>
        ))}
      </section>

      <section aria-label="Good to know" className="grid gap-4 sm:grid-cols-3">
        {FACTS.map(({ title, text }) => (
          <div key={title} className={CARD}>
            <h2 className="font-semibold">{title}</h2>
            <p className="mt-1 text-sm text-gray-300!">{text}</p>
          </div>
        ))}
      </section>
    </main>
  );
}
