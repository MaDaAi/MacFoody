"use client";

import { Compass, MapPin, MessagesSquare, Wallet, UserRound, GitCompareArrows, Heart, Settings, ShieldCheck } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useRef, useState } from "react";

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

/**
 * Phone tab bar: a floating frosted pill. Tap a tab, or press and slide along the
 * bar; the highlight follows your finger and you land on the tab you let go on.
 */
export function BottomNav() {
  const pathname = usePathname();
  const router = useRouter();
  const listRef = useRef<HTMLUListElement>(null);
  const drag = useRef<{ startX: number; moved: boolean; id: number } | null>(null);
  const suppressClick = useRef(false);
  // Highlight shown while a finger is on the bar, or right after a tap until the new page arrives.
  const [pending, setPending] = useState<{ index: number; from: string } | null>(null);

  const activeIndex = PRIMARY.findIndex(({ match }) => match(pathname));
  const shown = pending && pending.from === pathname ? pending.index : activeIndex;

  const indexAt = (clientX: number) => {
    const rect = listRef.current?.getBoundingClientRect();
    if (!rect) return -1;
    const i = Math.floor(((clientX - rect.left) / rect.width) * PRIMARY.length);
    return Math.min(PRIMARY.length - 1, Math.max(0, i));
  };

  return (
    <nav
      aria-label="Primary"
      className="fixed inset-x-3 z-40 mx-auto max-w-md lg:hidden"
      style={{ bottom: "var(--tabbar-offset)" }}
    >
      <ul
        ref={listRef}
        className="relative grid touch-none select-none grid-cols-5 rounded-full border border-white/40 bg-surface/80 p-1.5 shadow-[0_8px_32px_-8px_rgba(0,0,0,0.35)] backdrop-blur-xl backdrop-saturate-150 dark:border-white/10 dark:bg-surface/75"
        onPointerDown={(e) => {
          drag.current = { startX: e.clientX, moved: false, id: e.pointerId };
        }}
        onPointerMove={(e) => {
          const d = drag.current;
          if (!d || d.id !== e.pointerId) return;
          if (!d.moved && Math.abs(e.clientX - d.startX) < 8) return;
          if (!d.moved) {
            d.moved = true;
            e.currentTarget.setPointerCapture(e.pointerId);
          }
          setPending({ index: indexAt(e.clientX), from: pathname });
        }}
        onPointerUp={(e) => {
          const d = drag.current;
          drag.current = null;
          if (!d?.moved) return;
          suppressClick.current = true;
          const i = indexAt(e.clientX);
          if (i !== activeIndex) router.push(PRIMARY[i].href);
          else setPending(null);
        }}
        onPointerCancel={() => {
          drag.current = null;
          setPending(null);
        }}
        onClickCapture={(e) => {
          if (suppressClick.current) {
            suppressClick.current = false;
            e.preventDefault();
            e.stopPropagation();
          }
        }}
      >
        {shown >= 0 && (
          <li
            aria-hidden
            className="pointer-events-none absolute inset-y-1.5 left-1.5 rounded-full bg-primary-soft transition-transform duration-300 ease-[cubic-bezier(0.32,0.72,0,1)] motion-reduce:transition-none"
            style={{ width: `calc((100% - 0.75rem) / ${PRIMARY.length})`, transform: `translateX(${shown * 100}%)` }}
          />
        )}
        {PRIMARY.map(({ href, label, icon: Icon }, i) => {
          const active = i === activeIndex;
          const lit = i === shown;
          return (
            <li key={href} className="relative">
              <Link
                href={href}
                draggable={false}
                aria-current={active ? "page" : undefined}
                onClick={() => {
                  if (i !== activeIndex) setPending({ index: i, from: pathname });
                }}
                className={cn(
                  "flex min-h-12 flex-col items-center justify-center gap-0.5 rounded-full text-[11px] font-semibold transition-colors",
                  lit ? "text-primary" : "text-muted",
                )}
              >
                <Icon className={cn("h-5 w-5 transition-transform duration-200", lit && "scale-110")} aria-hidden strokeWidth={lit ? 2.4 : 2} />
                {label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
