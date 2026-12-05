import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { MotionConfig } from "motion/react";
import { SpotlightField } from "@/components/site/spotlight";
import { TooltipProvider } from "@/components/ui/tooltip";
import "./globals.css";

const geist = Geist({ variable: "--font-geist", subsets: ["latin"], display: "swap" });
const geistMono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"], display: "swap" });

const DESCRIPTION =
  "Is your Prince George's County property assessment too high? Second Look checks it against a validated model and real comparable sales, estimates what it could cost you a year, and shows exactly how and by when to file a free appeal.";

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3417"),
  title: { default: "Second Look — Is your PG County assessment too high?", template: "%s · Second Look" },
  description: DESCRIPTION,
  openGraph: { title: "Second Look", description: DESCRIPTION, type: "website", siteName: "Second Look" },
  twitter: { card: "summary_large_image", title: "Second Look", description: DESCRIPTION },
};

export const viewport: Viewport = { themeColor: "#07080a", colorScheme: "dark" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${geist.variable} ${geistMono.variable} dark antialiased`}>
      <body className="min-h-dvh">
        <a href="#main" className="sr-only z-[100] rounded-md bg-ink px-3 py-2 text-page focus:not-sr-only focus:fixed focus:left-3 focus:top-3">
          Skip to content
        </a>
        <MotionConfig reducedMotion="user">
          <TooltipProvider>{children}</TooltipProvider>
        </MotionConfig>
        <SpotlightField />
      </body>
    </html>
  );
}
