// src/components/SiteCredit.tsx

// text colours use ! because globals.css forces all text to the theme colour with !important
const linkClass = "text-neutral-500! underline-offset-2 hover:underline";

export default function SiteCredit() {
  return (
    <footer className="w-full border-t border-neutral-500/20 py-2 text-center text-xs text-neutral-500! [&_*]:text-neutral-500!">
      Built by{" "}
      <a href="https://jeromejoseph.dev" target="_blank" rel="noopener noreferrer" className={linkClass}>
        Jerome Joseph
      </a>
      <span className="mx-2" aria-hidden="true">·</span>
      <a href="https://jeromejoseph.dev/#contact" target="_blank" rel="noopener noreferrer" className={linkClass}>
        Feedback
      </a>
      <span className="mx-2" aria-hidden="true">·</span>
      <a href="https://github.com/Jeromejosephh/Routiva" target="_blank" rel="noopener noreferrer" className={linkClass}>
        GitHub
      </a>
    </footer>
  );
}
