"use client";

import Link from "next/link";
import CenteredPage from "@/components/CenteredPage";
import { leave } from "@/components/leave";
import { BUTTON, PRIMARY } from "@/components/styles";

export default function SignOutPage() {
  return (
    <CenteredPage title="Sign out?">
      <div className="grid gap-3">
        <button type="button" className={PRIMARY} onClick={() => void leave()}>
          Sign out
        </button>
        <Link href="/dashboard" className={`${BUTTON} h-12`}>
          Stay signed in
        </Link>
      </div>
    </CenteredPage>
  );
}
