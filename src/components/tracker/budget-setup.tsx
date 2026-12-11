"use client";

import { Plus, Trash2 } from "lucide-react";
import { useState } from "react";

import type { Balances, BudgetMode } from "@/lib/budget";
import { formatCents, parseDollars } from "@/lib/money";
import { POLICY_2026_27, startingBalances } from "@/lib/policies";
import { setStore, type BudgetSetup } from "@/lib/store";
import { campusToday } from "@/lib/time";
import { Button, Card, Notice } from "../ui";

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

const MODES: [BudgetMode, string, string][] = [
  ["last_semester", "Make it last", "Spread my balance evenly to the end date."],
  ["expiring_first", "Use expiring funds first", "Make sure Overhead (which doesn't carry over) gets used."],
  ["save_amount", "Save an amount", "Set aside a savings goal and budget the rest."],
  ["minimize", "Spend less", "Show where I can trim without skipping meals."],
  ["weekly_fixed", "Fixed weekly budget", "Keep the same amount each week."],
  ["custom", "Custom", "I'll watch the numbers myself."],
];

function DollarInput({ label, value, onChange, hint }: { label: string; value: string; onChange: (v: string) => void; hint?: string }) {
  const invalid = value !== "" && parseDollars(value) == null;
  return (
    <label className="block text-sm">
      <span className="font-semibold">{label}</span>
      <div className="relative mt-1">
        <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted">$</span>
        <input inputMode="decimal" aria-label={label} value={value} onChange={(e) => onChange(e.target.value)} aria-invalid={invalid} className="h-11 w-full rounded-xl border border-border bg-bg pl-7 pr-3 aria-[invalid=true]:border-danger" placeholder="0.00" />
      </div>
      {hint && <span className="mt-1 block text-xs text-muted">{hint}</span>}
      {invalid && <span className="mt-1 block text-xs text-danger">Enter an amount like 1234.56</span>}
    </label>
  );
}

const toStr = (c: number | undefined | null) => (c == null ? "" : (c / 100).toFixed(2));

export function BudgetSetupForm({ existing, onDone }: { existing: BudgetSetup | null; onDone: () => void }) {
  const today = campusToday();
  const [planType, setPlanType] = useState<BudgetSetup["planType"]>(existing?.planType ?? "residence");
  const [planCode, setPlanCode] = useState(existing?.planCode ?? "");
  const b = existing?.balances ?? {};
  const [basic, setBasic] = useState(toStr(b.basic));
  const [overhead, setOverhead] = useState(toStr(b.overhead));
  const [flex, setFlex] = useState(toStr(b.flex));
  const [topup, setTopup] = useState(toStr(b.topup));
  const [commuter, setCommuter] = useState(toStr(b.commuter));
  const [custom, setCustom] = useState(toStr(existing?.customBudgetCents ?? b.custom));
  const [asOf, setAsOf] = useState(existing?.balancesAsOf ?? today);
  const [start, setStart] = useState(existing?.schedule.start ?? today);
  const [end, setEnd] = useState(existing?.schedule.end ?? POLICY_2026_27.plannerEnd);
  const [excluded, setExcluded] = useState<number[]>(existing?.schedule.excludedWeekdays ?? []);
  const [away, setAway] = useState(existing?.schedule.awayRanges ?? []);
  const [reserve, setReserve] = useState(toStr(existing?.reserveCents ?? 0));
  const [savings, setSavings] = useState(toStr(existing?.savingsGoalCents ?? 0));
  const [mode, setMode] = useState<BudgetMode>(existing?.mode ?? "last_semester");
  const [weekly, setWeekly] = useState(toStr(existing?.weeklyBudgetCents));
  const [error, setError] = useState<string | null>(null);

  function prefill(code: string) {
    setPlanCode(code);
    const plan = POLICY_2026_27.plans.find((p) => p.code === code);
    if (plan) {
      const s = startingBalances(plan);
      setBasic(toStr(s.basic));
      setOverhead(toStr(s.overhead));
      setAsOf(POLICY_2026_27.plannerStart);
      setStart(POLICY_2026_27.plannerStart);
      setEnd(POLICY_2026_27.plannerEnd);
    }
  }

  function save() {
    const n = (v: string) => (v.trim() === "" ? 0 : parseDollars(v));
    const fields = { basic, overhead, flex, topup, commuter, custom, reserve, savings };
    for (const [k, v] of Object.entries(fields)) {
      const c = n(v);
      if (c == null || c < 0) {
        setError(`Check the ${k} amount.`);
        return;
      }
    }
    if (end < start) {
      setError("The end date must be after the start date.");
      return;
    }
    const balances: Balances =
      planType === "residence"
        ? { basic: n(basic)!, overhead: n(overhead)!, flex: n(flex)!, topup: n(topup)! }
        : planType === "commuter"
          ? { commuter: n(commuter)!, flex: n(flex)! }
          : { custom: n(custom)!, flex: n(flex)! };
    const setup: BudgetSetup = {
      planType,
      planCode: planType === "residence" ? planCode || null : null,
      balances,
      balancesAsOf: asOf,
      schedule: { start, end, excludedWeekdays: excluded, awayDates: [], awayRanges: away.filter((r) => r.from && r.to && r.to >= r.from) },
      reserveCents: n(reserve)!,
      savingsGoalCents: n(savings)!,
      mode,
      weeklyBudgetCents: mode === "weekly_fixed" ? n(weekly) : null,
      customBudgetCents: planType === "custom" ? n(custom) : null,
    };
    setStore((s) => ({ ...s, budget: setup }));
    onDone();
  }

  return (
    <Card className="p-5">
      <form
        className="space-y-6"
        onSubmit={(e) => {
          e.preventDefault();
          save();
        }}
      >
        <fieldset>
          <legend className="mb-2 font-display text-lg font-bold">How do you pay for food?</legend>
          <div className="grid gap-2 sm:grid-cols-3">
            {(
              [
                ["residence", "Residence meal plan", "Basic + Overhead, optional Flex"],
                ["commuter", "Commuter / Mac Express", "A declining balance"],
                ["custom", "My own budget", "Card or cash"],
              ] as const
            ).map(([v, t, d]) => (
              <label key={v} className={`cursor-pointer rounded-xl border p-3 text-sm ${planType === v ? "border-primary bg-primary-soft" : "border-border"}`}>
                <input type="radio" name="plan" className="sr-only" checked={planType === v} onChange={() => setPlanType(v)} />
                <span className="block font-semibold">{t}</span>
                <span className="text-xs text-muted">{d}</span>
              </label>
            ))}
          </div>
        </fieldset>

        {planType === "residence" && (
          <div className="space-y-4">
            <label className="block text-sm">
              <span className="font-semibold">Your 2026–27 plan (optional, pre-fills starting balances)</span>
              <select value={planCode} onChange={(e) => prefill(e.target.value)} className="mt-1 h-11 w-full rounded-xl border border-border bg-bg px-3">
                <option value="">I&apos;ll enter my current balances</option>
                {POLICY_2026_27.plans.map((p) => (
                  <option key={p.code} value={p.code}>
                    {p.code}: {formatCents(p.basicCents, { compact: true })} BASIC account
                  </option>
                ))}
              </select>
            </label>
            <Notice>
              For the most accurate forecast, enter the <strong>current</strong> balances shown on the MacCard account site and set the date to today. MacFoody never connects to your MacCard account.
            </Notice>
            <div className="grid gap-3 sm:grid-cols-2">
              <DollarInput label="Basic balance" value={basic} onChange={setBasic} hint="Each purchase takes 50% from here…" />
              <DollarInput label="Overhead balance" value={overhead} onChange={setOverhead} hint="…and 50% from here. Doesn't carry forward." />
              <DollarInput label="Flex balance" value={flex} onChange={setFlex} hint="Refundable. Off-campus, vending, printing." />
              <DollarInput label="Basic top-up balance" value={topup} onChange={setTopup} hint="Leave at 0 if you haven't added funds." />
            </div>
          </div>
        )}
        {planType === "commuter" && (
          <div className="grid gap-3 sm:grid-cols-2">
            <DollarInput label="Mac Express balance" value={commuter} onChange={setCommuter} />
            <DollarInput label="Flex balance" value={flex} onChange={setFlex} />
          </div>
        )}
        {planType === "custom" && (
          <div className="grid gap-3 sm:grid-cols-2">
            <DollarInput label="Food budget for the period" value={custom} onChange={setCustom} />
          </div>
        )}

        <div className="grid gap-3 sm:grid-cols-3">
          <label className="block text-sm">
            <span className="font-semibold">Balances as of</span>
            <input type="date" value={asOf} onChange={(e) => setAsOf(e.target.value)} className="mt-1 h-11 w-full rounded-xl border border-border bg-bg px-3" required />
          </label>
          <label className="block text-sm">
            <span className="font-semibold">Budget from</span>
            <input type="date" value={start} onChange={(e) => setStart(e.target.value)} className="mt-1 h-11 w-full rounded-xl border border-border bg-bg px-3" required />
          </label>
          <label className="block text-sm">
            <span className="font-semibold">Until</span>
            <input type="date" value={end} onChange={(e) => setEnd(e.target.value)} className="mt-1 h-11 w-full rounded-xl border border-border bg-bg px-3" required />
            <span className="mt-1 block text-xs text-muted">The official planner ends {POLICY_2026_27.plannerEnd}.</span>
          </label>
        </div>

        <fieldset>
          <legend className="mb-2 text-sm font-semibold">Days you don&apos;t buy food on campus</legend>
          <div className="flex flex-wrap gap-2">
            {WEEKDAYS.map((d, i) => (
              <button key={d} type="button" aria-pressed={excluded.includes(i)} onClick={() => setExcluded((x) => (x.includes(i) ? x.filter((y) => y !== i) : [...x, i]))} className={`rounded-full border px-3 py-1.5 text-sm ${excluded.includes(i) ? "border-primary bg-primary-soft font-semibold text-primary" : "border-border"}`}>
                {d}
              </button>
            ))}
          </div>
          <div className="mt-3 space-y-2">
            <p className="text-sm font-semibold">Time away (reading week, holidays, trips)</p>
            {away.map((r, i) => (
              <div key={i} className="flex flex-wrap items-center gap-2 text-sm">
                <input aria-label="Label" value={r.label ?? ""} onChange={(e) => setAway((a) => a.map((x, j) => (j === i ? { ...x, label: e.target.value.slice(0, 30) } : x)))} placeholder="e.g. Reading week" className="h-10 w-40 rounded-lg border border-border bg-bg px-2" />
                <input aria-label="From" type="date" value={r.from} onChange={(e) => setAway((a) => a.map((x, j) => (j === i ? { ...x, from: e.target.value } : x)))} className="h-10 rounded-lg border border-border bg-bg px-2" />
                <span>to</span>
                <input aria-label="To" type="date" value={r.to} onChange={(e) => setAway((a) => a.map((x, j) => (j === i ? { ...x, to: e.target.value } : x)))} className="h-10 rounded-lg border border-border bg-bg px-2" />
                <button type="button" onClick={() => setAway((a) => a.filter((_, j) => j !== i))} aria-label="Remove" className="text-muted hover:text-danger">
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            ))}
            <Button variant="secondary" size="sm" onClick={() => setAway((a) => [...a, { from: "", to: "", label: "" }])}>
              <Plus className="h-4 w-4" aria-hidden /> Add time away
            </Button>
          </div>
        </fieldset>

        <fieldset>
          <legend className="mb-2 text-sm font-semibold">Budgeting goal</legend>
          <div className="grid gap-2 sm:grid-cols-3">
            {MODES.map(([v, t, d]) => (
              <label key={v} className={`cursor-pointer rounded-xl border p-3 text-sm ${mode === v ? "border-primary bg-primary-soft" : "border-border"}`}>
                <input type="radio" name="mode" className="sr-only" checked={mode === v} onChange={() => setMode(v)} />
                <span className="block font-semibold">{t}</span>
                <span className="text-xs text-muted">{d}</span>
              </label>
            ))}
          </div>
        </fieldset>

        <div className="grid gap-3 sm:grid-cols-3">
          <DollarInput label="Keep in reserve" value={reserve} onChange={setReserve} hint="Money you don't want to plan around." />
          <DollarInput label="Savings goal" value={savings} onChange={setSavings} />
          {mode === "weekly_fixed" && <DollarInput label="Weekly budget" value={weekly} onChange={setWeekly} />}
        </div>

        {error && (
          <p role="alert" className="text-sm text-danger">
            {error}
          </p>
        )}
        <div className="flex justify-end gap-2">
          {existing && (
            <Button variant="ghost" onClick={onDone}>
              Cancel
            </Button>
          )}
          <Button type="submit">Save budget</Button>
        </div>
      </form>
    </Card>
  );
}
