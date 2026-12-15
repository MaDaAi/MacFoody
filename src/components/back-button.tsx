"use client";

import { ChevronLeft } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect } from "react";

import { Logo } from "./logo";

/** The five bottom-nav tabs: top level, so no back button. */
const ROOTS = new Set(["/", "/locations", "/community", "/tracker", "/profile"]);

const STACK_KEY = "macfoody:nav-stack";

/** Where "Back" goes when there is no in-app page to return to (opened from a link or a fresh launch). */
export function parentOf(pathname: string): string {
  if (pathname.startsWith("/locations/") || pathname === "/map") return "/locations";
  if (pathname.startsWith("/review") || pathname.startsWith("/u/")) return "/community";
  if (pathname.startsWith("/settings") || pathname === "/favourites" || pathname === "/compare") return "/profile";
  return "/";
}

export function isRootPath(pathname: string): boolean {
  return ROOTS.has(pathname);
}

function readStack(): string[] {
  try {
    const raw = sessionStorage.getItem(STACK_KEY);
    const parsed: unknown = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed.filter((p): p is string => typeof p === "string") : [];
  } catch {
    return [];
  }
}

function writeStack(stack: string[]) {
  try {
    sessionStorage.setItem(STACK_KEY, JSON.stringify(stack.slice(-50)));
  } catch {
    // Private mode or storage full: Back falls back to the parent page.
  }
}

/**
 * Keeps a small record of in-app page visits for this tab, so Back knows whether
 * it can return to the previous MacFoody page or has to go to the parent instead.
 */
function useTrackVisits(pathname: string) {
  useEffect(() => {
    const stack = readStack();
    if (stack.at(-1) === pathname) return;
    if (stack.at(-2) === pathname) stack.pop();
    else stack.push(pathname);
    writeStack(stack);
  }, [pathname]);
}

/**
 * Left side of the top bar: a clear "Back" button on any page below the main tabs,
 * otherwise the logo (on phones; the sidebar has it on desktop).
 */
export function HeaderLead() {
  const pathname = usePathname();
  const router = useRouter();
  useTrackVisits(pathname);

  if (isRootPath(pathname)) {
    return (
      <Link href="/" className="lg:hidden" aria-label="MacFoody home">
        <Logo compact />
      </Link>
    );
  }

  return (
    <button
      type="button"
      onClick={() => (readStack().length > 1 ? router.back() : router.push(parentOf(pathname)))}
      className="-ml-1 inline-flex min-h-10 shrink-0 items-center gap-0.5 rounded-full py-1.5 pl-1 pr-3 text-sm font-semibold text-primary transition-colors hover:bg-primary-soft focus-visible:bg-primary-soft"
    >
      <ChevronLeft className="h-5 w-5" aria-hidden />
      Back
    </button>
  );
}
