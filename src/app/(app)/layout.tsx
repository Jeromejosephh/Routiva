import { AppHeader, BottomTabs, PageTitle } from "@/components/AppNav";
import InstallListener from "@/components/InstallListener";
import OfflineCopy from "@/components/OfflineCopy";
import Toaster from "@/components/Toaster";

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <a
        href="#content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-xl focus:bg-brand focus:px-4 focus:py-3"
      >
        Skip to content
      </a>
      <AppHeader />
      <main id="content" tabIndex={-1} className="outline-none flex-1 w-full max-w-xl mx-auto px-4 pt-2 pb-6 flex flex-col">
        <PageTitle />
        {children}
      </main>
      <BottomTabs />
      <Toaster />
      <InstallListener />
      <OfflineCopy />
    </>
  );
}
