import { afterSignIn } from "@/lib/league";

export const nextPage = () => afterSignIn(new URLSearchParams(window.location.search).get("next"));
