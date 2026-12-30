import type { Metadata } from "next";
import AutoClear from "./AutoClear";
import SignInForm from "./SignInForm";
import { hasGoogle } from "@/lib/auth";

export const metadata: Metadata = {
  title: "Sign In",
  description: "Sign in to Routiva to plan your gym routine and log your workouts.",
  alternates: {
    canonical: "/",
  },
  robots: {
    index: false,
    follow: true,
  },
  openGraph: {
    title: "Sign In | Routiva",
    description: "Plan your gym routine and log your workouts.",
  },
};

export default function SignInPage() {
  return (
    <>
      <AutoClear />
      <SignInForm google={hasGoogle} />
    </>
  );
}
