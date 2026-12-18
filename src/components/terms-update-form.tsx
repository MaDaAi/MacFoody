"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

import { useAuth } from "@/lib/supabase/use-auth";
import { buttonClass } from "./ui";

/**
 * Agree to the terms (both boxes must be ticked), or decline and sign out, download your data or delete your account.
 * Nothing is pre-ticked, so agreeing is always a deliberate action.
 */
export function TermsUpdateForm({ next, version, firstTime = false }: { next: string; version: string; firstTime?: boolean }) {
  const router = useRouter();
  const { sb } = useAuth();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [declined, setDeclined] = useState(false);
  const [readAndAgree, setReadAndAgree] = useState(false);
  const [oldEnough, setOldEnough] = useState(false);
  const ready = readAndAgree && oldEnough;

  async function accept() {
    setBusy(true);
    setError(null);
    const res = await fetch("/api/terms", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ version, agreed: readAndAgree, age13: oldEnough }) });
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
          <label className="flex items-start gap-3 text-sm">
            <input type="checkbox" checked={readAndAgree} onChange={(e) => setReadAndAgree(e.target.checked)} className="mt-0.5 size-5 shrink-0 accent-[var(--color-primary)]" />
            <span>
              I have read and agree to the{" "}
              <a href="/terms" target="_blank" className="font-semibold text-primary underline">Terms of Use</a>,{" "}
              <a href="/privacy" target="_blank" className="font-semibold text-primary underline">Privacy Policy</a> and{" "}
              <a href="/guidelines" target="_blank" className="font-semibold text-primary underline">Community Guidelines</a>
              {firstTime ? "." : " as updated."}
            </span>
          </label>
          <label className="flex items-start gap-3 text-sm">
            <input type="checkbox" checked={oldEnough} onChange={(e) => setOldEnough(e.target.checked)} className="mt-0.5 size-5 shrink-0 accent-[var(--color-primary)]" />
            <span>I am 13 years of age or older.</span>
          </label>
          <div className="flex flex-wrap gap-2">
            <button type="button" disabled={busy || !ready} onClick={accept} className={buttonClass("primary")}>
              {busy ? "Saving…" : firstTime ? "Agree and continue" : "I agree"}
            </button>
            <button type="button" disabled={busy} onClick={() => setDeclined(true)} className={buttonClass("secondary")}>
              I don&apos;t agree
            </button>
          </div>
        </>
      ) : (
        <>
          <p className="text-sm">
            Without agreeing, you can&apos;t use your account. You can sign out, download a copy of your data, or delete your account and everything you&apos;ve posted. You can come back and agree at any time.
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
