"use client";

import { useEffect, useRef, useState } from "react";
import { X } from "lucide-react";
import { markTourSeen } from "@/app/(app)/tour-actions";
import { BUTTON, CARD, PRIMARY } from "@/components/styles";
import { TOURS, type TourStep } from "@/components/tour-steps";
import { shouldShowTour, type TourPage } from "@/lib/tours";

//closed since the app was opened, in case an older copy of a page is shown again
const closed = new Set<string>();

//pops up the first time someone opens a page
export default function Tour({ page, seen }: { page: TourPage; seen: string[] }) {
  const [open, setOpen] = useState(() => shouldShowTour(page, seen, closed));

  if (!open) return null;
  return (
    <TourDialog
      steps={TOURS[page]}
      onClose={() => {
        closed.add(page);
        setOpen(false);
        //if this fails it only means they see it once more
        markTourSeen(page).catch(() => {});
      }}
    />
  );
}

//plays every page's tutorial in a row
export function ReplayTour() {
  const [open, setOpen] = useState(false);
  return (
    <section className={`${CARD} flex items-center justify-between gap-4`}>
      <h2 className="font-medium">How Routiva works</h2>
      <button type="button" className={`${BUTTON} shrink-0`} onClick={() => setOpen(true)}>
        Show tutorial
      </button>
      {open && (
        <TourDialog
          steps={[...TOURS.today, ...TOURS.routine, ...TOURS.history, ...TOURS.progress]}
          onClose={() => setOpen(false)}
        />
      )}
    </section>
  );
}

function TourDialog({ steps, onClose }: { steps: TourStep[]; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const next = useRef<HTMLButtonElement>(null);
  const [index, setIndex] = useState(0);
  const [moved, setMoved] = useState<"back" | "next" | null>(null);
  const { page, title, text, example } = steps[index];
  const isLast = index === steps.length - 1;

  useEffect(() => {
    //no close() on the way out: that would count as the user closing it
    if (!dialog.current?.open) dialog.current?.showModal();
    next.current?.focus(); //the browser would pick the close button
  }, []);

  const close = () => dialog.current?.close();
  function go(way: "back" | "next") {
    setMoved(way);
    setIndex(index + (way === "next" ? 1 : -1));
  }

  return (
    <dialog
      ref={dialog}
      aria-labelledby="tour-title"
      aria-describedby="tour-text"
      className="mx-auto mb-0 mt-auto w-full max-w-md sheet rounded-t-3xl bg-card p-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] text-text sm:my-auto sm:rounded-3xl"
      //lets it slide away first
      onClose={() => setTimeout(onClose, 250)}
      onClick={(e) => e.target === dialog.current && close()}
    >
      <div className="flex items-center justify-between">
        <p className="text-sm font-medium text-brand-text">{page}</p>
        <button
          type="button"
          aria-label="Close tutorial"
          className="-m-2 size-11 inline-flex items-center justify-center rounded-xl text-muted hover:text-text"
          onClick={close}
        >
          <X size={22} aria-hidden />
        </button>
      </div>

      <div
        key={index}
        className={moved ? "animate-step" : ""}
        style={{ "--from": moved === "back" ? "-16px" : "16px" } as React.CSSProperties}
      >
        <div className="mt-3 flex min-h-36 flex-col justify-center rounded-2xl bg-ink px-4 py-2" aria-hidden>
          {example}
        </div>
        <div className="mt-5 min-h-28" aria-live="polite">
          <h2 id="tour-title" className="text-xl font-semibold">
            {title}
          </h2>
          <p id="tour-text" className="mt-1 text-muted text-pretty">
            {text}
          </p>
        </div>
      </div>

      <div className="mt-2 flex items-center gap-3">
        {steps.length > 1 && (
          <p className="flex-1 text-sm text-muted tabular-nums">
            {index + 1} of {steps.length}
          </p>
        )}
        {index > 0 && (
          <button type="button" className={`${BUTTON} h-12!`} onClick={() => go("back")}>
            Back
          </button>
        )}
        <button
          type="button"
          ref={next}
          className={`${PRIMARY} ${steps.length > 1 ? "" : "flex-1"}`}
          onClick={() => (isLast ? close() : go("next"))}
        >
          {isLast ? "Got it" : "Next"}
        </button>
      </div>
    </dialog>
  );
}
