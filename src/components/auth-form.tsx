"use client";

import { MailCheck } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";

import { useAuth } from "@/lib/supabase/use-auth";
import { Button, Card, EmptyState, Notice } from "./ui";

function Inner() {
  const { sb, configured, user } = useAuth();
  const params = useSearchParams();
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [state, setState] = useState<"idle" | "sending" | "sent" | "error">("idle");
  const [agree, setAgree] = useState(false);
  const [googleError, setGoogleError] = useState<string | null>(null);

  if (!configured) {
    return <EmptyState title="Accounts aren't connected on this copy">Community sign-in needs a Supabase project. Menus and the private tracker work without an account.</EmptyState>;
  }
  if (user) {
    return (
      <Card className="space-y-3 p-5">
        <p>You&apos;re signed in.</p>
        <Button variant="secondary" onClick={() => sb!.auth.signOut().then(() => router.push("/"))}>
          Sign out
        </Button>
      </Card>
    );
  }
  if (state === "sent") {
    return (
      <EmptyState icon={<MailCheck className="h-8 w-8" />} title="Check your inbox">
        We sent a sign-in link to <strong>{email}</strong>. It expires soon and works once.
      </EmptyState>
    );
  }
  const isMac = /@mcmaster\.ca$/i.test(email.trim());
  return (
    <Card className="p-5">
      {params.get("error") && <Notice tone="warning" className="mb-4">That sign-in link didn&apos;t work or has expired. Try again.</Notice>}
      <button
        type="button"
        onClick={async () => {
          setGoogleError(null);
          const { error } = await sb!.auth.signInWithOAuth({
            provider: "google",
            options: { redirectTo: `${location.origin}/auth/callback?next=/community`, queryParams: { prompt: "select_account" } },
          });
          if (error) setGoogleError("Google sign-in isn't available right now. Use the email link below.");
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
        By continuing you confirm youBy continuing you agree to the <a href="/guidelines" className="text-primary underline">community guidelines</a> and <a href="/privacy" className="text-primary underline">privacy policy</a>.apos;re 13 or older and agree to the <a href="/terms" className="text-primary underline">terms</a>, <a href="/guidelines" className="text-primary underline">community guidelines</a> and <a href="/privacy" className="text-primary underline">privacy policy</a>. Use your McMaster Google account for a verified student badge.
      </p>
      {googleError && <p className="mt-2 text-center text-sm text-danger">{googleError}</p>}
      <div className="my-5 flex items-center gap-3 text-xs text-muted">
        <span className="h-px flex-1 bg-border" /> or use an email link <span className="h-px flex-1 bg-border" />
      </div>
      <form
        className="space-y-4"
        onSubmit={async (e) => {
          e.preventDefault();
          setState("sending");
          const { error } = await sb!.auth.signInWithOtp({
            email: email.trim(),
            options: { emailRedirectTo: `${location.origin}/auth/callback?next=/community`, shouldCreateUser: true },
          });
          setState(error ? "error" : "sent");
        }}
      >
        <label className="block text-sm">
          <span className="font-semibold">Email</span>
          <input type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@mcmaster.ca" className="mt-1 h-11 w-full rounded-xl border border-border bg-bg px-3" />
        </label>
        <p className="text-xs text-muted">
          {isMac ? "McMaster emails get a verified student badge once confirmed." : "Use your McMaster email for a verified student badge. Other emails can still browse and post."} We email you a one-time link, so there&apos;s no password, and we will never ask for your MacID password.
        </p>
        <label className="flex items-start gap-2 text-sm">
          <input type="checkbox" required checked={agree} onChange={(e) => setAgree(e.target.checked)} className="mt-0.5 h-4 w-4 accent-[var(--primary)]" />
          <span>
            I            I agree to the <a href="/guidelines" className="text-primary underline">community guidelines</a> and <a href="/privacy" className="text-primary underline">privacy policy</a>.apos;m 13 or older and agree to the <a href="/terms" className="text-primary underline">terms</a>, <a href="/guidelines" className="text-primary underline">community guidelines</a> and <a href="/privacy" className="text-primary underline">privacy policy</a>.
          </span>
        </label>
        {state === "error" && <p className="text-sm text-danger">Couldn&apos;t send the link. Check the address and try again in a minute.</p>}
        <Button type="submit" className="w-full" disabled={state === "sending" || !agree}>
          {state === "sending" ? "Sending…" : "Email me a sign-in link"}
        </Button>
      </form>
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
