import Link from "next/link";

const LINK = "inline-flex min-h-11 items-center underline-offset-2 hover:underline";

export default function SiteCredit() {
  return (
    <footer className="text-center text-xs text-neutral-400">
      Built by{" "}
      <a href="https://jeromejoseph.dev" target="_blank" rel="noopener noreferrer" className={LINK}>
        Jerome Joseph
      </a>
      <span className="mx-2" aria-hidden="true">·</span>
      <a href="https://jeromejoseph.dev/#contact" target="_blank" rel="noopener noreferrer" className={LINK}>
        Feedback
      </a>
      <span className="mx-2" aria-hidden="true">·</span>
      <a href="https://github.com/Jeromejosephh/Routiva" target="_blank" rel="noopener noreferrer" className={LINK}>
        GitHub
      </a>
      <span className="mx-2" aria-hidden="true">·</span>
      <Link href="/privacy" className={LINK}>
        Privacy
      </Link>
    </footer>
  );
}
