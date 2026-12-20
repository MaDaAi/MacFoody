"use client";

import { usePathname } from "next/navigation";
import { useEffect, useId, useRef, useState } from "react";

import { Logo } from "@/components/logo";
import { TERMS_CHANGES, TERMS_VERSION } from "@/lib/legal";
import { useAuth } from "@/lib/supabase/use-auth";
import { Button } from "./ui";

/** localStorage key holding the TERMS_VERSION this browser agreed to. */
export const AGREED_KEY = "macfoody:agreed";
/** Fired on window after agreeing, so other first-visit UI (the daily card) can follow. */
export const AGREED_EVENT = "macfoody:agreed";

/** Pages that must stay readable before agreeing (the documents themselves, sign-in). */
const OPEN_PATHS = ["/terms", "/privacy", "/guidelines", "/about", "/auth", "/data"];

export function hasAgreed(): boolean {
  try {
    return localStorage.getItem(AGREED_KEY) === TERMS_VERSION;
  } catch {
    return true;
  }
}

/**
 * Clickwrap for people using MacFoody without an account (tracker, food log,
 * favourites all work locally). Signed-in people accept on /terms/accept instead.
 * Shown on first open and again after TERMS_VERSION changes. Nothing is pre-ticked.
 */
export function FirstRunAgreement() {
  const pathname = usePathname();
  const auth = useAuth();
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const [needed, setNeeded] = useState(false);
  const [updated, setUpdated] = useState(false);
  const [agree, setAgree] = useState(false);
  const [age, setAge] = useState(false);
  const open = OPEN_PATHS.some((p) => pathname === p || pathname.startsWith(`${p}/`));

  useEffect(() => {
    if (auth.loading || open) return;
    if (auth.user) {
      // Signed-in people already accepted this version on /terms/accept (the proxy enforces it).
      try {
        if (localStorage.getItem(AGREED_KEY) !== TERMS_VERSION) {
          localStorage.setItem(AGREED_KEY, TERMS_VERSION);
          window.dispatchEvent(new Event(AGREED_EVENT));
        }
      } catch {
        /* storage blocked */
      }
      return;
    }
    let stored: string | null = null;
    try {
      stored = localStorage.getItem(AGREED_KEY);
    } catch {
      return;
    }
    if (stored === TERMS_VERSION) return;
    // Storage is only readable after mount; decide here whether to ask.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setUpdated(stored != null);
    setNeeded(true);
  }, [auth.loading, auth.user, open]);

  useEffect(() => {
    if (needed && !ref.current?.open) ref.current?.showModal();
  }, [needed]);

  if (!needed || open) return null;
  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      onCancel={(e) => e.preventDefault()}
      className="m-auto w-[min(28rem,calc(100vw-2rem))] rounded-3xl border border-border bg-surface p-0 text-text shadow-card backdrop:bg-black/60"
    >
      <div className="space-y-4 p-6">
        <Logo />
        <h2 id={titleId} className="font-display text-xl font-bold">
          {updated ? "We've updated our terms" : "Before you start"}
        </h2>
        {updated ? (
          <ul className="list-disc space-y-1 pl-5 text-sm text-muted">
            {TERMS_CHANGES.map((c) => (
              <li key={c}>{c}</li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-muted">No account needed. Your tracker, food log and favourites stay on this device.</p>
        )}
        <label className="flex items-start gap-3 text-sm">
          <input type="checkbox" checked={agree} onChange={(e) => setAgree(e.target.checked)} className="mt-0.5 size-5 shrink-0 accent-[var(--color-primary)]" />
          <span>
            I have read and agree to the{" "}
            <a href="/terms" target="_blank" className="font-semibold text-primary underline">
              Terms of Use
            </a>
            ,{" "}
            <a href="/privacy" target="_blank" className="font-semibold text-primary underline">
              Privacy Policy
            </a>{" "}
            and{" "}
            <a href="/guidelines" target="_blank" className="font-semibold text-primary underline">
              Community Guidelines
            </a>
            .
          </span>
        </label>
        <label className="flex items-start gap-3 text-sm">
          <input type="checkbox" checked={age} onChange={(e) => setAge(e.target.checked)} className="mt-0.5 size-5 shrink-0 accent-[var(--color-primary)]" />
          <span>I am 13 years of age or older.</span>
        </label>
        <Button
          className="w-full"
          disabled={!agree || !age}
          onClick={() => {
            try {
              localStorage.setItem(AGREED_KEY, TERMS_VERSION);
            } catch {
              /* storage blocked: ask again next time */
            }
            ref.current?.close();
            setNeeded(false);
            window.dispatchEvent(new Event(AGREED_EVENT));
          }}
        >
          {updated ? "I agree" : "Agree and continue"}
        </Button>
      </div>
    </dialog>
  );
}
