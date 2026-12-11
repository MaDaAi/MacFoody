"use client";

import { Compass, MapPin, MessagesSquare, Wallet, UserRound, GitCompareArrows, Heart, Settings, ShieldCheck } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";

import { cn } from "@/lib/cn";
import { useStore } from "@/lib/store";
import { useAuth } from "@/lib/supabase/use-auth";
import { SidebarAccount } from "./account";
import { Logo } from "./logo";

const PRIMARY = [
  { href: "/", label: "Explore", icon: Compass, match: (p: string) => p === "/" || p.startsWith("/search") || p.startsWith("/food") },
  { href: "/locations", label: "Locations", icon: MapPin, match: (p: string) => p.startsWith("/locations") || p.startsWith("/map") },
  { href: "/community", label: "Community", icon: MessagesSquare, match: (p: string) => p.startsWith("/community") || p.startsWith("/review") },
  { href: "/tracker", label: "Tracker", icon: Wallet, match: (p: string) => p.startsWith("/tracker") },
  { href: "/profile", label: "Profile", icon: UserRound, match: (p: string) => p.startsWith("/profile") || p.startsWith("/settings") },
];

const SECONDARY = [
  { href: "/favourites", label: "Favourites", icon: Heart },
  { href: "/compare", label: "Compare", icon: GitCompareArrows },
  { href: "/settings", label: "Settings", icon: Settings },
];

const STAFF_LINK = { href: "/admin", label: "Admin", icon: ShieldCheck };

export function Sidebar() {
  const pathname = usePathname();
  const { compareTray } = useStore();
  const { profile } = useAuth();
  const staff = profile?.role === "moderator" || profile?.role === "admin";
  const links = staff ? [...SECONDARY, STAFF_LINK] : SECONDARY;
  return (
    <aside className="sticky top-0 hidden h-dvh w-60 shrink-0 flex-col border-r border-border bg-surface px-3 py-5 lg:flex">
      <Link href="/" className="mb-6 px-2" aria-label="MacFoody home">
        <Logo />
      </Link>
      <nav aria-label="Primary" className="flex flex-col gap-1">
        {PRIMARY.map(({ href, label, icon: Icon, match }) => {
          const active = match(pathname);
          return (
            <Link
              key={href}
              href={href}
              aria-current={active ? "page" : undefined}
              className={cn(
                "flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold transition-colors",
                active ? "bg-primary-soft text-primary" : "text-muted hover:bg-surface-2 hover:text-text",
              )}
            >
              <Icon className="h-5 w-5" aria-hidden />
              {label}
            </Link>
          );
        })}
      </nav>
      <div className="my-4 h-px bg-border" />
      <nav aria-label="Secondary" className="flex flex-col gap-1">
        {links.map(({ href, label, icon: Icon }) => (
          <Link
            key={href}
            href={href}
            aria-current={pathname.startsWith(href) ? "page" : undefined}
            className={cn(
              "flex items-center gap-3 rounded-xl px-3 py-2 text-sm text-muted hover:bg-surface-2 hover:text-text",
              pathname.startsWith(href) && "bg-surface-2 text-text",
            )}
          >
            <Icon className="h-4 w-4" aria-hidden />
            {label}
            {href === "/compare" && compareTray.length > 0 && (
              <span className="ml-auto rounded-full bg-primary px-2 text-xs font-bold text-on-primary">{compareTray.length}</span>
            )}
          </Link>
        ))}
      </nav>
      <div className="mt-auto space-y-3">
        <SidebarAccount />
      <p className="px-2 text-xs leading-relaxed text-muted">
        Independent student project. Not affiliated with or endorsed by McMaster University.
      </p>
      </div>
    </aside>
  );
}

export function BottomNav() {
  const pathname = usePathname();
  return (
    <nav
      aria-label="Primary"
      className="fixed inset-x-0 bottom-0 z-40 border-t border-border bg-surface/95 pb-[env(safe-area-inset-bottom)] backdrop-blur lg:hidden"
    >
      <ul className="mx-auto grid max-w-lg grid-cols-5">
        {PRIMARY.map(({ href, label, icon: Icon, match }) => {
          const active = match(pathname);
          return (
            <li key={href}>
              <Link
                href={href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex flex-col items-center gap-0.5 py-2 text-[11px] font-semibold",
                  active ? "text-primary" : "text-muted",
                )}
              >
                <span className={cn("rounded-full px-4 py-1 transition-colors", active && "bg-primary-soft")}>
                  <Icon className="h-5 w-5" aria-hidden />
                </span>
                {label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
