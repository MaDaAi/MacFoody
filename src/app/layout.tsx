import type { Metadata, Viewport } from "next";
import { Bricolage_Grotesque, Figtree } from "next/font/google";
import Link from "next/link";

import { BottomNav, Sidebar } from "@/components/nav";
import { ServiceWorker } from "@/components/service-worker";
import { FirstRunAgreement } from "@/components/first-run-agreement";
import { THEME_BOOT_SCRIPT, ThemeSync } from "@/components/theme";
import { HeaderAccount } from "@/components/account";
import { HeaderLead } from "@/components/back-button";
import { SearchBar } from "@/components/search-bar";
import "./globals.css";

const display = Bricolage_Grotesque({ subsets: ["latin"], variable: "--font-display-face", weight: ["600", "700", "800"] });
const body = Figtree({ subsets: ["latin"], variable: "--font-body" });

export const metadata: Metadata = {
  title: { default: "MacFoody: Eat smarter at Mac", template: "%s · MacFoody" },
  description:
    "Campus food at McMaster: today's menus, prices, nutrition, dietary filters, student reviews, meal-plan budgeting and a private food diary.",
  applicationName: "MacFoody",
  appleWebApp: { capable: true, title: "MacFoody", statusBarStyle: "default" },
  formatDetection: { telephone: false },
  icons: { icon: "/icon.svg", apple: "/pwa-icon/180" },
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f6f3ef" },
    { media: "(prefers-color-scheme: dark)", color: "#130e10" },
  ],
  width: "device-width",
  initialScale: 1,
  // Draw edge to edge on notched phones; the tab bar and padding use the safe-area insets.
  viewportFit: "cover",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en-CA" className={`${display.variable} ${body.variable} h-full antialiased`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_BOOT_SCRIPT }} />
      </head>
      <body className="min-h-full bg-bg text-text">
        <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-50 focus:rounded-lg focus:bg-surface focus:px-3 focus:py-2">
          Skip to content
        </a>
        <ThemeSync />
        <FirstRunAgreement />
        <ServiceWorker />
        <div className="flex min-h-dvh">
          <Sidebar />
          <div className="flex min-w-0 flex-1 flex-col">
            <header className="sticky top-0 z-30 border-b border-border bg-bg/90 backdrop-blur">
              <div className="mx-auto flex max-w-6xl items-center gap-3 px-4 py-3">
                <HeaderLead />
                <SearchBar />
                <HeaderAccount />
              </div>
            </header>
            <main id="main" className="mx-auto w-full max-w-6xl flex-1 px-4 pb-10 pt-5 lg:pb-12">
              {children}
            </main>
            <footer className="mx-auto mb-[var(--tabbar-space)] w-full max-w-6xl px-4 text-xs text-muted lg:mb-6">
              <div className="flex flex-wrap gap-x-4 gap-y-1 border-t border-border pt-4">
                <span>MacFoody is an independent student project, not affiliated with McMaster University.</span>
                <Link href="/about" className="inline-flex min-h-6 items-center underline-offset-2 hover:underline">About</Link>
                <Link href="/data" className="inline-flex min-h-6 items-center underline-offset-2 hover:underline">Data sources &amp; proof</Link>
                <Link href="/privacy" className="inline-flex min-h-6 items-center underline-offset-2 hover:underline">Privacy</Link>
                <Link href="/guidelines" className="inline-flex min-h-6 items-center underline-offset-2 hover:underline">Community guidelines</Link>
                <Link href="/terms" className="inline-flex min-h-6 items-center underline-offset-2 hover:underline">Terms</Link>
                <a href="/third-party-notices.txt" className="inline-flex min-h-6 items-center underline-offset-2 hover:underline">Open-source licences</a>
              </div>
            </footer>
          </div>
        </div>
        <BottomNav />
      </body>
    </html>
  );
}
