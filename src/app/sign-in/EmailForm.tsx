"use client";

import { useState } from "react";
import { signIn } from "next-auth/react";
import { FIELD, PRIMARY } from "@/components/styles";
import { nextPage } from "./nextPage";
import { setPendingEmail } from "./pendingEmail";

export default function EmailForm() {
  const [email, setEmail] = useState("");
  const [error, setError] = useState("");
  const [sending, setSending] = useState(false);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (sending) return;
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      return setError("Please enter a valid email address.");
    }

    setSending(true);
    setError("");
    const result = await signIn("email", {
      email: email.trim(),
      callbackUrl: nextPage(), //relative so it stays on this site
      redirect: false,
    }).catch(() => undefined);
    setSending(false);

    if (result && !result.error) return setPendingEmail(email.trim());
    setError(
      result?.error === "AccessDenied"
        ? "This email isn't allowed to sign in."
        : "We couldn't send the email. Please try again."
    );
  }

  return (
    <form onSubmit={submit} className="space-y-4" noValidate>
      <div>
        <label htmlFor="email" className="block text-sm font-medium mb-2">
          Email
        </label>
        <input
          id="email"
          type="email"
          autoComplete="email"
          className={FIELD}
          placeholder="you@example.com"
          value={email}
          aria-invalid={error !== ""}
          aria-describedby="email-error"
          readOnly={sending}
          onChange={(e) => {
            setEmail(e.target.value);
            setError("");
          }}
        />
        <p id="email-error" role="alert" className="mt-2 text-sm text-danger empty:hidden">
          {error}
        </p>
      </div>
      <button type="submit" disabled={sending} className={`${PRIMARY} w-full`}>
        {sending ? "Sending..." : "Email me a code"}
      </button>
    </form>
  );
}
