import { signOut } from "next-auth/react";
import { forgetSavedCopy } from "@/lib/offline";

//the saved copy of today's page shouldn't outlive the sign-in
export async function leave() {
  //signed out first, so the page can't be saved again in between
  await signOut({ redirect: false });
  await forgetSavedCopy();
  window.location.assign("/");
}
