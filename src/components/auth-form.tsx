"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";

import { TERMS_VERSION } from "@/lib/legal";
import { safeNextPath } from "@/lib/safe-redirect";
import { useAuth } from "@/lib/supabase/use-auth";
import { Button, Card, EmptyState, Notice } from "./ui";

function Inner() {
  const { sb, configured, user } = useAuth();
  const params = useSearchParams();
  const router = useRouter();
  const [googleError, setGoogleError] = useState<string | null>(null);
  const gate = params.get("gate");
  const gateNotice =
    gate === "denied" ? (
      <Notice tone="warning" className="mb-4">
        MacFoody is in a private test right now, and that Google account isn&apos;t on the tester list. Nothing from that sign-in was kept.
      </Notice>
    ) : gate === "invite" ? (
      <Notice className="mb-4">MacFoody is in a private test right now. Sign in with the Google account you were invited with.</Notice>
    ) : null;

  if (!configured) {
    return <EmptyState title="Accounts aren't connected on this copy">Community sign-in needs a Supabase project. Menus and the private tracker work without an account.</EmptyState>;
  }
  if (user) {
    return (
      <Card className="space-y-3 p-5">
        {gateNotice}
        <p>You&apos;re signed in{user.email ? ` as ${user.email}` : ""}.</p>
        <Button variant="secondary" onClick={() => sb!.auth.signOut().then(() => router.push("/"))}>
          Sign out
        </Button>
      </Card>
    );
  }
  return (
    <Card className="p-5">
      {gateNotice}
      {params.get("error") && <Notice tone="warning" className="mb-4">Sign-in didn&apos;t finish. Try again.</Notice>}
      <button
        type="button"
        onClick={async () => {
          setGoogleError(null);
          const next = encodeURIComponent(safeNextPath(params.get("next"), location.origin, "/community"));
          const { error } = await sb!.auth.signInWithOAuth({
            provider: "google",
            options: { redirectTo: `${location.origin}/auth/callback?next=${next}&terms=${TERMS_VERSION}`, queryParams: { prompt: "select_account" } },
          });
          if (error) setGoogleError("Google sign-in isn't available right now. Try again in a minute.");
        }}
        className="flex h-12 w-full items-center justify-center gap-3 rounded-xl border border-border bg-surface font-semibold shadow-card hover:bg-surface-2"
      >
        <svg viewBox="0 0 48 48" className="h-5 w-5" aria-hidden="true">
          <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z" />
          <path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
          <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z" />
          <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z" />
        </svg>
        Continue with Google
      </button>
      <p className="mt-2 text-center text-xs text-muted">
        By continuing you confirm you&apos;re 13 or older and agree to the <a href="/terms" className="text-primary underline">terms</a>, <a href="/guidelines" className="text-primary underline">community guidelines</a> and <a href="/privacy" className="text-primary underline">privacy policy</a>. Sign in with your @mcmaster.ca Google account to get a student badge.
      </p>
      {googleError && <p className="mt-2 text-center text-sm text-danger">{googleError}</p>}
      <p className="mt-4 text-center text-xs text-muted">We never see or store your Google password. More sign-in options may come later.</p>
    </Card>
  );
}

export function AuthForm() {
  return (
    <Suspense>
      <Inner />
    </Suspense>
  );
}
