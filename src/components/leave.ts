import { signOut } from "next-auth/react";
import { forgetSavedCopy } from "@/lib/offline";

//the saved copy of today's page shouldn't outlive the sign-in
export async function leave() {
  await forgetSavedCopy();
  await signOut({ callbackUrl: "/" });
}
