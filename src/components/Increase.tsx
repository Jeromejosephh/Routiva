import { ArrowUp } from "lucide-react";

//green always means more weight
export default function Increase({ children }: { children: React.ReactNode }) {
  return (
    <span className="inline-flex items-center gap-1 text-up">
      <span>Increase {children}</span>
      <ArrowUp size={16} strokeWidth={2.5} className="shrink-0" aria-hidden />
    </span>
  );
}
