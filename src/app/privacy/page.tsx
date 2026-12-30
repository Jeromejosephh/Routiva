import type { Metadata } from "next";
import Link from "next/link";
import Logo from "@/components/Logo";
import { LINK } from "@/components/styles";

export const metadata: Metadata = {
  title: "Privacy",
  description: "What Routiva stores, who can see it and how to delete it.",
  alternates: { canonical: "/privacy" },
};

const SECTIONS = [
  {
    title: "What we store",
    items: [
      "Your email address, so you can sign in.",
      "Your routine, workouts, notes and settings.",
      "Your username and leagues, if you join any, and any usernames you report.",
      "Any habits you tracked in the first version of Routiva.",
    ],
  },
  {
    title: "What we don't do",
    items: ["No ads.", "We never sell your data.", "No marketing emails, only sign-in codes."],
  },
  {
    title: "What other people can see",
    items: [
      "Nothing, unless you join a league.",
      "People in your leagues see your username, your weekly points and who won last week. Never your email, workouts or notes.",
      "Anyone with an account can join the public league. You can leave any league at any time.",
    ],
  },
  {
    title: "Who helps us run it",
    items: [
      "Vercel hosts the site and counts page visits without cookies.",
      "Neon stores the database.",
      "Resend sends the sign-in emails.",
      "Google confirms your email address, only if you choose to sign in with Google.",
    ],
  },
  {
    title: "On your device",
    items: [
      "Cookies that keep you signed in.",
      "Workouts you log without an account. They're only sent to us if you sign in on the same device.",
      "Any changes to a workout that haven't been saved online yet.",
      "A copy of today's page and your recent workouts, so it opens without signal. Signing out removes it.",
    ],
  },
  {
    title: "Your choices",
    items: [
      "Download everything from Settings at any time.",
      "Reset your account in Settings to clear your routine and workouts but keep the account.",
      "Delete your account in Settings, and your data is deleted with it.",
    ],
  },
];

export default function PrivacyPage() {
  return (
    <main className="flex-1 w-full max-w-xl mx-auto px-5 py-12">
      <Link href="/" className="inline-block">
        <Logo className="h-8" />
      </Link>
      <h1 className="mt-10 text-3xl font-bold tracking-tight">Privacy</h1>
      {SECTIONS.map(({ title, items }) => (
        <section key={title} className="mt-8">
          <h2 className="text-lg font-semibold">{title}</h2>
          <ul className="mt-2 list-disc space-y-1 pl-5 text-muted">
            {items.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        </section>
      ))}
      <p className="mt-10 text-muted">
        Questions?{" "}
        <a
          href="https://jeromejoseph.dev/#contact"
          target="_blank"
          rel="noopener noreferrer"
          className={`${LINK} underline`}
        >
          Get in touch
        </a>
        . Last updated 30 December 2026.
      </p>
    </main>
  );
}
