import Link from "next/link";
import InstallListener from "@/components/InstallListener";
import Toaster from "@/components/Toaster";
import ThemeProviderWrapper from "@/components/ThemeProviderWrapper";
import Image from "next/image";

function AppLayoutContent({ children }: { children: React.ReactNode }) {
  return (
    <div
      className="min-h-screen grid grid-rows-[56px_1fr] relative isolate overflow-visible"
      style={{ backgroundColor: "transparent" }}
    >
      <nav className="sticky top-0 flex items-center justify-between px-4 border-b relative z-10" style={{ background: '#000515' }}>
        <div className="flex items-center gap-3 sm:gap-4">
          <Link href="/dashboard" className="font-semibold">
            <Image src="/Routivalogoname.png" alt="Routiva Logo" className="h-8 w-auto" style={{maxWidth:120}} width={120} height={32} />
          </Link>
          <Link href="/dashboard" className="text-xs sm:text-sm">
            Today
          </Link>
          <Link href="/routine" className="text-xs sm:text-sm">
            Routine
          </Link>
          <Link href="/settings" className="text-xs sm:text-sm">
            Settings
          </Link>
        </div>
        <form action="/sign-out" method="get">
          <button className="text-xs sm:text-sm whitespace-nowrap border border-gray-600 px-2 sm:px-3 py-1 rounded bg-black text-white transition-all duration-150 transform hover:scale-[1.02] active:scale-[0.98] hover:bg-gray-900">
            Sign out
          </button>
        </form>
      </nav>

      <main className="p-4 max-w-5xl mx-auto w-full relative z-0 overflow-visible">
        {children}
      </main>
      <Toaster />
      <InstallListener />
    </div>
  );
}

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <ThemeProviderWrapper>
      <AppLayoutContent>{children}</AppLayoutContent>
    </ThemeProviderWrapper>
  );
}
