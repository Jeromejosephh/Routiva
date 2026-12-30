// src/app/layout.tsx

import type { Metadata, Viewport } from "next";

import { Analytics } from "@vercel/analytics/react";
import "./globals.css";
import SiteCredit from "@/components/SiteCredit";

export const metadata: Metadata = {
  title: {
    default: 'Routiva | Transform Your Routine',
    template: 'Routiva | %s'
  },
  description: "Transform your daily routines with Routiva - a simple, effective habit tracking app that is completely FREE. Build consistent habits, track your progress, and achieve your goals with beautiful analytics and insights.",
  keywords: ["habit tracker", "productivity", "goals", "routine", "daily habits", "self improvement", "progress tracking"],
  authors: [{ name: "Routiva Team" }],
  creator: "Routiva Team",
  publisher: "Routiva",
  metadataBase: new URL('https://routiva.app'),
  alternates: {
    canonical: '/',
  },
  robots: {
    index: true,
    follow: true,
  },
  openGraph: {
    type: 'website',
    locale: 'en_US',
    url: 'https://routiva.app',
    title: 'Routiva - Simple Habit Tracking App',
    description: 'Transform your daily routines with Routiva - a simple, effective habit tracking app. Build consistent habits, track your progress, and achieve your goals.',
    siteName: 'Routiva',
    images: [
        {
          url: '/RoutivabannerOG.jpg',
          width: 1200,
          height: 630,
          alt: 'Routiva - Habit Tracking App',
          type: 'image/jpeg',
        }
    ],
  },
  icons: {
    icon: [
      { url: '/favicon.png?v=6', sizes: '48x48', type: 'image/png' },
      { url: '/icon-192.png', sizes: '192x192', type: 'image/png' },
      { url: '/icon-512.png', sizes: '512x512', type: 'image/png' },
    ],
    apple: [
      { url: '/apple-touch-icon.png', sizes: '180x180', type: 'image/png' },
    ],
    shortcut: [
      { url: '/favicon.png?v=6' },
    ],
  },
  manifest: "/manifest.json",
  appleWebApp: { title: "Routiva" },
};

export const viewport: Viewport = {
  themeColor: "#000515",
  width: "device-width",
  initialScale: 1,
  //lets the bottom tabs sit clear of the iPhone home bar
  viewportFit: "cover",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body className="relative min-h-screen bg-[#0F1C2E]">
        {children}
        <SiteCredit />
        <Analytics />
      </body>
    </html>
  );
}
