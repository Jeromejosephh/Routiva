"use client";

import { useState } from "react";
import { Flag, X } from "lucide-react";
import {
  createLeague,
  joinLeague,
  joinPublicLeague,
  leaveLeague,
  removeMember,
  reportName,
  setUsername,
} from "@/app/(app)/league/actions";
import Expand from "@/components/Expand";
import { BUTTON, CARD, FIELD, LINK, PRIMARY } from "@/components/styles";
import { invitePath } from "@/lib/league";
import { toast } from "@/lib/toast";

type Result = { error?: string; id?: string };

function useAction() {
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  //loads the next page in full: Next sometimes doesn't show an update that comes back with an action
  async function run(action: () => Promise<Result>, next: (result: Result) => string) {
    setBusy(true);
    setError("");
    const result = await action().catch((): Result => ({ error: "No connection. Try again." }));
    if (!result.error) return window.location.assign(next(result));
    setBusy(false);
    setError(result.error);
  }
  return { error, busy, run };
}

function Problem({ children }: { children: string }) {
  return (
    <p role="alert" className="text-sm text-danger empty:hidden">
      {children}
    </p>
  );
}

function NameForm({
  id,
  label,
  hint,
  button,
  saved = "",
  maxLength,
  save,
  next = () => window.location.href,
}: {
  id: string;
  label: string;
  hint?: string;
  button: string;
  saved?: string;
  maxLength: number;
  save: (value: string) => Promise<Result>;
  next?: (result: Result) => string;
}) {
  const [value, setValue] = useState(saved);
  const { error, busy, run } = useAction();
  return (
    <form
      className="space-y-3"
      onSubmit={(e) => {
        e.preventDefault();
        void run(() => save(value), next);
      }}
    >
      <label htmlFor={id} className="block font-medium">
        {label}
      </label>
      {hint && <p className="text-sm text-muted">{hint}</p>}
      <div className="flex gap-2">
        <input
          id={id}
          className={FIELD}
          value={value}
          maxLength={maxLength}
          autoComplete="off"
          autoCapitalize="off"
          spellCheck={false}
          onChange={(e) => setValue(e.target.value)}
        />
        <button type="submit" className={`${PRIMARY} shrink-0`} disabled={busy || !value.trim()}>
          {button}
        </button>
      </div>
      <Problem>{error}</Problem>
    </form>
  );
}

export function PickUsername() {
  return (
    <NameForm
      id="username"
      label="Pick a username"
      hint="It's what people in your leagues see, never your email."
      button="Save"
      maxLength={20}
      save={setUsername}
    />
  );
}

export function ChangeUsername({ username }: { username: string }) {
  const [open, setOpen] = useState(false);
  return (
    <div>
      <p className="text-sm text-muted">
        You&apos;re <span className="text-text">{username}</span>{" "}
        <button
          type="button"
          aria-expanded={open}
          className={`${LINK} min-h-11 px-1`}
          onClick={() => setOpen(!open)}
        >
          Change
        </button>
      </p>
      <Expand open={open}>
        <div className="py-2">
          <NameForm
            id="username"
            label="New username"
            button="Save"
            saved={username}
            maxLength={20}
            save={setUsername}
          />
        </div>
      </Expand>
    </div>
  );
}

export function CreateLeague() {
  const [open, setOpen] = useState(false);
  if (!open) {
    return (
      <button type="button" className={`${PRIMARY} w-full`} onClick={() => setOpen(true)}>
        Create a league
      </button>
    );
  }
  return (
    <section className={CARD}>
      <NameForm
        id="league-name"
        label="League name"
        button="Create"
        maxLength={30}
        save={createLeague}
        next={({ id }) => `/league/${id}`}
      />
    </section>
  );
}

//without a code it's the public league
export function JoinLeague({ code }: { code?: string }) {
  const { error, busy, run } = useAction();
  return (
    <div className="space-y-2">
      <button
        type="button"
        className={`${code ? PRIMARY : BUTTON} w-full`}
        disabled={busy}
        onClick={() =>
          void run(
            () => (code ? joinLeague(code) : joinPublicLeague()),
            ({ id }) => `/league/${id}`
          )
        }
      >
        {busy ? "Joining..." : "Join"}
      </button>
      <Problem>{error}</Problem>
    </div>
  );
}

export function InviteFriends({ name, code }: { name: string; code: string }) {
  async function share() {
    const url = window.location.origin + invitePath(code);
    try {
      if (navigator.share) {
        await navigator.share({ title: name, text: `Join my Routiva league, ${name}`, url });
      } else {
        await navigator.clipboard.writeText(url);
        toast("Invite link copied");
      }
    } catch (error) {
      //closing the share sheet isn't a problem
      if (error instanceof Error && error.name === "AbortError") return;
      toast({ message: `Couldn't share. Your link: ${url}`, variant: "error", duration: 10_000 });
    }
  }
  return (
    <button type="button" className={`${PRIMARY} w-full`} onClick={() => void share()}>
      Invite friends
    </button>
  );
}

export function LeaveLeague({ id, isLast }: { id: string; isLast: boolean }) {
  const { error, busy, run } = useAction();
  return (
    <div>
      <button
        type="button"
        className="min-h-11 px-4 text-sm font-medium text-danger"
        disabled={busy}
        onClick={() => {
          const ask = isLast ? "Leave this league? It'll be deleted, as nobody else is in it." : "Leave this league?";
          if (confirm(ask)) void run(() => leaveLeague(id), () => "/league");
        }}
      >
        {busy ? "Leaving..." : "Leave league"}
      </button>
      <Problem>{error}</Problem>
    </div>
  );
}

export function RemoveMember({ leagueId, userId, username }: { leagueId: string; userId: string; username: string }) {
  const { busy, run } = useAction();
  return (
    <button
      type="button"
      aria-label={`Remove ${username}`}
      className="-mr-3 size-11 shrink-0 inline-flex items-center justify-center rounded-xl text-muted hover:text-text"
      disabled={busy}
      onClick={() => {
        if (!confirm(`Remove ${username}? Your invite link will change too.`)) return;
        void run(
          async () => {
            const result = await removeMember(leagueId, userId);
            if (result.error) toast({ message: result.error, variant: "error" });
            return result;
          },
          () => `/league/${leagueId}`
        );
      }}
    >
      <X size={18} aria-hidden />
    </button>
  );
}

export function ReportName({ userId, username }: { userId: string; username: string }) {
  const [busy, setBusy] = useState(false);
  async function report() {
    if (!confirm(`Report ${username} as a rude username?`)) return;
    setBusy(true);
    const { error } = await reportName(userId).catch((): Result => ({ error: "No connection. Try again." }));
    setBusy(false);
    toast(error ? { message: error, variant: "error" } : "Thanks, we'll take a look");
  }
  return (
    <button
      type="button"
      aria-label={`Report ${username}`}
      className="-mr-3 size-11 shrink-0 inline-flex items-center justify-center rounded-xl text-muted hover:text-text"
      disabled={busy}
      onClick={() => void report()}
    >
      <Flag size={16} aria-hidden />
    </button>
  );
}
