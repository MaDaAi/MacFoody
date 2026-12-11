import { describe, expect, it } from "vitest";

import type { Schedule } from "@/lib/budget";
import { parseCsvImport } from "@/components/tracker/transactions";
import { emptyStore, migrate, type BudgetSetup, type Store } from "@/lib/store";
import { campusDateOf } from "@/lib/time";
import { buildTransaction, currentBalances, isAfterAsOf, remainingToday, toCsv, trackerForecast } from "@/lib/tracker";

const schedule: Schedule = { start: "2026-12-01", end: "2026-12-31", excludedWeekdays: [], awayDates: [], awayRanges: [] };
const setup = (over: Partial<BudgetSetup> = {}): BudgetSetup => ({
  planType: "residence",
  planCode: null,
  balances: { basic: 100000, overhead: 100000, flex: 5000 },
  balancesAsOf: "2026-12-10",
  schedule,
  reserveCents: 0,
  savingsGoalCents: 0,
  mode: "last_semester",
  weeklyBudgetCents: null,
  customBudgetCents: null,
  ...over,
});

function storeWith(txAts: string[], s: BudgetSetup = setup()): Store {
  let store: Store = { ...emptyStore(), budget: s };
  for (const at of txAts) {
    const tx = buildTransaction({ id: at, at, items: [{ name: "Bowl", priceCents: 1000, qty: 1 }], method: "meal_plan", taxable: false, balances: currentBalances(store) });
    store = { ...store, transactions: [...store.transactions, tx] };
  }
  return store;
}

describe("campus dates", () => {
  it("an 8:37 pm Toronto purchase belongs to that Toronto day, not the UTC day", () => {
    expect(campusDateOf("2026-12-11T01:37:00.000Z")).toBe("2026-12-10");
  });
});

describe("balances", () => {
  it("deducts purchases on or after the as-of date only", () => {
    const s = storeWith(["2026-12-09T17:00:00.000Z", "2026-12-10T17:00:00.000Z"]);
    expect(currentBalances(s)).toEqual({ basic: 99500, overhead: 99500, flex: 5000 });
  });

  it("reconciling with a timestamp ignores earlier purchases that day", () => {
    expect(isAfterAsOf("2026-12-10T17:00:00.000Z", "2026-12-10T18:00:00.000Z")).toBe(false);
    expect(isAfterAsOf("2026-12-10T19:00:00.000Z", "2026-12-10T18:00:00.000Z")).toBe(true);
    const s = storeWith(["2026-12-10T17:00:00.000Z"], setup({ balancesAsOf: "2026-12-10T18:00:00.000Z" }));
    expect(currentBalances(s).basic).toBe(100000);
  });

  it("today's budget is unaffected by what was already spent today; remaining goes down", () => {
    const empty = storeWith([]);
    const spent = storeWith(["2026-12-10T17:00:00.000Z"]);
    const fEmpty = trackerForecast(empty, "2026-12-10")!;
    const fSpent = trackerForecast(spent, "2026-12-10")!;
    expect(fSpent.dailyCents).toBe(fEmpty.dailyCents);
    expect(remainingToday(spent, "2026-12-10")).toBe(fEmpty.dailyCents - 1000);
    // 200000 food value over Dec 10..31 (22 days)
    expect(fEmpty.dailyCents).toBe(Math.floor(200000 / 22));
  });

  it("custom budgets deduct card spending from the custom balance", () => {
    const s: Store = { ...emptyStore(), budget: setup({ planType: "custom", balances: { custom: 30000 } }) };
    const tx = buildTransaction({ id: "1", at: "2026-12-10T17:00:00.000Z", items: [{ name: "Wrap", priceCents: 1000, qty: 2 }], method: "card", taxable: true, balances: currentBalances(s), planType: "custom" });
    expect(tx.allocation.totalCents).toBe(2260);
    expect(currentBalances({ ...s, transactions: [tx] }).custom).toBe(30000 - 2260);
  });
});

describe("CSV", () => {
  it("neutralizes spreadsheet formula injection and round-trips through import", () => {
    const s = storeWith(["2026-12-10T17:00:00.000Z"]);
    s.transactions[0].notes = '=HYPERLINK("http://evil")';
    const csv = toCsv(s.transactions);
    expect(csv).toContain(`"'=HYPERLINK(""http://evil"")"`);
    const rows = parseCsvImport(csv);
    expect(rows[0]).toMatchObject({ date: "2026-12-10", total: 1000, method: "meal_plan" });
    expect(rows[0].notes).toBe('=HYPERLINK("http://evil")');
  });

  it("rejects unknown CSV formats", () => {
    expect(() => parseCsvImport("a,b,c\n1,2,3")).toThrow(/Unsupported/);
  });
});

describe("store migration", () => {
  it("accepts junk and old backups safely", () => {
    expect(migrate(null).v).toBe(1);
    const m = migrate({ prefs: { theme: "dark" }, transactions: "nope", compareTray: ["a", "b", "c", "d", "e"] });
    expect(m.prefs.theme).toBe("dark");
    expect(m.prefs.notifications.low_balance).toBe(true);
    expect(m.transactions).toEqual([]);
    expect(m.compareTray).toHaveLength(4);
  });
});
