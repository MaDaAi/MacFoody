"use client";

import { Check, GitCompareArrows, Heart, NotebookPen, Share2, X } from "lucide-react";
import Link from "next/link";
import { useEffect, useId, useRef, useState } from "react";

import { mealPlanCharge, type PaymentMethod } from "@/lib/budget";
import { cn } from "@/lib/cn";
import { formatCents } from "@/lib/money";
import { scaleNutrition } from "@/lib/nutrition";
import { setStore, toggleCompare, toggleFavourite, uid, useHydrated, useStore } from "@/lib/store";
import { campusToday } from "@/lib/time";
import { buildTransaction, currentBalances } from "@/lib/tracker";
import type { MenuItem } from "@/lib/types";
import { Button, Notice, buttonClass } from "./ui";

export function FavouriteButton({ id, name, locationSlug, locationName, withLabel = false }: { id: string; name: string; locationSlug: string; locationName: string; withLabel?: boolean }) {
  const store = useStore();
  const hydrated = useHydrated();
  const on = hydrated && Boolean(store.favourites[id]);
  return (
    <button
      type="button"
      onClick={() => toggleFavourite({ foodId: id, name, locationSlug, locationName })}
      aria-pressed={on}
      aria-label={on ? `Remove ${name} from favourites` : `Save ${name} to favourites`}
      className={cn(
        withLabel ? buttonClass("secondary", "sm") : "grid h-9 w-9 place-items-center rounded-full hover:bg-surface-2",
        on ? "text-primary" : "text-muted",
      )}
    >
      <Heart className={cn("h-5 w-5", on && "fill-primary")} aria-hidden />
      {withLabel && (on ? "Saved" : "Save")}
    </button>
  );
}

export function CompareButton({ id }: { id: string }) {
  const { compareTray } = useStore();
  const hydrated = useHydrated();
  const on = hydrated && compareTray.includes(id);
  return (
    <button type="button" onClick={() => toggleCompare(id)} aria-pressed={on} className={buttonClass("secondary", "sm")}>
      {on ? <Check className="h-4 w-4" aria-hidden /> : <GitCompareArrows className="h-4 w-4" aria-hidden />}
      {on ? "In comparison" : "Compare"}
    </button>
  );
}

export function ShareButton({ title }: { title: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      type="button"
      className={buttonClass("secondary", "sm")}
      onClick={async () => {
        const url = window.location.href;
        if (navigator.share) {
          try {
            await navigator.share({ title, url });
            return;
          } catch {
            /* cancelled */
          }
        }
        await navigator.clipboard?.writeText(url);
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
      }}
    >
      <Share2 className="h-4 w-4" aria-hidden />
      {copied ? "Link copied" : "Share"}
    </button>
  );
}

type LogMode = "eat" | "buy" | "both";

const METHODS: { value: PaymentMethod; label: string }[] = [
  { value: "meal_plan", label: "Residence meal plan" },
  { value: "flex", label: "Flex" },
  { value: "topup", label: "Basic top-up" },
  { value: "commuter", label: "Mac Express (commuter)" },
  { value: "card", label: "Debit / credit" },
  { value: "cash", label: "Cash" },
];

/** Pick the diary meal from the dish's meal period, or from the time of day for all-day items. */
function defaultMeal(periods: MenuItem["mealPeriods"]): string {
  if (periods.length === 1 && periods[0] !== "all_day" && periods[0] !== "late_night") return periods[0];
  const h = new Date().getHours();
  return h < 11 ? "breakfast" : h < 16 ? "lunch" : h < 21 ? "dinner" : "snack";
}

function nowLocalInput(): string {
  const d = new Date();
  d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
  return d.toISOString().slice(0, 16);
}

export function LogButton({ item }: { item: MenuItem }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button onClick={() => setOpen(true)} size="sm">
        <NotebookPen className="h-4 w-4" aria-hidden /> Log
      </Button>
      {open && <LogDialog item={item} onClose={() => setOpen(false)} />}
    </>
  );
}

function LogDialog({ item, onClose }: { item: MenuItem; onClose: () => void }) {
  const store = useStore();
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const defaultMethod: PaymentMethod =
    store.budget?.planType === "residence" ? "meal_plan" : store.budget?.planType === "commuter" ? "commuter" : "card";
  const [mode, setMode] = useState<LogMode>("both");
  const [servings, setServings] = useState(1);
  const [qty, setQty] = useState(1);
  const [meal, setMeal] = useState(() => defaultMeal(item.mealPeriods));
  const [method, setMethod] = useState<PaymentMethod>(defaultMethod);
  const [taxable, setTaxable] = useState(true);
  const [initialAt] = useState(nowLocalInput);
  const [at, setAt] = useState(initialAt);
  const [done, setDone] = useState<string | null>(null);
  const nutritionOff = !store.prefs.nutritionEnabled;
  const effectiveMode: LogMode = nutritionOff ? "buy" : mode;
  const noPrice = item.priceCents == null;

  useEffect(() => {
    const d = ref.current;
    d?.showModal();
    return () => d?.close();
  }, []);

  function submit() {
    // Keep the exact time when the user did not change it, so ordering against balance updates is precise.
    const iso = at === initialAt ? new Date().toISOString() : new Date(at).toISOString();
    const date = at.slice(0, 10) || campusToday();
    const ref = { foodId: item.id, name: item.name, locationSlug: item.locationSlug, locationName: item.locationName };
    setStore((s) => {
      const next = { ...s };
      if (effectiveMode !== "buy") {
        next.diary = [
          ...s.diary,
          {
            ...ref,
            id: uid(),
            date,
            meal,
            servings,
            perServing: item.nutrition,
            nutrition: scaleNutrition(item.nutrition, servings),
            source: "campus",
            loggedAt: new Date().toISOString(),
          },
        ];
      }
      if (effectiveMode !== "eat" && item.priceCents != null) {
        const tx = buildTransaction({
          id: uid(),
          at: iso,
          items: [{ ...ref, priceCents: item.priceCents, qty }],
          method,
          taxable,
          balances: currentBalances(s),
          locationSlug: item.locationSlug,
          locationName: item.locationName,
          planType: s.budget?.planType,
        });
        next.transactions = [...s.transactions, tx];
      }
      return next;
    });
    setDone(effectiveMode === "eat" ? "Added to your food diary." : effectiveMode === "buy" ? "Purchase recorded." : "Added to your diary and recorded the purchase.");
  }

  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      onClose={onClose}
      onClick={(e) => e.target === ref.current && onClose()}
      className="m-auto w-[min(32rem,calc(100vw-2rem))] rounded-2xl border border-border bg-surface p-0 text-text backdrop:bg-black/50"
    >
      <div className="flex items-center justify-between border-b border-border px-5 py-4">
        <h2 id={titleId} className="font-display text-lg font-bold">
          Log {item.name}
        </h2>
        <button type="button" onClick={onClose} aria-label="Close" className="rounded-full p-1 text-muted hover:bg-surface-2">
          <X className="h-5 w-5" />
        </button>
      </div>
      {done ? (
        <div className="space-y-4 p-5">
          <Notice title="Saved on this device">{done}</Notice>
          <div className="flex gap-2">
            <Link href="/tracker" className={buttonClass("primary", "sm")}>
              Open tracker
            </Link>
            <Button variant="secondary" size="sm" onClick={onClose}>
              Done
            </Button>
          </div>
        </div>
      ) : (
        <form
          className="space-y-4 p-5"
          onSubmit={(e) => {
            e.preventDefault();
            submit();
          }}
        >
          {!nutritionOff && (
            <fieldset>
              <legend className="mb-2 text-sm font-semibold">What do you want to record?</legend>
              <div className="grid grid-cols-3 gap-2">
                {(
                  [
                    ["both", "Bought & ate"],
                    ["eat", "Ate it"],
                    ["buy", "Bought it"],
                  ] as const
                ).map(([v, l]) => (
                  <label key={v} className={cn("cursor-pointer rounded-xl border px-3 py-2 text-center text-sm", mode === v ? "border-primary bg-primary-soft font-semibold text-primary" : "border-border")}>
                    <input type="radio" name="mode" value={v} checked={mode === v} onChange={() => setMode(v)} className="sr-only" />
                    {l}
                  </label>
                ))}
              </div>
              <p className="mt-1 text-xs text-muted">Purchases and meals are tracked separately; buying something doesn&apos;t mean you ate it yet.</p>
            </fieldset>
          )}

          <label className="block text-sm">
            <span className="font-semibold">Date &amp; time</span>
            <input type="datetime-local" value={at} onChange={(e) => setAt(e.target.value)} className="mt-1 h-11 w-full rounded-xl border border-border bg-bg px-3" required />
          </label>

          {effectiveMode !== "buy" && (
            <div className="grid grid-cols-2 gap-3">
              <label className="block text-sm">
                <span className="font-semibold">Meal</span>
                <select value={meal} onChange={(e) => setMeal(e.target.value)} className="mt-1 h-11 w-full rounded-xl border border-border bg-bg px-3">
                  <option value="breakfast">Breakfast</option>
                  <option value="lunch">Lunch</option>
                  <option value="dinner">Dinner</option>
                  <option value="snack">Snack</option>
                </select>
              </label>
              <label className="block text-sm">
                <span className="font-semibold">Servings eaten</span>
                <input type="number" min={0.25} max={10} step={0.25} value={servings} onChange={(e) => setServings(Math.max(0.25, Number(e.target.value) || 1))} className="mt-1 h-11 w-full rounded-xl border border-border bg-bg px-3" />
              </label>
            </div>
          )}

          {effectiveMode !== "eat" && (
            <>
              {noPrice ? (
                <Notice tone="warning">This item has no official price, so a purchase can&apos;t be recorded automatically. Add it from the Tracker as a custom purchase.</Notice>
              ) : (
                <div className="grid grid-cols-2 gap-3">
                  <label className="block text-sm">
                    <span className="font-semibold">Paid with</span>
                    <select value={method} onChange={(e) => setMethod(e.target.value as PaymentMethod)} className="mt-1 h-11 w-full rounded-xl border border-border bg-bg px-3">
                      {METHODS.map((m) => (
                        <option key={m.value} value={m.value}>
                          {m.label}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="block text-sm">
                    <span className="font-semibold">Quantity</span>
                    <input type="number" min={1} max={20} value={qty} onChange={(e) => setQty(Math.max(1, Math.floor(Number(e.target.value) || 1)))} className="mt-1 h-11 w-full rounded-xl border border-border bg-bg px-3" />
                  </label>
                  {method !== "meal_plan" && method !== "topup" && (
                    <label className="col-span-2 flex items-center gap-2 text-sm">
                      <input type="checkbox" checked={taxable} onChange={(e) => setTaxable(e.target.checked)} className="h-4 w-4 accent-[var(--primary)]" />
                      Add estimated 13% HST (uncheck if your receipt shows no tax)
                    </label>
                  )}
                  <p className="col-span-2 text-sm text-muted">
                    Listed price: <strong className="text-text">{formatCents(item.priceCents! * qty)}</strong>
                    {method === "meal_plan" && <> · <strong className="text-gold">{formatCents(mealPlanCharge(item.priceCents! * qty))}</strong> off your TouchNet balance, no tax</>}
                  </p>
                </div>
              )}
              {!store.budget && <p className="text-xs text-muted">Tip: set up your meal plan in the Tracker so purchases update your balance.</p>}
            </>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <Button variant="ghost" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" disabled={effectiveMode === "buy" && noPrice}>
              Save
            </Button>
          </div>
        </form>
      )}
    </dialog>
  );
}
