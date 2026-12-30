import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { CARD, LINK } from "@/components/styles";
import { TEMPLATES } from "@/lib/routine";

//the first thing a new person sees
export default function Setup({ canSkip = false }: { canSkip?: boolean }) {
  const choices = [
    { id: "paste", name: "Paste from Notes", summary: "Already have it written down? We'll read it" },
    ...TEMPLATES.map(({ id, name, summary }) => ({ id, name, summary })),
    { id: "own", name: "Build my own", summary: "Start with an empty day" },
  ];

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-xl font-semibold">Pick a routine to start with</h2>
        <p className="mt-1 text-muted">You can change every day and exercise next.</p>
      </div>
      <ul className={`${CARD} py-1! divide-y divide-line`}>
        {choices.map(({ id, name, summary }) => (
          <li key={id}>
            <Link href={`/routine?start=${id}`} className="min-h-16 py-3 flex items-center gap-3">
              <span className="flex-1 min-w-0">
                <span className="block font-medium">{name}</span>
                <span className="block text-sm text-muted">{summary}</span>
              </span>
              <ChevronRight size={20} className="shrink-0 text-muted" aria-hidden />
            </Link>
          </li>
        ))}
      </ul>
      {canSkip && (
        <Link href="/dashboard?log=1" className={`${LINK} min-h-11 inline-flex items-center`}>
          Skip this and log a workout now
        </Link>
      )}
    </div>
  );
}
