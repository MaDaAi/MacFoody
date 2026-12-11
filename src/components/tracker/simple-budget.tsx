"use client";

import { ChevronDown, Plus, RefreshCw, Trash2, Utensils } from "lucide-react";
import Link from "next/link";
import { useState } from "react";

import type { PaymentMethod } from "@/lib/budget";
import { cn } from "@/lib/cn";
import { formatCents, parseDollars } from "@/lib/money";
import { APARTMENT_RESIDENCES, POLICY_2026_27, findPlan, plannerTargetCents, weekEnding } from "@/lib/policies";
import { setStore, uid, useStore, type BudgetSetup, type Store } from "@/lib/store";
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
  const [planCode, setPlanCode] = useState<string | null>(null);
  const [balance, setBalance] = useState("");
  const [end, setEnd] = useState(POLICY_2026_27.plannerEnd);
  const [weekendsOff, setWeekendsOff] = useState(false);
  const cents = parseDollars(balance);
  const copy = PLAN_COPY[planType];
  const isRes = planType === "residence";
  const totalSteps = isRes ? 3 : 2;
  const balanceStep = isRes ? 2 : 1;
  const plan = findPlan(planCode);
  const target = plan ? plannerTargetCents(plan, campusToday()) : null;

  function save() {
    if (cents == null || cents < 0) return;
    const now = new Date().toISOString();
    setStore((s) => ({
      ...s,
      budget: {
        planType,
        planCode: isRes ? planCode : null,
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
      <p className="text-xs font-semibold uppercase tracking-wide text-gold">
        Step {step + 1} of {totalSteps}
      </p>
      {step === 1 && isRes ? (
        <div>
          <h2 className="mt-1 font-display text-2xl font-bold">Which meal plan do you have?</h2>
          <p className="mt-1 text-sm text-muted">It&apos;s on your residence or MacCard account. If you didn&apos;t pick one, you were given plan C.</p>
          {(["traditional", "apartment"] as const).map((group) => (
            <div key={group} className="mt-4">
              <p className="text-sm font-semibold">{group === "traditional" ? "Traditional" : "Apartment-style"}</p>
              <p className="text-xs text-muted">
                {group === "traditional" ? "Any residence" : `Only ${APARTMENT_RESIDENCES.join(", ")}`}
              </p>
              <div className="mt-2 grid grid-cols-4 gap-2">
                {POLICY_2026_27.plans
                  .filter((p) => p.group === group)
                  .map((p) => (
                    <button
                      key={p.code}
                      type="button"
                      onClick={() => {
                        setPlanCode(p.code);
                        setStep(2);
                      }}
                      className="rounded-xl border border-border bg-surface px-2 py-3 text-center hover:border-primary hover:bg-primary-soft"
                    >
                      <span className="block font-display text-xl font-bold">{p.code.split(" ")[1]}</span>
                      <span className="text-[11px] text-muted">{formatCents(p.basicCents, { compact: true })}</span>
                    </button>
                  ))}
              </div>
            </div>
          ))}
          <div className="mt-5 flex items-center justify-between gap-2">
            <Button variant="ghost" onClick={() => setStep(0)}>
              Back
            </Button>
            <Button
              variant="secondary"
              onClick={() => {
                setPlanCode(null);
                setStep(2);
              }}
            >
              Not sure / 4-month plan
            </Button>
          </div>
        </div>
      ) : step === 0 ? (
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
            {plan && target != null && (
              <span className="mt-2 block rounded-xl bg-accent-soft px-3 py-2 text-sm">
                The official {plan.code} planner says you should be at about <strong className="text-gold">{formatCents(target)}</strong> today.
              </span>
            )}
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
            <Button variant="ghost" onClick={() => setStep(balanceStep - 1)}>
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

      {isRes && <PlannerCard setup={setup} balance={balance} today={today} />}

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

/** "Where you should be" from the official residence budget planner. */
function PlannerCard({ setup, balance, today }: { setup: BudgetSetup; balance: number; today: string }) {
  const plan = findPlan(setup.planCode);
  if (!plan) {
    return (
      <Card className="p-5">
        <h2 className="font-display text-lg font-bold">Compare with the official planner</h2>
        <p className="mt-1 text-sm text-muted">Pick your plan to see the balance Hospitality Services says you should have each week.</p>
        <PlanPicker />
      </Card>
    );
  }
  const target = plannerTargetCents(plan, today);
  if (target == null) {
    return (
      <Card className="p-5 text-sm text-muted">
        The official {plan.code} planner runs {POLICY_2026_27.plannerStart} to {POLICY_2026_27.plannerEnd}, so there&apos;s no target for today.
      </Card>
    );
  }
  const sunday = weekEnding(today);
  const weekTarget = plannerTargetCents(plan, sunday) ?? 0;
  const diff = balance - target;
  const ahead = diff >= 0;
  const close = Math.abs(diff) < 1000;
  const upcoming = Array.from({ length: 6 }, (_, i) => {
    const d = new Date(`${sunday}T12:00:00Z`);
    d.setUTCDate(d.getUTCDate() + 7 * i);
    const iso = d.toISOString().slice(0, 10);
    return { date: iso, cents: plannerTargetCents(plan, iso) };
  }).filter((w) => w.cents != null);

  return (
    <Card className="p-5">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-gold">Official planner · {plan.code}</p>
          <h2 className="mt-1 font-display text-lg font-bold">You should be at about {formatCents(target)} today</h2>
        </div>
        <span
          className={cn(
            "rounded-full px-3 py-1 text-sm font-bold",
            close ? "bg-success-soft text-success" : ahead ? "bg-accent-soft text-gold" : "bg-danger-soft text-danger",
          )}
        >
          {close ? "Right on track" : ahead ? `${formatCents(diff)} ahead` : `${formatCents(-diff)} behind`}
        </span>
      </div>
      <p className="mt-2 text-sm text-muted">
        {close
          ? "Your TouchNet balance matches the planner."
          : ahead
            ? "You have more left than the planner expects, so you can treat yourself a bit. Remember unused Overhead disappears after the Winter term."
            : "You've spent faster than the planner. Slowing down a little now keeps you from running short in April."}{" "}
        Aim for <strong className="text-text">{formatCents(weekTarget)}</strong> by {formatDateLabel(sunday, today)}.
      </p>
      <details className="mt-3 text-sm">
        <summary className="cursor-pointer font-semibold text-primary">Next few weeks</summary>
        <table className="mt-2 w-full">
          <tbody>
            {upcoming.map((w) => (
              <tr key={w.date} className="border-t border-border">
                <td className="py-1.5 text-muted">Week ending {formatDateLabel(w.date, today)}</td>
                <td className="py-1.5 text-right font-semibold tabular-nums">{formatCents(w.cents)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <p className="mt-2 text-xs text-muted">
          Calculated the same way as the{" "}
          <a href="https://hospitality.mcmaster.ca/meal-plans-and-cards/meal-plans/residence-meal-plans/" target="_blank" rel="noopener noreferrer" className="underline">
            Hospitality Services planner
          </a>{" "}
          (an even spend over 238 days, Aug 23 – Apr 18).
        </p>
      </details>
      <PlanPicker compact />
    </Card>
  );
}

function PlanPicker({ compact = false }: { compact?: boolean }) {
  const setup = useStoreBudget();
  return (
    <label className={cn("block text-sm", compact ? "mt-3" : "mt-3")}>
      <span className={cn(compact ? "text-xs text-muted" : "font-semibold")}>{compact ? "Wrong plan? " : "My plan"}</span>
      <select
        value={setup?.planCode ?? ""}
        onChange={(e) => setStore((s) => ({ ...s, budget: s.budget ? { ...s.budget, planCode: e.target.value || null } : s.budget }))}
        className={cn("rounded-lg border border-border bg-bg px-2", compact ? "ml-1 h-8 text-xs" : "mt-1 h-10 w-full")}
      >
        <option value="">Not sure / 4-month plan</option>
        {POLICY_2026_27.plans.map((p) => (
          <option key={p.code} value={p.code}>
            {p.code.replace("Trad", "Traditional").replace("Apt", "Apartment")}
          </option>
        ))}
      </select>
    </label>
  );
}

function useStoreBudget() {
  return useStore().budget;
}
