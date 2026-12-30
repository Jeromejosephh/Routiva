"use client";

import { useState, useSyncExternalStore } from "react";
import { signInWithCode } from "./actions";
import EmailForm from "./EmailForm";
import { getPendingEmail, setPendingEmail, subscribe } from "./pendingEmail";

export default function SignInForm() {
  const email = useSyncExternalStore(subscribe, getPendingEmail, () => "");
  return email ? <CodeForm email={email} /> : <EmailForm />;
}

function CodeForm({ email }: { email: string }) {
  const [code, setCode] = useState("");
  const [error, setError] = useState("");
  const [checking, setChecking] = useState(false);

  async function submit(value: string) {
    if (checking) return;
    setChecking(true);
    setError("");
    const result = await signInWithCode(email, value).catch(() => ({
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
        <label htmlFor="sign-in-code" className="block text-sm mb-2">
          Type the 6-digit code we sent to <strong className="break-words">{email}</strong>
        </label>
        <input
          id="sign-in-code"
          className="w-full rounded-xl border border-gray-500 bg-gray-900 px-4 py-3 text-center text-2xl tracking-[0.4em] tabular-nums"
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
        <p id="sign-in-code-error" role="alert" className="mt-2 text-sm text-red-300! empty:hidden">
          {error}
        </p>
      </div>
      <button
        type="submit"
        disabled={checking || code.length !== 6}
        className="w-full rounded-xl bg-blue-600 px-4 py-3 font-semibold hover:bg-blue-700 disabled:opacity-50"
      >
        {checking ? "Signing in..." : "Sign in"}
      </button>
      <p className="text-sm">
        It lasts 10 minutes. The link in the email works too, but opens in your browser.
      </p>
      <button
        type="button"
        className="min-h-11 text-sm underline"
        onClick={() => setPendingEmail(null)}
      >
        Send a new code or change email
      </button>
    </form>
  );
}
