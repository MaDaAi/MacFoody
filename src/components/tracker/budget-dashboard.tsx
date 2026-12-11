"use client";

import { HeartHandshake, Pencil, Scale } from "lucide-react";
import { useState } from "react";
import { Bar, BarChart, CartesianGrid, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

import { forfeitableOverhead, type Balances } from "@/lib/budget";
import { formatCents, parseDollars } from "@/lib/money";
import { POLICY_2026_27, type AccountKind } from "@/lib/policies";
import { setStore, type Store } from "@/lib/store";
import { addDays, campusDateOf, campusToday, formatDateLabel } from "@/lib/time";
import { availableFoodValue, currentBalances, foodValue, remainingToday, trackerForecast } from "@/lib/tracker";
import { Badge, Button, Card, Notice, Stat } from "../ui";

const STATUS = {
  on_track: { label: "On track", tone: "success" as const },
  under: { label: "Under budget", tone: "success" as const },
  over: { label: "Over budget", tone: "warning" as const },
  no_data: { label: "Log purchases to see your pace", tone: "neutral" as const },
  ended: { label: "Budget period ended", tone: "neutral" as const },
};

export function BudgetDashboard({ store, onEdit }: { store: Store; onEdit: () => void }) {
  const setup = store.budget!;
  const today = campusToday();
  const balances = currentBalances(store);
  const available = availableFoodValue(setup, balances);
  const f = trackerForecast(store, today)!;
  const left = remainingToday(store, today);
  const [reconciling, setReconciling] = useState(false);

  const weekly = (() => {
    const out: { week: string; spent: number }[] = [];
    for (let w = 7; w >= 0; w--) {
      const startD = addDays(today, -w * 7 - 6);
      const endD = addDays(today, -w * 7);
      const spent = store.transactions.filter((t) => campusDateOf(t.at) >= startD && campusDateOf(t.at) <= endD).reduce((s, t) => s + foodValue(t), 0);
      out.push({ week: startD.slice(5), spent: spent / 100 });
    }
    return out;
  })();

  const accounts = (Object.entries(balances) as [AccountKind, number][]).filter(([k]) => k !== "card" && k !== "cash");
  const forfeit = setup.planType === "residence" ? forfeitableOverhead(balances.basic ?? 0, balances.overhead ?? 0) : 0;
  const lowFunds = f.warnings.some((w) => w.includes("daily budget is low"));

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Badge tone={STATUS[f.status].tone}>{STATUS[f.status].label}</Badge>
        <div className="flex gap-2">
          <Button variant="secondary" size="sm" onClick={() => setReconciling((r) => !r)}>
            <Scale className="h-4 w-4" aria-hidden /> Update balances
          </Button>
          <Button variant="secondary" size="sm" onClick={onEdit}>
            <Pencil className="h-4 w-4" aria-hidden /> Edit plan
          </Button>
        </div>
      </div>

      {reconciling && <Reconcile balances={balances} onDone={() => setReconciling(false)} />}

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Left for today" value={left == null ? "—" : formatCents(Math.max(0, left))} hint={left != null && left < 0 ? `${formatCents(-left)} over today's budget` : "in food value"} />
        <Stat label="Daily budget" value={formatCents(f.dailyCents)} hint={`${f.remainingDays} spending days left`} />
        <Stat label="Weekly" value={formatCents(f.weeklyCents)} hint={`Monthly ≈ ${formatCents(f.monthlyCents, { compact: true })}`} />
        <Stat label="Food value left" value={formatCents(available)} hint={setup.planType === "residence" ? "What your Basic + Overhead can still buy" : undefined} />
      </div>

      <div className="grid gap-3 md:grid-cols-3">
        <Stat label="Average per day (14 days)" value={f.avgDailyCents == null ? "—" : formatCents(f.avgDailyCents)} />
        <Stat
          label="Projected at end date"
          value={f.projectedEndCents == null ? "—" : formatCents(f.projectedEndCents)}
          hint={f.projectedEndCents != null && f.projectedEndCents < 0 ? "Short at your current pace" : f.unusedEstimateCents ? `≈ ${formatCents(f.unusedEstimateCents)} unused` : undefined}
        />
        <Stat label="Runs out" value={f.runOutDate ? formatDateLabel(f.runOutDate, today) : f.avgDailyCents ? "Lasts to the end" : "—"} hint={`End date ${setup.schedule.end}`} />
      </div>

      {f.warnings.map((w) => (
        <Notice key={w} tone="warning">
          {w}
        </Notice>
      ))}
      {f.recommendations.map((r) => (
        <Notice key={r}>{r}</Notice>
      ))}
      {forfeit >= 100 && (
        <Notice tone="warning" title="Overhead you could lose">
          Your Overhead ({formatCents(balances.overhead ?? 0)}) is larger than Basic ({formatCents(balances.basic ?? 0)}). Because each purchase uses them equally, about {formatCents(forfeit)} of Overhead would go unused. Overhead doesn&apos;t carry forward after the Winter term.
        </Notice>
      )}
      {(lowFunds || (f.projectedEndCents != null && f.projectedEndCents < 0)) && <FoodSupport />}

      <Card className="p-5">
        <h3 className="font-display text-lg font-bold">Weekly spending</h3>
        <div className="mt-3 h-56" role="img" aria-label="Bar chart of food spending for the last 8 weeks">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={weekly} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
              <CartesianGrid vertical={false} stroke="var(--border)" />
              <XAxis dataKey="week" tick={{ fontSize: 11, fill: "var(--muted)" }} tickLine={false} axisLine={false} />
              <YAxis tick={{ fontSize: 11, fill: "var(--muted)" }} tickLine={false} axisLine={false} tickFormatter={(v) => `$${v}`} />
              <Tooltip formatter={(v) => [`$${Number(v).toFixed(2)}`, "Spent"]} labelFormatter={(l) => `Week of ${l}`} contentStyle={{ background: "var(--surface)", border: "1px solid var(--border)", borderRadius: 12 }} />
              <ReferenceLine y={f.weeklyCents / 100} stroke="var(--accent)" strokeDasharray="4 4" label={{ value: "budget", fill: "var(--muted)", fontSize: 11, position: "insideTopRight" }} />
              <Bar dataKey="spent" fill="var(--primary)" radius={[6, 6, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </Card>

      <Card className="p-5">
        <h3 className="font-display text-lg font-bold">Accounts</h3>
        <p className="text-xs text-muted">As of {setup.balancesAsOf}, minus purchases logged since then.</p>
        <ul className="mt-3 divide-y divide-border">
          {accounts.map(([k, v]) => {
            const rule = POLICY_2026_27.accounts[k];
            return (
              <li key={k} className="flex flex-wrap items-start justify-between gap-2 py-3 text-sm">
                <div className="max-w-xl">
                  <p className="font-semibold">{rule.label}</p>
                  <p className="text-xs text-muted">{rule.description}</p>
                  <p className="mt-1 flex flex-wrap gap-1">
                    {rule.taxExempt && <Badge tone="success">Tax-exempt</Badge>}
                    <Badge>{rule.carriesForward === "yes" ? "Carries forward" : rule.carriesForward === "no" ? "Doesn't carry forward" : "Carry-forward unknown"}</Badge>
                    <Badge>{{ yes: "Refundable", no: "Non-refundable", prorated_on_withdrawal: "Refund only on withdrawal", on_request: "Refundable on request", unknown: "Refund policy unknown" }[rule.refundable]}</Badge>
                  </p>
                  {rule.unverified && <p className="mt-1 text-xs text-warning">{rule.unverified}</p>}
                </div>
                <span className="font-display text-lg font-bold tabular-nums">{formatCents(v)}</span>
              </li>
            );
          })}
        </ul>
        <p className="mt-3 text-xs text-muted">
          Policy {POLICY_2026_27.academicYear}, verified {POLICY_2026_27.verifiedAt} from{" "}
          <a href={POLICY_2026_27.sourceUrl} className="underline" target="_blank" rel="noopener noreferrer">
            Hospitality Services
          </a>
          . MacFoody isn&apos;t official; your MacCard statement is the source of truth.
        </p>
      </Card>
    </div>
  );
}

function Reconcile({ balances, onDone }: { balances: Balances; onDone: () => void }) {
  const keys = (Object.keys(balances) as AccountKind[]).filter((k) => k !== "card" && k !== "cash");
  const [vals, setVals] = useState<Record<string, string>>(Object.fromEntries(keys.map((k) => [k, ((balances[k] ?? 0) / 100).toFixed(2)])));
  const [error, setError] = useState<string | null>(null);
  return (
    <Card className="p-5">
      <h3 className="font-display text-lg font-bold">Update balances</h3>
      <p className="text-sm text-muted">Enter what your MacCard account shows right now. Your purchase history stays; forecasts restart from these numbers.</p>
      <form
        className="mt-3 grid gap-3 sm:grid-cols-2"
        onSubmit={(e) => {
          e.preventDefault();
          const next: Balances = {};
          for (const k of keys) {
            const c = parseDollars(vals[k] ?? "");
            if (c == null) {
              setError(`Check the ${POLICY_2026_27.accounts[k].label} amount.`);
              return;
            }
            next[k] = c;
          }
          // Balances are exact as of this moment; only later purchases are deducted.
          setStore((s) => ({ ...s, budget: { ...s.budget!, balances: next, balancesAsOf: new Date().toISOString() } }));
          onDone();
        }}
      >
        {keys.map((k) => (
          <label key={k} className="block text-sm">
            <span className="font-semibold">{POLICY_2026_27.accounts[k].label}</span>
            <input inputMode="decimal" value={vals[k]} onChange={(e) => setVals((v) => ({ ...v, [k]: e.target.value }))} className="mt-1 h-11 w-full rounded-xl border border-border bg-bg px-3" />
          </label>
        ))}
        {error && <p className="text-sm text-danger sm:col-span-2">{error}</p>}
        <p className="text-xs text-muted sm:col-span-2">Purchases you log after saving will be deducted from these balances.</p>
        <div className="flex gap-2 sm:col-span-2">
          <Button type="submit">Save balances</Button>
          <Button variant="ghost" onClick={onDone}>
            Cancel
          </Button>
        </div>
      </form>
    </Card>
  );
}

export function FoodSupport() {
  return (
    <Card className="flex gap-3 border-success/40 bg-success-soft p-5 text-sm">
      <HeartHandshake className="h-6 w-6 shrink-0 text-success" aria-hidden />
      <div>
        <p className="font-semibold">Running low on food money? Support is available.</p>
        <ul className="mt-2 list-disc space-y-1 pl-5">
          <li>
            <a className="font-semibold text-primary underline" href="https://msumcmaster.ca/service/fcc/" target="_blank" rel="noopener noreferrer">
              MSU Food Collective Centre
            </a>
          </li>
          <li>
            <a className="font-semibold text-primary underline" href="https://registrar.mcmaster.ca/financial-support/emergency-financial-support/" target="_blank" rel="noopener noreferrer">
              Emergency financial support (Office of the Registrar)
            </a>
          </li>
          <li>
            <a className="font-semibold text-primary underline" href="https://wellness.mcmaster.ca/" target="_blank" rel="noopener noreferrer">
              Student Wellness Centre
            </a>
          </li>
        </ul>
        <p className="mt-2 text-xs text-muted">Please don&apos;t skip meals to stretch your budget.</p>
      </div>
    </Card>
  );
}
