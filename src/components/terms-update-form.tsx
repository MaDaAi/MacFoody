"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

import { useAuth } from "@/lib/supabase/use-auth";
import { buttonClass } from "./ui";

/** Accept the new terms, or decline and sign out, download your data or delete your account. */
export function TermsUpdateForm({ next, version }: { next: string; version: string }) {
  const router = useRouter();
  const { sb } = useAuth();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [declined, setDeclined] = useState(false);

  async function accept() {
    setBusy(true);
    setError(null);
    const res = await fetch("/api/terms", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ version }) });
    if (res.ok) {
      router.replace(next);
      router.refresh();
      return;
    }
    const body = (await res.json().catch(() => ({}))) as { error?: string };
    setError(body.error ?? "Something went wrong. Please try again.");
    setBusy(false);
  }

  async function signOut() {
    setBusy(true);
    await sb?.auth.signOut();
    router.replace("/auth");
    router.refresh();
  }

  async function deleteAccount() {
    const typed = prompt("This permanently deletes your account, reviews, photos and votes. Type DELETE to confirm.");
    if (typed !== "DELETE") return;
    setBusy(true);
    const res = await fetch("/api/account/delete", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ confirm: "DELETE" }) });
    if (res.ok) {
      await sb?.auth.signOut();
      router.replace("/");
      router.refresh();
      return;
    }
    const body = (await res.json().catch(() => ({}))) as { error?: string };
    setError(body.error ?? "Deletion failed. Please try again.");
    setBusy(false);
  }

  return (
    <div className="space-y-3 border-t border-border pt-4">
      {error && (
        <p role="alert" className="text-sm font-semibold text-danger">
          {error}
        </p>
      )}
      {!declined ? (
        <>
          <p className="text-sm text-muted">By selecting &quot;I agree&quot;, you confirm you&apos;ve read and accept the updated Terms of Use, Privacy Policy and Community Guidelines.</p>
          <div className="flex flex-wrap gap-2">
            <button type="button" disabled={busy} onClick={accept} className={buttonClass("primary")}>
              {busy ? "Saving…" : "I agree"}
            </button>
            <button type="button" disabled={busy} onClick={() => setDeclined(true)} className={buttonClass("secondary")}>
              I don&apos;t agree
            </button>
          </div>
        </>
      ) : (
        <>
          <p className="text-sm">
            Without agreeing, you can&apos;t keep using your account. You can sign out, download a copy of your data, or delete your account and everything you&apos;ve posted. You can come back and agree at any time.
          </p>
          <div className="flex flex-wrap gap-2">
            <button type="button" disabled={busy} onClick={signOut} className={buttonClass("secondary")}>
              Sign out
            </button>
            <a href="/api/account/export" className={buttonClass("secondary")}>
              Download my data
            </a>
            <button type="button" disabled={busy} onClick={deleteAccount} className={buttonClass("danger")}>
              Delete my account
            </button>
            <button type="button" disabled={busy} onClick={() => setDeclined(false)} className={buttonClass("ghost")}>
              Back
            </button>
          </div>
        </>
      )}
    </div>
  );
}
