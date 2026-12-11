"use client";

import { ChevronDown, Plus, RefreshCw, Trash2, Utensils } from "lucide-react";
import Link from "next/link";
import { useState } from "react";

import type { PaymentMethod } from "@/lib/budget";
import { cn } from "@/lib/cn";
import { formatCents, parseDollars } from "@/lib/money";
import { POLICY_2026_27 } from "@/lib/policies";
import { setStore, uid, type BudgetSetup, type Store } from "@/lib/store";
import { campusDateOf, campusToday, formatDateLabel } from "@/lib/time";
import { buildTransaction, currentBalances, remainingToday, trackerForecast } from "@/lib/tracker";
import { LOCATIONS } from "@/lib/locations";
import { Button, Card, Notice } from "../ui";
import { FoodSupport } from "./budget-dashboard";

type PlanType = BudgetSetup["planType"];

const PLAN_COPY: Record<PlanType, { title: string; hint: string; balanceLabel: string; balanceHint: string }> = {
  residence: {
    title: "Residence meal plan",
    hint: "You live in res and pay with your MacCard",
    balanceLabel: "Your balance on TouchNet 360",
    balanceHint: "Enter the number TouchNet shows. That's your half of the plan; the other half (Overhead) is hidden and pays the rest of each meal.",
  },
  commuter: {
    title: "Mac Express (commuter)",
    hint: "A prepaid balance on your MacCard",
    balanceLabel: "Your Mac Express balance",
    balanceHint: "The balance shown on TouchNet 360.",
  },
  custom: {
    title: "Card or cash",
    hint: "No meal plan, just a food budget",
    balanceLabel: "How much do you want to spend on food?",
    balanceHint: "Your total food budget until the end date.",
  },
};

/** Card dollars = what the student sees on TouchNet. For res plans that's half the food value. */
function toCard(planType: PlanType, foodCents: number) {
  return planType === "residence" ? Math.floor(foodCents / 2) : foodCents;
}

function cardBalance(setup: BudgetSetup, store: Store): number {
  const b = currentBalances(store);
  if (setup.planType === "residence") return Math.max(0, (b.basic ?? 0) + (b.topup ?? 0));
  if (setup.planType === "commuter") return Math.max(0, b.commuter ?? 0);
  return Math.max(0, b.custom ?? 0);
}

function balancesFor(planType: PlanType, cents: number, flex: number) {
  // On a residence plan, Overhead mirrors the visible Basic balance.
  if (planType === "residence") return { basic: cents, overhead: cents, flex };
  if (planType === "commuter") return { commuter: cents, flex };
  return { custom: cents, flex };
}

export function QuickSetup({ onAdvanced }: { onAdvanced: () => void }) {
  const [step, setStep] = useState(0);
  const [planType, setPlanType] = useState<PlanType>("residence");
  const [balance, setBalance] = useState("");
  const [end, setEnd] = useState(POLICY_2026_27.plannerEnd);
  const [weekendsOff, setWeekendsOff] = useState(false);
  const cents = parseDollars(balance);
  const copy = PLAN_COPY[planType];

  function save() {
    if (cents == null || cents < 0) return;
    const now = new Date().toISOString();
    setStore((s) => ({
      ...s,
      budget: {
        planType,
        planCode: null,
        balances: balancesFor(planType, cents, 0),
        balancesAsOf: now,
        schedule: { start: campusToday(), end, excludedWeekdays: weekendsOff ? [0, 6] : [], awayDates: [], awayRanges: [] },
        reserveCents: 0,
        savingsGoalCents: 0,
        mode: "last_semester",
        weeklyBudgetCents: null,
        customBudgetCents: planType === "custom" ? cents : null,
      },
    }));
  }

  return (
    <Card className="mx-auto max-w-xl p-6">
      <p className="text-xs font-semibold uppercase tracking-wide text-gold">Step {step + 1} of 2</p>
      {step === 0 ? (
        <>
          <h2 className="mt-1 font-display text-2xl font-bold">How do you pay for food?</h2>
          <div className="mt-4 grid gap-2">
            {(Object.keys(PLAN_COPY) as PlanType[]).map((p) => (
              <button
                key={p}
                type="button"
                onClick={() => {
                  setPlanType(p);
                  setStep(1);
                }}
                className="flex items-center justify-between rounded-2xl border border-border bg-surface p-4 text-left hover:border-primary hover:bg-primary-soft"
              >
                <span>
                  <span className="block font-semibold">{PLAN_COPY[p].title}</span>
                  <span className="text-sm text-muted">{PLAN_COPY[p].hint}</span>
                </span>
                <ChevronDown className="h-5 w-5 -rotate-90 text-muted" aria-hidden />
              </button>
            ))}
          </div>
        </>
      ) : (
        <form
          className="mt-1 space-y-5"
          onSubmit={(e) => {
            e.preventDefault();
            save();
          }}
        >
          <label className="block">
            <span className="font-display text-2xl font-bold">{copy.balanceLabel}</span>
            <div className="relative mt-3">
              <span className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-2xl font-bold text-muted">$</span>
              <input
                autoFocus
                inputMode="decimal"
                aria-label={copy.balanceLabel}
                value={balance}
                onChange={(e) => setBalance(e.target.value)}
                placeholder="0.00"
                className="h-16 w-full rounded-2xl border-2 border-border bg-bg pl-10 pr-4 font-display text-3xl font-bold tabular-nums focus:border-primary focus:outline-none"
              />
            </div>
            <span className="mt-2 block text-sm text-muted">{copy.balanceHint}</span>
          </label>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="block text-sm">
              <span className="font-semibold">Make it last until</span>
              <input type="date" value={end} onChange={(e) => setEnd(e.target.value)} className="mt-1 h-11 w-full rounded-xl border border-border bg-bg px-3" required />
            </label>
            <label className="flex items-center gap-3 rounded-xl border border-border px-3 text-sm sm:mt-6">
              <input type="checkbox" checked={weekendsOff} onChange={(e) => setWeekendsOff(e.target.checked)} className="h-5 w-5 accent-[var(--primary)]" />
              I&apos;m usually away on weekends
            </label>
          </div>
          <div className="flex items-center justify-between gap-2">
            <Button variant="ghost" onClick={() => setStep(0)}>
              Back
            </Button>
            <Button type="submit" disabled={cents == null} className="px-6">
              Start tracking
            </Button>
          </div>
        </form>
      )}
      <p className="mt-6 border-t border-border pt-4 text-xs text-muted">
        Stored only on this device. MacFoody never connects to TouchNet or your MacCard.{" "}
        <button type="button" onClick={onAdvanced} className="font-semibold text-primary underline">
          Advanced setup
        </button>
      </p>
    </Card>
  );
}

export function SimpleBudget({ store, onAdvanced }: { store: Store; onAdvanced: () => void }) {
  const setup = store.budget!;
  const today = campusToday();
  const isRes = setup.planType === "residence";
  const f = trackerForecast(store, today)!;
  const leftFood = remainingToday(store, today) ?? 0;
  const dailyCard = toCard(setup.planType, f.dailyCents);
  const leftCard = toCard(setup.planType, leftFood);
  const spentCard = Math.max(0, dailyCard - leftCard);
  const balance = cardBalance(setup, store);
  const pct = dailyCard > 0 ? Math.min(100, (spentCard / dailyCard) * 100) : 100;
  const avgCard = f.avgDailyCents != null ? toCard(setup.planType, f.avgDailyCents) : null;

  const [amount, setAmount] = useState("");
  const [loc, setLoc] = useState("");
  const [checking, setChecking] = useState(false);
  const [actual, setActual] = useState("");
  const amountCents = parseDollars(amount);

  const method: PaymentMethod = isRes ? "meal_plan" : setup.planType === "commuter" ? "commuter" : "card";

  function addSpend() {
    if (amountCents == null || amountCents <= 0) return;
    const location = LOCATIONS.find((l) => l.slug === loc);
    setStore((s) => {
      // On a res plan the TouchNet amount is half the menu price.
      const listed = isRes ? amountCents * 2 : amountCents;
      const tx = buildTransaction({
        id: uid(),
        at: new Date().toISOString(),
        items: [{ name: location ? `Purchase at ${location.name}` : "Food purchase", priceCents: listed, qty: 1 }],
        method,
        taxable: false,
        balances: currentBalances(s),
        locationSlug: location?.slug,
        locationName: location?.name,
        planType: s.budget?.planType,
      });
      return { ...s, transactions: [...s.transactions, tx] };
    });
    setAmount("");
  }

  const recent = [...store.transactions].sort((a, b) => b.at.localeCompare(a.at)).slice(0, 6);
  const cardOf = (t: Store["transactions"][number]) => (t.method === "meal_plan" ? (t.allocation.deductions.basic ?? 0) : t.allocation.totalCents);

  return (
    <div className="space-y-5">
      <section className="relative overflow-hidden rounded-[1.6rem] bg-[linear-gradient(135deg,#7a003c_0%,#5c002d_60%,#3f001f_100%)] p-6 text-white shadow-card">
        <div className="pointer-events-none absolute -right-16 -top-20 h-56 w-56 rounded-full bg-[#fdbf57]/20 blur-3xl" aria-hidden />
        <p className="text-sm font-semibold text-[#fdbf57]">{f.status === "ended" ? "Your budget period has ended" : "You can still spend today"}</p>
        <p className="mt-1 font-display text-5xl font-extrabold tabular-nums">{formatCents(Math.max(0, leftCard))}</p>
        <p className="mt-1 text-sm text-white/80">
          {leftCard < 0
            ? `${formatCents(-leftCard)} over today's ${formatCents(dailyCard)}`
            : `of ${formatCents(dailyCard)} a day${isRes ? ` · that's ${formatCents(Math.max(0, leftFood))} of food at menu prices` : ""}`}
        </p>
        <div className="mt-4 h-2.5 overflow-hidden rounded-full bg-white/20" role="progressbar" aria-label="Spent today" aria-valuenow={Math.round(pct)} aria-valuemin={0} aria-valuemax={100}>
          <div className={cn("h-full rounded-full", leftCard < 0 ? "bg-red-300" : "bg-[#fdbf57]")} style={{ width: `${pct}%` }} />
        </div>
        <div className="mt-4 flex flex-wrap gap-x-6 gap-y-1 text-sm">
          <span>
            <span className="text-white/70">{isRes ? "TouchNet balance " : "Balance "}</span>
            <strong className="tabular-nums">{formatCents(balance)}</strong>
          </span>
          <span>
            <span className="text-white/70">Days left </span>
            <strong>{f.remainingDays}</strong>
          </span>
          <span>
            <span className="text-white/70">Until </span>
            <strong>{formatDateLabel(setup.schedule.end, today)}</strong>
          </span>
        </div>
      </section>

      {f.runOutDate ? (
        <Notice tone="warning" title={`At your current pace you'll run out around ${formatDateLabel(f.runOutDate, today)}`}>
          You&apos;ve averaged {formatCents(avgCard ?? 0)} a day. Aim for {formatCents(dailyCard)} to make it to {formatDateLabel(setup.schedule.end, today)}. Please don&apos;t skip meals; cheaper mains and combos add up.
        </Notice>
      ) : avgCard != null && f.status === "under" ? (
        <Notice title="You're on track">You&apos;re averaging {formatCents(avgCard)} a day, under your {formatCents(dailyCard)} budget, so you&apos;ll likely have money left over.</Notice>
      ) : null}
      {f.warnings.some((w) => w.includes("daily budget is low")) && <FoodSupport />}

      <Card className="p-5">
        <h2 className="font-display text-lg font-bold">Spent something?</h2>
        <p className="text-sm text-muted">{isRes ? "Enter the amount TouchNet took off your balance." : "Enter what you paid."}</p>
        <form
          className="mt-3 flex flex-wrap gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            addSpend();
          }}
        >
          <div className="relative min-w-32 flex-1">
            <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 font-bold text-muted">$</span>
            <input inputMode="decimal" aria-label="Amount spent" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="4.50" className="h-12 w-full rounded-xl border border-border bg-bg pl-7 pr-3 text-lg font-semibold tabular-nums" />
          </div>
          <select aria-label="Where (optional)" value={loc} onChange={(e) => setLoc(e.target.value)} className="h-12 min-w-36 flex-1 rounded-xl border border-border bg-bg px-3 text-sm">
            <option value="">Where? (optional)</option>
            {LOCATIONS.filter((l) => !l.offCampus).map((l) => (
              <option key={l.slug} value={l.slug}>
                {l.name}
              </option>
            ))}
          </select>
          <Button type="submit" className="h-12 px-5" disabled={amountCents == null || amountCents <= 0}>
            <Plus className="h-5 w-5" aria-hidden /> Add
          </Button>
        </form>
        <Link href="/search" className="mt-3 inline-flex items-center gap-1.5 text-sm font-semibold text-primary hover:underline">
          <Utensils className="h-4 w-4" aria-hidden /> Or pick a dish from today&apos;s menu and tap Log
        </Link>
      </Card>

      <Card className="p-5">
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-display text-lg font-bold">Recent</h2>
          <Button variant="ghost" size="sm" onClick={() => setChecking((c) => !c)}>
            <RefreshCw className="h-4 w-4" aria-hidden /> Fix my balance
          </Button>
        </div>
        {checking && (
          <form
            className="mt-3 flex flex-wrap items-end gap-2 rounded-xl bg-surface-2 p-3"
            onSubmit={(e) => {
              e.preventDefault();
              const c = parseDollars(actual);
              if (c == null || c < 0) return;
              setStore((s) => ({ ...s, budget: { ...s.budget!, balances: { ...balancesFor(s.budget!.planType, c, currentBalances(s).flex ?? 0) }, balancesAsOf: new Date().toISOString() } }));
              setChecking(false);
              setActual("");
            }}
          >
            <label className="min-w-40 flex-1 text-sm">
              <span className="font-semibold">{isRes ? "What TouchNet shows right now" : "Your real balance right now"}</span>
              <input inputMode="decimal" value={actual} onChange={(e) => setActual(e.target.value)} placeholder={(balance / 100).toFixed(2)} className="mt-1 h-11 w-full rounded-xl border border-border bg-bg px-3" />
            </label>
            <Button type="submit">Update</Button>
          </form>
        )}
        {recent.length === 0 ? (
          <p className="mt-2 text-sm text-muted">Nothing yet. Add what you spend and the daily number updates.</p>
        ) : (
          <ul className="mt-2 divide-y divide-border">
            {recent.map((t) => (
              <li key={t.id} className="flex items-center gap-3 py-2.5 text-sm">
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-semibold">{t.items.map((i) => i.name).join(", ")}</span>
                  <span className="text-xs text-muted">{formatDateLabel(campusDateOf(t.at), today)}</span>
                </span>
                <span className="font-display font-bold tabular-nums">−{formatCents(cardOf(t))}</span>
                <button type="button" aria-label="Delete" onClick={() => setStore((s) => ({ ...s, transactions: s.transactions.filter((x) => x.id !== t.id) }))} className="text-muted hover:text-danger">
                  <Trash2 className="h-4 w-4" />
                </button>
              </li>
            ))}
          </ul>
        )}
      </Card>

      {isRes && (
        <details className="rounded-2xl border border-border bg-surface p-4 text-sm shadow-card">
          <summary className="cursor-pointer font-semibold">Why does TouchNet only show half?</summary>
          <p className="mt-2 text-muted">
            A residence meal plan is split into two equal buckets. <strong className="text-text">Basic</strong> is what TouchNet shows. <strong className="text-text">Overhead</strong> is hidden and covers dining-hall costs. Every
            purchase takes half the menu price from each, so an $8.99 meal takes $4.50 off your TouchNet balance. Basic purchases are also tax-free. Unused Overhead disappears after the Winter term, so it pays to actually use your plan.
          </p>
          <a href={POLICY_2026_27.sourceUrl} target="_blank" rel="noopener noreferrer" className="mt-2 inline-block font-semibold text-primary underline">
            Official meal plan policy
          </a>
        </details>
      )}

      <button type="button" onClick={onAdvanced} className="text-sm font-semibold text-muted underline-offset-2 hover:text-text hover:underline">
        Details, charts and advanced settings
      </button>
    </div>
  );
}
