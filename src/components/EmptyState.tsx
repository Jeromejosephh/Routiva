import Link from "next/link";
import type { LucideIcon } from "lucide-react";
import { PRIMARY } from "@/components/styles";

//what a page shows before there's anything to put on it
export default function EmptyState({
  icon: Icon,
  title,
  text,
}: {
  icon: LucideIcon;
  title: string;
  text: string;
}) {
  return (
    <div className="flex-1 flex flex-col items-center justify-center py-12 text-center">
      <span className="size-16 inline-flex items-center justify-center rounded-full bg-raised text-brand-text">
        <Icon size={28} aria-hidden />
      </span>
      <h2 className="mt-5 text-xl font-semibold">{title}</h2>
      <p className="mt-1 max-w-xs text-muted text-balance">{text}</p>
      <Link href="/dashboard" className={`${PRIMARY} mt-6`}>
        Log a workout
      </Link>
    </div>
  );
}
