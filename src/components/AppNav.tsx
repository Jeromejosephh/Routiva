"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { CalendarDays, Dumbbell, ListChecks, Settings, TrendingUp } from "lucide-react";

const TABS = [
  { href: "/dashboard", label: "Today", icon: Dumbbell },
  { href: "/history", label: "History", icon: CalendarDays },
  { href: "/progress", label: "Progress", icon: TrendingUp },
  { href: "/routine", label: "Routine", icon: ListChecks },
  { href: "/settings", label: "Settings", icon: Settings },
];

//links along the top on desktop, tabs along the bottom on phones
export default function AppNav({ placement }: { placement: "top" | "bottom" }) {
  const pathname = usePathname();
  const current = (href: string) =>
    pathname === href || pathname.startsWith(`${href}/`) ? "page" : undefined;

  if (placement === "top") {
    return (
      <div className="hidden sm:flex items-center gap-4">
        {TABS.map(({ href, label }) => (
          <Link
            key={href}
            href={href}
            aria-current={current(href)}
            className="text-sm underline-offset-4 aria-[current]:underline"
          >
            {label}
          </Link>
        ))}
      </div>
    );
  }

  return (
    <nav
      aria-label="Main"
      className="sm:hidden sticky bottom-0 z-20 grid grid-cols-5 border-t border-gray-700 bg-[#000515] pb-[env(safe-area-inset-bottom)]"
    >
      {TABS.map(({ href, label, icon: Icon }) => (
        <Link
          key={href}
          href={href}
          aria-current={current(href)}
          className="h-14 flex flex-col items-center justify-center gap-1 text-[11px] border-t-2 border-transparent aria-[current]:border-blue-500 aria-[current]:font-semibold"
        >
          <Icon size={20} aria-hidden />
          {label}
        </Link>
      ))}
    </nav>
  );
}
