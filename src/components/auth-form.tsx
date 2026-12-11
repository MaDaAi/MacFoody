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
      {params.get("error") && <Notice tone="warning" className="mb-4">That sign-in link didn&apos;t work or has expired. Request a new one.</Notice>}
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
            I agree to the <a href="/guidelines" className="text-primary underline">community guidelines</a> and <a href="/privacy" className="text-primary underline">privacy policy</a>.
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
