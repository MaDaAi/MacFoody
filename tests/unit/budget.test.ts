import { describe, expect, it } from "vitest";

import {
  allocatePurchase,
  applyAllocation,
  forecast,
  forfeitableOverhead,
  mealPlanCharge,
  mealPlanPurchasingPower,
  nthSpendingDay,
  remainingSpendingDays,
  simpleDailyBudget,
  type Schedule,
} from "@/lib/budget";
import { formatCents, parseDollars, percentOf, splitHalf } from "@/lib/money";
import { POLICY_2026_27, plannerTargetCents, startingBalances, weekEnding } from "@/lib/policies";

const sched = (over: Partial<Schedule> = {}): Schedule => ({
  start: "2027-01-04",
  end: "2027-01-17",
  excludedWeekdays: [],
  awayDates: [],
  awayRanges: [],
  ...over,
});

describe("money", () => {
  it("parses dollars into integer cents", () => {
    expect(parseDollars("12")).toBe(1200);
    expect(parseDollars("$1,234.5")).toBe(123450);
    expect(parseDollars("0.07")).toBe(7);
    expect(parseDollars("abc")).toBeNull();
    expect(parseDollars("1.234")).toBeNull();
  });

  it("formats cents", () => {
    expect(formatCents(123456)).toBe("$1,234.56");
    expect(formatCents(-5)).toBe("-$0.05");
    expect(formatCents(null)).toBe("—");
  });

  it("splits odd cents without losing any", () => {
    expect(splitHalf(899)).toEqual([450, 449]);
    const [a, b] = splitHalf(1);
    expect(a + b).toBe(1);
  });

  it("rounds tax half-up on cents", () => {
    expect(percentOf(899, 1300)).toBe(117); // 116.87
    expect(percentOf(50, 1300)).toBe(7); // 6.5 -> 7
  });
});

describe("residence meal plan (verified 2026-27 policy)", () => {
  it("splits the Trad A Basic account into equal Basic and Overhead halves", () => {
    const tradA = POLICY_2026_27.plans.find((p) => p.code === "Trad A")!;
    expect(startingBalances(tradA)).toEqual({ basic: 352250, overhead: 352250 });
  });

  it("official planner daily rate matches 238 days", () => {
    const tradA = POLICY_2026_27.plans.find((p) => p.code === "Trad A")!;
    const { basic } = startingBalances(tradA);
    expect(Math.round(basic / POLICY_2026_27.plannerDays)).toBe(1480); // $14.80 on the official planner
  });

  it("deducts 50% from Basic and 50% from Overhead, tax-exempt", () => {
    const a = allocatePurchase(899, "meal_plan", { basic: 10000, overhead: 10000 });
    expect(a.deductions).toEqual({ basic: 450, overhead: 449 });
    expect(a.taxCents).toBe(0);
    expect(applyAllocation({ basic: 10000, overhead: 10000 }, a)).toEqual({ basic: 9550, overhead: 9551 });
  });

  it("charges Basic in full once Overhead is exhausted", () => {
    const a = allocatePurchase(1000, "meal_plan", { basic: 5000, overhead: 200 });
    expect(a.deductions).toEqual({ basic: 800, overhead: 200 });
    expect(a.warnings[0]).toMatch(/Overhead is used up/);
  });

  it("charges HST on Flex purchases but not on Basic", () => {
    const flex = allocatePurchase(1000, "flex", { flex: 5000 });
    expect(flex.taxCents).toBe(130);
    expect(flex.deductions).toEqual({ flex: 1130 });
    expect(allocatePurchase(1000, "flex", { flex: 5000 }, POLICY_2026_27, false).taxCents).toBe(0);
  });

  it("reversing an allocation restores balances (transaction edit/delete)", () => {
    const start = { basic: 10000, overhead: 10000, flex: 2000 };
    const a = allocatePurchase(1234, "meal_plan", start);
    expect(applyAllocation(applyAllocation(start, a), a, -1)).toEqual(start);
  });

  it("computes purchasing power and forfeitable overhead", () => {
    expect(mealPlanPurchasingPower(1000, 1000)).toBe(2000);
    expect(mealPlanPurchasingPower(1000, 300)).toBe(1300);
    expect(mealPlanPurchasingPower(300, 1000)).toBe(600);
    expect(forfeitableOverhead(300, 1000)).toBe(700);
  });

  it("reproduces the official weekly budget planner", () => {
    const plan = (code: string) => POLICY_2026_27.plans.find((p) => p.code === code)!;
    // Values from the 2026-27 planner table on hospitality.mcmaster.ca
    expect(plannerTargetCents(plan("Trad A"), "2026-08-23")).toBe(352250);
    expect(plannerTargetCents(plan("Trad A"), "2026-08-30")).toBe(341890);
    expect(plannerTargetCents(plan("Trad B"), "2026-11-01")).toBe(256765);
    expect(plannerTargetCents(plan("Trad D"), "2026-12-13")).toBe(204485);
    expect(plannerTargetCents(plan("Apt A"), "2026-10-04")).toBe(179324);
    expect(plannerTargetCents(plan("Apt C"), "2027-03-28")).toBe(21331);
    expect(plannerTargetCents(plan("Trad C"), "2027-04-18")).toBe(0);
    expect(plannerTargetCents(plan("Trad C"), "2027-05-01")).toBeNull();
    expect(weekEnding("2026-12-10")).toBe("2026-12-13");
    expect(weekEnding("2026-12-13")).toBe("2026-12-13");
  });

  it("shows the TouchNet charge as half the menu price", () => {
    expect(mealPlanCharge(899)).toBe(450);
    expect(mealPlanCharge(1000)).toBe(500);
  });

  it("rejects fractional cents", () => {
    expect(() => allocatePurchase(9.99, "card", {})).toThrow();
  });
});

describe("calendar", () => {
  it("counts remaining spending days, excluding weekends and away days", () => {
    expect(remainingSpendingDays("2027-01-04", sched())).toBe(14);
    expect(remainingSpendingDays("2027-01-04", sched({ excludedWeekdays: [0, 6] }))).toBe(10);
    expect(remainingSpendingDays("2027-01-04", sched({ excludedWeekdays: [0, 6], awayDates: ["2027-01-05"], awayRanges: [{ from: "2027-01-11", to: "2027-01-13" }] }))).toBe(6);
    expect(remainingSpendingDays("2027-02-01", sched())).toBe(0);
  });

  it("finds the n-th spending day", () => {
    expect(nthSpendingDay("2027-01-08", 2, sched({ excludedWeekdays: [0, 6] }))).toBe("2027-01-11");
  });
});

describe("forecast", () => {
  it("uses the simple formula: (available - reserve) / days", () => {
    expect(simpleDailyBudget(100000, 10000, 30)).toBe(3000);
    expect(simpleDailyBudget(5000, 10000, 30)).toBe(0);
  });

  it("flags overspending and projects a run-out date", () => {
    const f = forecast({
      today: "2027-01-04",
      availableCents: 14000,
      reserveCents: 0,
      schedule: sched(),
      recentSpendCents: 20000,
      recentSpendingDays: 10,
    });
    expect(f.dailyCents).toBe(1000);
    expect(f.avgDailyCents).toBe(2000);
    expect(f.status).toBe("over");
    expect(f.projectedEndCents).toBe(14000 - 2000 * 14);
    expect(f.runOutDate).toBe("2027-01-11");
  });

  it("warns about low budgets without telling students to eat less", () => {
    const f = forecast({ today: "2027-01-04", availableCents: 7000, reserveCents: 0, schedule: sched(), recentSpendCents: 0, recentSpendingDays: 0 });
    expect(f.warnings.join(" ")).toMatch(/don't skip meals/);
    expect(f.status).toBe("no_data");
  });

  it("reports when the term has ended", () => {
    const f = forecast({ today: "2027-03-01", availableCents: 7000, reserveCents: 0, schedule: sched(), recentSpendCents: 0, recentSpendingDays: 0 });
    expect(f.status).toBe("ended");
    expect(f.dailyCents).toBe(0);
  });

  it("warns when the reserve exceeds the balance", () => {
    const f = forecast({ today: "2027-01-04", availableCents: 1000, reserveCents: 5000, schedule: sched(), recentSpendCents: 0, recentSpendingDays: 0 });
    expect(f.dailyCents).toBe(0);
    expect(f.warnings[0]).toMatch(/reserve/);
  });
});
