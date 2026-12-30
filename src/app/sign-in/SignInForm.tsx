"use client";

import { useState, useSyncExternalStore } from "react";
import CenteredPage from "@/components/CenteredPage";
import { FIELD, LINK, PRIMARY } from "@/components/styles";
import { signInWithCode } from "./actions";
import EmailForm from "./EmailForm";
import GoogleButton from "./GoogleButton";
import { nextPage } from "./nextPage";
import { getPendingEmail, setPendingEmail, subscribe } from "./pendingEmail";

export default function SignInForm({ google }: { google: boolean }) {
  const email = useSyncExternalStore(subscribe, getPendingEmail, () => "");
  return email ? (
    <CenteredPage title="Check your email" text={`We sent a 6-digit code to ${email}. It lasts 10 minutes.`}>
      <CodeForm email={email} />
    </CenteredPage>
  ) : (
    <CenteredPage title="Sign in" text="No password needed. If you're new, this makes your account.">
      {google && <GoogleButton />}
      <EmailForm />
    </CenteredPage>
  );
}

function CodeForm({ email }: { email: string }) {
  const [code, setCode] = useState("");
  const [error, setError] = useState("");
  const [checking, setChecking] = useState(false);

  async function submit(value: string) {
    if (checking) return;
    setChecking(true);
    setError("");
    const result = await signInWithCode(email, value, nextPage()).catch(() => ({
      url: undefined,
      error: "No connection. Try again.",
    }));
    if (result.url) {
      setPendingEmail(null);
      window.location.assign(result.url);
      return;
    }
    setChecking(false);
    setCode("");
    setError(result.error ?? "Something went wrong. Try again.");
  }

  return (
    <form
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        void submit(code);
      }}
    >
      <div>
        <label htmlFor="sign-in-code" className="sr-only">
          6-digit code
        </label>
        <input
          id="sign-in-code"
          className={`${FIELD} h-16! text-center text-3xl! font-semibold tracking-[0.3em] tabular-nums`}
          inputMode="numeric"
          autoComplete="one-time-code"
          autoFocus
          maxLength={7}
          readOnly={checking}
          value={code}
          aria-describedby="sign-in-code-error"
          onChange={(e) => {
            const digits = e.target.value.replace(/\D/g, "").slice(0, 6);
            setCode(digits);
            if (digits.length === 6) void submit(digits);
          }}
        />
        <p id="sign-in-code-error" role="alert" className="mt-2 text-sm text-danger empty:hidden">
          {error}
        </p>
      </div>
      <button type="submit" disabled={checking || code.length !== 6} className={`${PRIMARY} w-full`}>
        {checking ? "Signing in..." : "Sign in"}
      </button>
      <button
        type="button"
        className={`${LINK} min-h-11 text-sm`}
        onClick={() => setPendingEmail(null)}
      >
        Send a new code or change email
      </button>
    </form>
  );
}
