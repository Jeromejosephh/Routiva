"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { ChevronLeft, Dumbbell, ListChecks, Settings, TrendingUp, Trophy } from "lucide-react";
import Logo from "@/components/Logo";

const TABS = [
  { href: "/dashboard", label: "Today", icon: Dumbbell },
  { href: "/routine", label: "Routine", icon: ListChecks },
  { href: "/progress", label: "Progress", icon: TrendingUp },
  { href: "/league", label: "League", icon: Trophy },
];

const HISTORY = { href: "/history", label: "History" };

//back: the page above this one, when it isn't a tab itself
function usePlace() {
  const pathname = usePathname();
  const isIn = ({ href }: { href: string }) => pathname === href || pathname.startsWith(`${href}/`);
  if (isIn(HISTORY)) {
    const tab = TABS.find(({ href }) => href === "/progress")!;
    return { tab, back: pathname === HISTORY.href ? tab : HISTORY };
  }
  const tab = TABS.find(isIn);
  return { tab, back: tab && pathname !== tab.href ? tab : undefined };
}

//phones get the page's title at the top, bigger screens get the tabs there
export function AppHeader() {
  const { tab, back } = usePlace();
  const title = tab?.label ?? "Settings";
  const gear = (
    <Link
      href="/settings"
      aria-label="Settings"
      aria-current={tab ? undefined : "page"}
      className="-mr-2 size-11 inline-flex items-center justify-center rounded-xl text-muted hover:text-text aria-[current]:text-text"
    >
      <Settings size={22} aria-hidden />
    </Link>
  );

  return (
    <header className="sticky top-0 z-20 bg-ink pt-[env(safe-area-inset-top)]">
      <div className="sm:hidden h-14 px-4 flex items-center justify-between">
        {back ? (
          <BackLink href={back.href} label={back.label} />
        ) : (
          <h1 className="text-2xl font-bold">{title}</h1>
        )}
        {gear}
      </div>

      <div className="hidden sm:flex h-16 max-w-3xl mx-auto px-4 items-center gap-2">
        <Link href="/dashboard" className="mr-6">
          <Logo />
        </Link>
        <nav aria-label="Main" className="flex-1 flex gap-1">
          {TABS.map(({ href, label }) => (
            <Link
              key={href}
              href={href}
              aria-current={tab?.href === href ? "page" : undefined}
              className="h-10 px-3 inline-flex items-center rounded-xl text-sm font-medium text-muted hover:text-text aria-[current]:bg-raised aria-[current]:text-text"
            >
              {label}
            </Link>
          ))}
        </nav>
        {gear}
      </div>
    </header>
  );
}

//the same title or back link, above the page on bigger screens
export function PageTitle() {
  const { tab, back } = usePlace();
  const title = tab?.label ?? "Settings";
  return (
    <div className="hidden sm:block pt-4 pb-4">
      {back ? (
        <BackLink href={back.href} label={back.label} />
      ) : (
        <h1 className="text-3xl font-bold">{title}</h1>
      )}
    </div>
  );
}

function BackLink({ href, label }: { href: string; label: string }) {
  return (
    <Link href={href} className="-ml-2 min-h-11 pr-2 inline-flex items-center gap-1 text-brand-text">
      <ChevronLeft size={22} aria-hidden /> {label}
    </Link>
  );
}

export function BottomTabs() {
  const { tab } = usePlace();
  return (
    <nav
      data-tabs
      aria-label="Main"
      className="sm:hidden fixed inset-x-0 bottom-0 z-20 grid grid-cols-4 border-t border-line bg-ink pb-[env(safe-area-inset-bottom)]"
    >
      {TABS.map(({ href, label, icon: Icon }) => (
        <Link
          key={href}
          href={href}
          aria-current={tab?.href === href ? "page" : undefined}
          className="h-14 flex flex-col items-center justify-center gap-1 text-xs font-medium text-muted aria-[current]:text-brand-text"
        >
          <Icon size={22} aria-hidden />
          {label}
        </Link>
      ))}
    </nav>
  );
}
