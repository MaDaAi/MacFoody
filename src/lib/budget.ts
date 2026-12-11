/**
 * Meal-plan accounting and budget forecasting. All amounts are integer cents.
 *
 * Key McMaster rule: paying with a residence meal plan at a Hospitality
 * Services location takes 50% of the price from Basic and 50% from Overhead,
 * so $1 of visible Basic balance buys $2 of food while Overhead lasts.
 */
import type { Cents } from "./money";
import { perDay, percentOf, splitHalf } from "./money";
import type { AccountKind, MealPlanPolicy } from "./policies";
import { POLICY_2026_27 } from "./policies";

export type Balances = Partial<Record<AccountKind, Cents>>;

export type PaymentMethod = "meal_plan" | "flex" | "topup" | "commuter" | "card" | "cash";

export interface Allocation {
  /** Amount deducted from each account (positive numbers). */
  deductions: Balances;
  /** Tax charged on top of the listed price (0 when tax-exempt). */
  taxCents: Cents;
  /** Total the student actually pays out of their own pocket/accounts. */
  totalCents: Cents;
  warnings: string[];
}

const METHOD_ACCOUNT: Record<Exclude<PaymentMethod, "meal_plan">, AccountKind> = {
  flex: "flex",
  topup: "topup",
  commuter: "commuter",
  card: "card",
  cash: "cash",
};

/**
 * Allocate a dining purchase to accounts.
 * @param listedCents pre-tax listed menu price total
 * @param taxable whether the item would be taxed when not tax-exempt (user can override per transaction)
 */
export function allocatePurchase(
  listedCents: Cents,
  method: PaymentMethod,
  balances: Balances,
  policy: MealPlanPolicy = POLICY_2026_27,
  taxable = true,
): Allocation {
  if (!Number.isInteger(listedCents) || listedCents < 0) throw new Error("listedCents must be a non-negative integer");
  const warnings: string[] = [];

  if (method === "meal_plan") {
    // 50/50 split while Overhead remains; any shortfall in Overhead is paid from Basic.
    const [basicHalf, overheadHalf] = splitHalf(listedCents);
    const overheadAvail = Math.max(0, balances.overhead ?? 0);
    const fromOverhead = Math.min(overheadHalf, overheadAvail);
    const fromBasic = basicHalf + (overheadHalf - fromOverhead);
    if (fromOverhead < overheadHalf) {
      warnings.push("Overhead is used up, so the full remaining price comes from Basic.");
    }
    if (fromBasic > (balances.basic ?? 0)) {
      warnings.push("This purchase is more than your Basic balance.");
    }
    return { deductions: { basic: fromBasic, overhead: fromOverhead }, taxCents: 0, totalCents: listedCents, warnings };
  }

  const account = METHOD_ACCOUNT[method];
  const rule = policy.accounts[account];
  const taxCents = rule.taxExempt || !taxable ? 0 : percentOf(listedCents, policy.salesTaxBps);
  const totalCents = listedCents + taxCents;
  if (account === "flex" || account === "topup" || account === "commuter") {
    if (totalCents > (balances[account] ?? 0)) warnings.push(`This is more than your ${rule.label} balance.`);
  }
  return { deductions: { [account]: totalCents }, taxCents, totalCents, warnings };
}

export function applyAllocation(balances: Balances, alloc: Allocation, sign: 1 | -1 = 1): Balances {
  const next: Balances = { ...balances };
  for (const [k, v] of Object.entries(alloc.deductions) as [AccountKind, Cents][]) {
    if (k === "card" || k === "cash") continue; // personal spending isn't a tracked balance
    next[k] = (next[k] ?? 0) - sign * v;
  }
  return next;
}

/**
 * Food value still purchasable with a residence plan.
 * Each $ of food takes $0.50 from each side while Overhead lasts, then $1 from Basic.
 */
export function mealPlanPurchasingPower(basic: Cents, overhead: Cents): Cents {
  const b = Math.max(0, basic);
  const o = Math.max(0, overhead);
  return o >= b ? 2 * b : b + o;
}

/** Overhead that would be forfeited if spending continued until Basic runs out. */
export function forfeitableOverhead(basic: Cents, overhead: Cents): Cents {
  return Math.max(0, Math.max(0, overhead) - Math.max(0, basic));
}

// ---------------------------------------------------------------------------
// Calendar
// ---------------------------------------------------------------------------

export interface Schedule {
  start: string; // inclusive
  end: string; // inclusive
  /** 0 = Sunday ... 6 = Saturday */
  excludedWeekdays: number[];
  /** Specific dates off campus (holidays, reading week, trips). */
  awayDates: string[];
  /** Inclusive date ranges off campus. */
  awayRanges: { from: string; to: string; label?: string }[];
}

function* eachDate(from: string, to: string): Generator<string> {
  const d = new Date(`${from}T12:00:00Z`);
  const end = new Date(`${to}T12:00:00Z`);
  while (d <= end) {
    yield d.toISOString().slice(0, 10);
    d.setUTCDate(d.getUTCDate() + 1);
  }
}

export function isSpendingDay(date: string, s: Schedule): boolean {
  const wd = new Date(`${date}T12:00:00Z`).getUTCDay();
  if (s.excludedWeekdays.includes(wd)) return false;
  if (s.awayDates.includes(date)) return false;
  return !s.awayRanges.some((r) => date >= r.from && date <= r.to);
}

/** Spending days from `from` (inclusive) to schedule end (inclusive). */
export function remainingSpendingDays(from: string, s: Schedule): number {
  const start = from > s.start ? from : s.start;
  if (start > s.end) return 0;
  let n = 0;
  for (const d of eachDate(start, s.end)) if (isSpendingDay(d, s)) n++;
  return n;
}

/** The date on which the n-th spending day (1-based) from `from` falls. */
export function nthSpendingDay(from: string, n: number, s: Schedule, limitDays = 3650): string | null {
  if (n <= 0) return from;
  let count = 0;
  let i = 0;
  const d = new Date(`${from}T12:00:00Z`);
  while (i++ < limitDays) {
    const iso = d.toISOString().slice(0, 10);
    if (isSpendingDay(iso, s)) {
      count++;
      if (count >= n) return iso;
    }
    d.setUTCDate(d.getUTCDate() + 1);
  }
  return null;
}

// ---------------------------------------------------------------------------
// Forecast
// ---------------------------------------------------------------------------

export type BudgetMode = "last_semester" | "save_amount" | "minimize" | "expiring_first" | "weekly_fixed" | "custom";

export interface BudgetInput {
  today: string;
  /** Food value available (already converted with mealPlanPurchasingPower for residence plans). */
  availableCents: Cents;
  reserveCents: Cents;
  schedule: Schedule;
  /** Spending recorded in the lookback window, in food value. */
  recentSpendCents: Cents;
  /** Spending days in the lookback window. */
  recentSpendingDays: number;
  mode?: BudgetMode;
  weeklyBudgetCents?: Cents;
  /** Expiring funds (e.g. Overhead) expressed as food value, with expiry date. */
  expiring?: { cents: Cents; expires: string };
}

export interface Forecast {
  remainingDays: number;
  dailyCents: Cents;
  weeklyCents: Cents;
  monthlyCents: Cents;
  avgDailyCents: Cents | null;
  projectedEndCents: Cents | null;
  runOutDate: string | null;
  status: "on_track" | "over" | "under" | "no_data" | "ended";
  unusedEstimateCents: Cents | null;
  warnings: string[];
  recommendations: string[];
}

/** A plain daily budget: (available - reserve) / remaining days. */
export function simpleDailyBudget(availableCents: Cents, reserveCents: Cents, days: number): Cents {
  return perDay(Math.max(0, availableCents - reserveCents), days);
}

export const LOW_DAILY_THRESHOLD_CENTS = 1500;

export function forecast(input: BudgetInput): Forecast {
  const warnings: string[] = [];
  const recommendations: string[] = [];
  const days = remainingSpendingDays(input.today, input.schedule);
  const spendable = Math.max(0, input.availableCents - input.reserveCents);

  if (input.reserveCents > input.availableCents) {
    warnings.push("Your reserve is larger than your available balance, so the daily budget is $0.");
  }

  let daily = days > 0 ? perDay(spendable, days) : 0;
  if (input.mode === "weekly_fixed" && input.weeklyBudgetCents != null) {
    daily = Math.floor(input.weeklyBudgetCents / 7);
    if (input.weeklyBudgetCents * (days / 7) > spendable) {
      warnings.push("Your weekly budget would use more than your available balance before the end date.");
    }
  }
  if (input.mode === "expiring_first" && input.expiring && input.expiring.cents > 0) {
    const expDays = remainingSpendingDays(input.today, { ...input.schedule, end: input.expiring.expires });
    if (expDays > 0) {
      const needed = perDay(input.expiring.cents, expDays);
      if (needed > daily) {
        recommendations.push(
          `To use all expiring funds before ${input.expiring.expires}, aim for about ${(needed / 100).toFixed(2)} dollars of food per day.`,
        );
      }
    }
  }

  const avg = input.recentSpendingDays > 0 ? Math.round(input.recentSpendCents / input.recentSpendingDays) : null;
  let projectedEnd: Cents | null = null;
  let runOut: string | null = null;
  let status: Forecast["status"] = "no_data";
  if (days === 0) {
    status = "ended";
  } else if (avg != null) {
    projectedEnd = input.availableCents - avg * days;
    if (avg > 0) {
      const daysOfFunds = Math.floor(input.availableCents / avg);
      runOut = daysOfFunds < days ? nthSpendingDay(input.today, daysOfFunds + 1, input.schedule) : null;
    }
    const tolerance = Math.max(100, Math.round(daily * 0.05));
    status = avg > daily + tolerance ? "over" : avg < daily - tolerance ? "under" : "on_track";
    if (status === "over") {
      recommendations.push(
        `You're averaging ${(avg / 100).toFixed(2)} dollars per day against a budget of ${(daily / 100).toFixed(2)}. Cheaper mains or dining-hall combos can close the gap without skipping meals.`,
      );
    }
    if (status === "under" && input.mode !== "save_amount" && input.mode !== "minimize") {
      recommendations.push("You're spending below budget, so you're likely to have funds left over at the end of the term.");
    }
  }

  const unused = projectedEnd != null ? Math.max(0, projectedEnd - input.reserveCents) : null;
  if (input.expiring && unused != null && unused > 0 && input.mode !== "save_amount") {
    recommendations.push("Some of your balance may expire unused. Check which funds carry forward before you save them.");
  }
  if (days > 0 && daily < LOW_DAILY_THRESHOLD_CENTS) {
    warnings.push("Your daily budget is low. Please don't skip meals to make it last. Campus food support resources are listed below.");
  }

  return {
    remainingDays: days,
    dailyCents: daily,
    weeklyCents: daily * 7,
    monthlyCents: daily * 30,
    avgDailyCents: avg,
    projectedEndCents: projectedEnd,
    runOutDate: runOut,
    status,
    unusedEstimateCents: unused,
    warnings,
    recommendations,
  };
}

/**
 * What a residence meal-plan purchase takes from the balance students see on
 * TouchNet 360 (the Basic half). Tax-exempt. Basic pays the odd cent.
 */
export function mealPlanCharge(listedCents: Cents): Cents {
  return splitHalf(listedCents)[0];
}
