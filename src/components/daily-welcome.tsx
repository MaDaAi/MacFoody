"use client";

import { ArrowRight, X } from "lucide-react";
import Link from "next/link";
import { useEffect, useId, useRef, useState } from "react";

import { openStateOn, type HoursByDate } from "@/lib/hours";
import { formatCents } from "@/lib/money";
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
 * Once-a-day card on the first visit of the day: what's on today, how much is
 * open right now and a couple of picks. Only shown when today's menu is synced.
 */
export function DailyWelcome({ date, dateLabel, dishes, fresh, cheap, spots, picks }: { date: string; dateLabel: string; dishes: number; fresh: number; cheap: number; spots: HoursByDate[]; picks: WelcomePick[] }) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const [show, setShow] = useState(false);
  const [never, setNever] = useState(false);
  const [openNow, setOpenNow] = useState<number | null>(null);

  useEffect(() => {
    let seen: string | null = null;
    try {
      seen = localStorage.getItem(WELCOME_KEY);
    } catch {
      return;
    }
    if (seen === "off" || seen === date || date !== campusToday()) return;
    const now = new Date();
    // Reading the clock and storage can only happen after mount, so this runs once here.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setOpenNow(spots.filter((d) => openStateOn(d, now).state === "open").length);
    setShow(true);
  }, [date, spots]);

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
        <dl className="mt-4 grid grid-cols-3 gap-2 text-center">
          {[
            [dishes.toLocaleString(), "dishes"],
            [openNow ?? "–", "open now"],
            fresh > 0 ? [fresh, "new today"] : [cheap, "under $8"],
          ].map(([v, l]) => (
            <div key={l} className="rounded-2xl bg-white/10 px-2 py-2">
              <dt className="sr-only">{l}</dt>
              <dd className="font-display text-xl font-bold tabular-nums">{v}</dd>
              <dd className="text-xs text-white/80">{l}</dd>
            </div>
          ))}
        </dl>
      </div>

      {picks.length > 0 && (
        <ul className="divide-y divide-border px-5">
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
        <Link href="/search" onClick={close} className="flex h-11 items-center justify-center gap-2 rounded-xl bg-primary text-sm font-bold text-on-primary">
          See today&apos;s menu <ArrowRight className="h-4 w-4" aria-hidden />
        </Link>
        <label className="flex items-center gap-2 text-sm text-muted">
          <input type="checkbox" checked={never} onChange={(e) => setNever(e.target.checked)} className="h-4 w-4 accent-[var(--primary)]" />
          Don&apos;t show this again
        </label>
      </div>
    </dialog>
  );
}
