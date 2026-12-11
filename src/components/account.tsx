"use client";

import { LogIn, LogOut } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";

import { cn } from "@/lib/cn";
import { useAuth } from "@/lib/supabase/use-auth";
import { buttonClass } from "./ui";

export function SignOutButton({ className, size = "md", variant = "secondary" }: { className?: string; size?: "sm" | "md"; variant?: "secondary" | "danger" | "ghost" }) {
  const { sb } = useAuth();
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  if (!sb) return null;
  return (
    <button
      type="button"
      disabled={busy}
      onClick={async () => {
        setBusy(true);
        await sb.auth.signOut();
        router.push("/");
        router.refresh();
      }}
      className={cn(buttonClass(variant, size), className)}
    >
      <LogOut className="h-4 w-4" aria-hidden /> {busy ? "Signing out…" : "Sign out"}
    </button>
  );
}

/** Account block at the bottom of the desktop sidebar. */
export function SidebarAccount() {
  const { configured, user, profile, loading } = useAuth();
  if (!configured || loading) return null;
  if (!user) {
    return (
      <Link href="/auth" className={cn(buttonClass("primary", "sm"), "w-full")}>
        <LogIn className="h-4 w-4" aria-hidden /> Sign in
      </Link>
    );
  }
  const name = profile?.display_name ?? profile?.username ?? user.email?.split("@")[0] ?? "Account";
  return (
    <div className="rounded-2xl border border-border bg-surface-2 p-3">
      <Link href="/profile" className="flex items-center gap-2">
        <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-primary font-display font-bold text-on-primary" aria-hidden>
          {name.slice(0, 1).toUpperCase()}
        </span>
        <span className="min-w-0">
          <span className="block truncate text-sm font-semibold">{name}</span>
          {profile && <span className="block truncate text-xs text-muted">@{profile.username}</span>}
        </span>
      </Link>
      <SignOutButton size="sm" className="mt-2 w-full" />
    </div>
  );
}

/** Small header button on mobile: shows who's signed in and links to the profile. */
export function HeaderAccount() {
  const { configured, user, profile, loading } = useAuth();
  if (!configured || loading) return null;
  if (!user) {
    return (
      <Link href="/auth" className="grid h-10 shrink-0 place-items-center rounded-full border border-border bg-surface px-3 text-sm font-semibold lg:hidden">
        Sign in
      </Link>
    );
  }
  const name = profile?.display_name ?? profile?.username ?? user.email ?? "?";
  return (
    <Link href="/profile" aria-label="Your account" className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-primary font-display font-bold text-on-primary lg:hidden">
      {name.slice(0, 1).toUpperCase()}
    </Link>
  );
}
