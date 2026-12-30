// src/app/layout.tsx

import type { Metadata, Viewport } from "next";

import { Geist } from "next/font/google";
import { Analytics } from "@vercel/analytics/react";
import "./globals.css";
import SiteCredit from "@/components/SiteCredit";

const geist = Geist({ subsets: ["latin"], variable: "--font-geist-sans" });

export const metadata: Metadata = {
  title: {
    default: 'Routiva | Transform Your Routine',
    template: 'Routiva | %s'
  },
  description:
    "Log your gym workouts as fast as typing them in Notes. Your last weights are already filled in, and you can see when to add more. Free, no ads.",
  keywords: ["gym tracker", "workout log", "gym routine", "workout tracker", "strength training", "progressive overload"],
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
    title: 'Routiva | Transform Your Routine',
    description:
      'Log your gym workouts as fast as typing them in Notes. Your last weights are already filled in, and you can see when to add more. Free, no ads.',
    siteName: 'Routiva',
    images: [
        {
          url: '/RoutivabannerOG.jpg',
          width: 1200,
          height: 630,
          alt: 'Routiva - Gym Routine Tracker',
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
  appleWebApp: { title: "Routiva", capable: true, statusBarStyle: "black" },
};

export const viewport: Viewport = {
  themeColor: "#070b16",
  width: "device-width",
  initialScale: 1,
  //lets the bottom tabs sit clear of the iPhone home bar
  viewportFit: "cover",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={geist.variable}>
      <body>
        {children}
        <SiteCredit />
        <Analytics />
      </body>
    </html>
  );
}
