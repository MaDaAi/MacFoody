/** Pure helpers that derive tracker state from the on-device store. */
import { allocatePurchase, applyAllocation, forecast, mealPlanPurchasingPower, type Balances, type Forecast, type PaymentMethod } from "./budget";
import type { Cents } from "./money";
import { POLICY_2026_27 } from "./policies";
import type { BudgetSetup, Store, Transaction, TxItem } from "./store";
import { addDays, campusDateOf } from "./time";

/**
 * Whether a transaction happened after the balances were recorded.
 * `asOf` is either a date (balances at the start of that day) or a full ISO
 * timestamp (balances at that exact moment, used when reconciling).
 */
export function isAfterAsOf(txAt: string, asOf: string): boolean {
  // Purchases entered with minute precision count if they fall in the same minute or later.
  return asOf.length === 10 ? campusDateOf(txAt) >= asOf : txAt >= asOf.slice(0, 16);
}

/** Balances = setup balances minus every transaction recorded after the as-of point. */
export function currentBalances(store: Pick<Store, "budget" | "transactions">): Balances {
  if (!store.budget) return {};
  let b: Balances = { ...store.budget.balances };
  for (const tx of store.transactions) {
    if (!isAfterAsOf(tx.at, store.budget.balancesAsOf)) continue;
    b = applyAllocation(b, tx.allocation);
  }
  return b;
}

/** Food value still available under the user's plan type. */
export function availableFoodValue(setup: BudgetSetup, balances: Balances): Cents {
  if (setup.planType === "residence") {
    return mealPlanPurchasingPower(balances.basic ?? 0, balances.overhead ?? 0) + Math.max(0, balances.topup ?? 0);
  }
  if (setup.planType === "commuter") return Math.max(0, balances.commuter ?? 0);
  // Custom budget: the budget minus card/cash spending since setup.
  return Math.max(0, balances.custom ?? 0);
}

export function buildTransaction(input: {
  at: string;
  items: TxItem[];
  method: PaymentMethod;
  taxable: boolean;
  balances: Balances;
  locationSlug?: string;
  locationName?: string;
  category?: Transaction["category"];
  notes?: string;
  id: string;
  planType?: BudgetSetup["planType"];
}): Transaction {
  const listedCents = input.items.reduce((s, i) => s + i.priceCents * i.qty, 0);
  const allocation = allocatePurchase(listedCents, input.method, input.balances, POLICY_2026_27, input.taxable);
  // Custom budgets track card/cash spending against a self-set budget.
  if (input.planType === "custom" && (input.method === "card" || input.method === "cash")) {
    allocation.deductions = { ...allocation.deductions, custom: allocation.totalCents };
  }
  return {
    id: input.id,
    at: input.at,
    items: input.items,
    listedCents,
    method: input.method,
    taxable: input.taxable,
    allocation,
    policyId: POLICY_2026_27.id,
    category: input.category ?? "meal",
    locationSlug: input.locationSlug,
    locationName: input.locationName,
    notes: input.notes,
  };
}

/** Food value spent (listed price for meal plan, total paid otherwise). */
export function foodValue(tx: Transaction): Cents {
  return tx.method === "meal_plan" ? tx.listedCents : tx.allocation.totalCents;
}

export function trackerForecast(store: Pick<Store, "budget" | "transactions">, today: string, lookbackDays = 14): Forecast | null {
  const setup = store.budget;
  if (!setup) return null;
  const balances = currentBalances(store);
  const available = availableFoodValue(setup, balances);
  const since = addDays(today, -lookbackDays);
  const windowStart = since > setup.schedule.start ? since : setup.schedule.start;
  const recent = store.transactions.filter((t) => campusDateOf(t.at) >= windowStart && campusDateOf(t.at) < today);
  // Count spending days in the window using the user's own calendar.
  let days = 0;
  for (let d = windowStart; d < today; d = addDays(d, 1)) {
    const wd = new Date(`${d}T12:00:00Z`).getUTCDay();
    if (!setup.schedule.excludedWeekdays.includes(wd) && !setup.schedule.awayDates.includes(d)) days++;
  }
  // Add back today's purchases that were deducted, so today's budget is computed from the start of the day.
  const spentTodayDeducted = store.transactions
    .filter((t) => campusDateOf(t.at) === today && isAfterAsOf(t.at, setup.balancesAsOf))
    .reduce((s, t) => s + foodValue(t), 0);
  const f = forecast({
    today,
    availableCents: available + spentTodayDeducted,
    reserveCents: setup.reserveCents + setup.savingsGoalCents,
    schedule: setup.schedule,
    recentSpendCents: recent.reduce((s, t) => s + foodValue(t), 0),
    recentSpendingDays: recent.length ? days : 0,
    mode: setup.mode,
    weeklyBudgetCents: setup.weeklyBudgetCents ?? undefined,
    expiring:
      setup.planType === "residence" ? { cents: Math.min(balances.overhead ?? 0, balances.basic ?? 0) * 2, expires: POLICY_2026_27.effectiveTo } : undefined,
  });
  return f;
}

export function remainingToday(store: Pick<Store, "budget" | "transactions">, today: string): Cents | null {
  const f = trackerForecast(store, today);
  if (!f) return null;
  const spentToday = store.transactions.filter((t) => campusDateOf(t.at) === today).reduce((s, t) => s + foodValue(t), 0);
  return f.dailyCents - spentToday;
}

export function toCsv(transactions: Transaction[]): string {
  const esc = (v: unknown) => {
    const s = String(v ?? "");
    // Neutralize spreadsheet formula injection.
    const safe = /^[=+\-@\t\r]/.test(s) ? `'${s}` : s;
    return /[",\n]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
  };
  const header = ["date", "time", "location", "items", "listed", "tax", "total", "method", "basic", "overhead", "flex", "category", "notes"];
  const rows = transactions.map((t) => [
    campusDateOf(t.at),
    new Intl.DateTimeFormat("en-CA", { timeZone: "America/Toronto", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(new Date(t.at)),
    t.locationName ?? "",
    t.items.map((i) => `${i.qty}x ${i.name}`).join("; "),
    (t.listedCents / 100).toFixed(2),
    (t.allocation.taxCents / 100).toFixed(2),
    (t.allocation.totalCents / 100).toFixed(2),
    t.method,
    ((t.allocation.deductions.basic ?? 0) / 100).toFixed(2),
    ((t.allocation.deductions.overhead ?? 0) / 100).toFixed(2),
    ((t.allocation.deductions.flex ?? 0) / 100).toFixed(2),
    t.category,
    t.notes ?? "",
  ]);
  return [header, ...rows].map((r) => r.map(esc).join(",")).join("\n");
}
