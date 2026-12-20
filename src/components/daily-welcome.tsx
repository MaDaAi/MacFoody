"use client";

import { X } from "lucide-react";
import Link from "next/link";
import { useEffect, useId, useRef, useState } from "react";

import { formatCents } from "@/lib/money";
import { AGREED_EVENT, hasAgreed } from "./first-run-agreement";
import { campusToday } from "@/lib/time";

/** localStorage key: the campus date it was last shown, or "off" for "don't show again". */
export const WELCOME_KEY = "macfoody:welcome";

export interface WelcomePick {
  id: string;
  name: string;
  where: string;
  priceCents: number | null;
  why: string;
}

/**
 * Once-a-day card on the first visit of the day with three picks from today's
 * menu. Only shown when today's menu is synced.
 */
export function DailyWelcome({ date, dateLabel, picks }: { date: string; dateLabel: string; picks: WelcomePick[] }) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const [show, setShow] = useState(false);
  const [never, setNever] = useState(false);

  useEffect(() => {
    const check = () => {
      let seen: string | null = null;
      try {
        seen = localStorage.getItem(WELCOME_KEY);
      } catch {
        return;
      }
      if (seen === "off" || seen === date || date !== campusToday() || !picks.length) return;
      setShow(true);
    };
    // First visit: wait until the terms are agreed, so the two dialogs never stack.
    if (!hasAgreed()) {
      window.addEventListener(AGREED_EVENT, check, { once: true });
      return () => window.removeEventListener(AGREED_EVENT, check);
    }
    check();
  }, [date, picks.length]);

  useEffect(() => {
    if (show) ref.current?.showModal();
  }, [show]);

  function close() {
    try {
      localStorage.setItem(WELCOME_KEY, never ? "off" : date);
    } catch {
      /* private mode: it just shows again next time */
    }
    ref.current?.close();
    setShow(false);
  }

  if (!show) return null;
  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      onCancel={close}
      onClick={(e) => e.target === ref.current && close()}
      className="m-auto w-[min(26rem,calc(100vw-2rem))] overflow-hidden rounded-3xl border border-border bg-surface p-0 text-text shadow-card backdrop:bg-black/50"
    >
      <div className="relative bg-[linear-gradient(135deg,#86204f_0%,#5a1230_100%)] px-5 pb-5 pt-6 text-white">
        <button type="button" onClick={close} aria-label="Close" className="absolute right-3 top-3 grid h-9 w-9 place-items-center rounded-full text-white/80 hover:bg-white/10">
          <X className="h-5 w-5" />
        </button>
        <p className="text-sm font-semibold text-[#f7ad45]">{dateLabel}</p>
        <h2 id={titleId} className="mt-0.5 font-display text-2xl font-extrabold">
          Today at Mac
        </h2>
        <p className="mt-1 text-sm text-white/85">Three good picks on today&apos;s menu.</p>
      </div>

      {picks.length > 0 && (
        <ul className="divide-y divide-border px-5 pt-1">
          {picks.map((p) => (
            <li key={p.id}>
              <Link href={`/food/${p.id}`} onClick={close} className="flex items-center gap-3 py-3">
                <span className="min-w-0 flex-1">
                  <span className="block text-xs font-semibold text-primary">{p.why}</span>
                  <span className="block truncate font-semibold">{p.name}</span>
                  <span className="block truncate text-xs text-muted">{p.where}</span>
                </span>
                {p.priceCents != null && <span className="font-display font-bold">{formatCents(p.priceCents)}</span>}
              </Link>
            </li>
          ))}
        </ul>
      )}

      <div className="space-y-3 border-t border-border p-5">
        <button type="button" onClick={close} className="flex h-11 w-full items-center justify-center rounded-xl bg-primary text-sm font-bold text-on-primary">
          Got it
        </button>
        <label className="flex items-center gap-2 text-sm text-muted">
          <input type="checkbox" checked={never} onChange={(e) => setNever(e.target.checked)} className="h-4 w-4 accent-[var(--primary)]" />
          Don&apos;t show this again
        </label>
      </div>
    </dialog>
  );
}
