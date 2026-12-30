import Image from "next/image";
import Link from "next/link";
import Logo from "@/components/Logo";
import SiteCredit from "@/components/SiteCredit";
import { LINK, PRIMARY } from "@/components/styles";

const STEPS = [
  {
    title: "Pick a routine",
    text: "Choose a ready-made one or build your own.",
    image: "/screens/routine-3.jpg",
    alt: "A routine with its days and exercises",
  },
  {
    title: "Tap what you did",
    text: "Your last weights, sets and reps are already there.",
    image: "/screens/log-3.jpg",
    alt: "Changing the weight, sets and reps of an exercise",
  },
  {
    title: "Lift more",
    text: "See your progress and when it's time to add weight.",
    image: "/screens/progress-3.jpg",
    alt: "A chart of squat weights going up over eight weeks",
  },
];

function Phone({
  src,
  alt,
  className,
  priority,
}: {
  src: string;
  alt: string;
  className: string;
  priority?: boolean;
}) {
  return (
    <Image
      src={src}
      alt={alt}
      width={780}
      height={1560}
      sizes="300px"
      priority={priority}
      className={`h-auto rounded-[2.25rem] border-[6px] border-ink ring-1 ring-line ${className}`}
    />
  );
}

function GetStarted() {
  return (
    <Link href="/sign-in" className={`${PRIMARY} h-14! w-full px-8! text-lg sm:w-auto`}>
      Get started, it&apos;s free
    </Link>
  );
}

export default function Home() {
  return (
    <>
      <header className="w-full max-w-6xl mx-auto h-16 px-5 flex items-center justify-between md:h-20">
        <Logo />
        <Link href="/sign-in" className={`${LINK} min-h-11 inline-flex items-center font-medium`}>
          Sign in
        </Link>
      </header>

      <main className="flex-1 w-full max-w-6xl mx-auto px-5">
        <section className="grid gap-12 pt-8 md:grid-cols-2 md:items-center md:pt-6">
          <div className="space-y-6">
            <h1 className="text-[3.25rem] font-bold leading-none tracking-tight text-balance lg:text-7xl">
              Transform Your Gym Routine
            </h1>
            <p className="max-w-md text-lg text-muted text-pretty lg:text-xl">
              The simple gym tracker. Log your workout in a few taps and watch your lifts go up.
            </p>
            <div className="flex flex-col items-center gap-2 sm:flex-row sm:gap-6">
              <GetStarted />
              <Link href="/try" className={`${LINK} min-h-11 inline-flex items-center font-medium`}>
                Try it without signing up
              </Link>
            </div>
          </div>

          <div className="animate-lift relative h-[28rem] overflow-hidden rounded-[2rem] bg-brand md:h-[36rem]">
            <Phone
              src="/screens/today-3.jpg"
              alt="Today's workout, with two exercises ticked off"
              priority
              className="absolute left-1/2 top-10 w-[270px] -translate-x-1/2 md:top-14 md:w-[320px]"
            />
          </div>
        </section>

        <section aria-labelledby="how" className="pt-20 md:pt-32">
          <h2 id="how" className="text-3xl font-bold tracking-tight md:text-5xl">
            Set up in a few minutes
          </h2>
          <ol className="mt-8 grid gap-4 md:mt-12 md:grid-cols-3">
            {STEPS.map(({ title, text, image, alt }) => (
              <li key={title} className="reveal h-[27rem] overflow-hidden rounded-[2rem] bg-card p-6 lg:p-8">
                <h3 className="text-xl font-semibold">{title}</h3>
                <p className="mt-1 text-muted text-pretty">{text}</p>
                <Phone src={image} alt={alt} className="mx-auto mt-8 w-[240px]" />
              </li>
            ))}
          </ol>
        </section>

        <section className="py-20 text-center md:py-32">
          <h2 className="text-3xl font-bold tracking-tight text-balance md:text-5xl">
            Opens like an app
          </h2>
          <p className="mx-auto mt-3 max-w-md text-lg text-muted text-pretty">
            Add Routiva to your Home Screen, no app store needed. We&apos;ll show you how once
            you&apos;re in.
          </p>
          <div className="mt-8">
            <GetStarted />
          </div>
        </section>
      </main>
      <div className="pb-6">
        <SiteCredit />
      </div>
    </>
  );
}
