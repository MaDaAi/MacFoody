/**
 * Versioned meal-plan policies.
 *
 * Source: https://hospitality.mcmaster.ca/meal-plans-and-cards/meal-plans/
 * (Residence Meal Plans 2026–2027, verified 2026-12-10). When the policy
 * changes, add a new version instead of editing an old one so that past
 * transactions keep the rules they were recorded under.
 */
import type { Cents } from "./money";

export type AccountKind =
  | "basic"
  | "overhead"
  | "flex"
  | "topup"
  | "commuter"
  | "card"
  | "cash"
  | "custom";

export interface AccountRule {
  kind: AccountKind;
  label: string;
  description: string;
  /** Usable at Hospitality Services dining locations. */
  onCampusDining: boolean;
  offCampusPartners: boolean;
  taxExempt: boolean;
  refundable: "yes" | "no" | "prorated_on_withdrawal" | "on_request" | "unknown";
  carriesForward: "yes" | "no" | "unknown";
  /** Fraction (basis points) of each dining purchase paid from this account when paying with Basic. */
  diningShareBps?: number;
  /** True when a rule is our best reading but not stated explicitly by the source. */
  unverified?: string;
}

export interface PlanOption {
  code: string;
  group: "traditional" | "apartment";
  basicCents: Cents;
  fixedCostCents: Cents;
  totalCents: Cents;
  fourMonthTotalCents: Cents;
}

export interface MealPlanPolicy {
  id: string;
  university: "mcmaster";
  academicYear: string;
  effectiveFrom: string;
  effectiveTo: string;
  sourceUrl: string;
  verifiedAt: string;
  salesTaxBps: number;
  /** Basic purchases are split 50/50 between Basic and Overhead. */
  basicOverheadSplitBps: number;
  plannerDays: number;
  plannerStart: string;
  plannerEnd: string;
  accounts: Record<AccountKind, AccountRule>;
  plans: PlanOption[];
  notes: string[];
}

const d = (dollars: number): Cents => Math.round(dollars * 100);

export const POLICY_2026_27: MealPlanPolicy = {
  id: "mcmaster-residence-2026-27-v1",
  university: "mcmaster",
  academicYear: "2026-2027",
  effectiveFrom: "2026-08-23",
  effectiveTo: "2027-04-30",
  sourceUrl: "https://hospitality.mcmaster.ca/meal-plans-and-cards/meal-plans/",
  verifiedAt: "2026-12-10",
  salesTaxBps: 1300, // Ontario HST
  basicOverheadSplitBps: 5000,
  plannerDays: 238,
  plannerStart: "2026-08-23",
  plannerEnd: "2027-04-18",
  accounts: {
    basic: {
      kind: "basic",
      label: "Basic",
      description:
        "The spending side of a residence meal plan. Each dining purchase takes 50% of the price from Basic and 50% from Overhead.",
      onCampusDining: true,
      offCampusPartners: false,
      taxExempt: true,
      refundable: "prorated_on_withdrawal",
      carriesForward: "yes",
      diningShareBps: 5000,
    },
    overhead: {
      kind: "overhead",
      label: "Overhead",
      description:
        "Covers dining-hall operating costs. You never spend it directly; it pays the other 50% of each Basic purchase. Unused overhead is non-refundable and does not carry forward past the Winter term.",
      onCampusDining: true,
      offCampusPartners: false,
      taxExempt: true,
      refundable: "no",
      carriesForward: "no",
      diningShareBps: 5000,
    },
    flex: {
      kind: "flex",
      label: "Flex",
      description:
        "Optional funds for confectionery, non-food items, vending, printing, the Campus Store and off-campus partners. Fully refundable at any time; no tax savings.",
      onCampusDining: true,
      offCampusPartners: true,
      taxExempt: false,
      refundable: "yes",
      carriesForward: "yes",
    },
    topup: {
      kind: "topup",
      label: "Basic top-up",
      description:
        "Funds added after Basic is exhausted to keep tax-exempt dining purchases. Carried forward or refundable on written request.",
      onCampusDining: true,
      offCampusPartners: false,
      taxExempt: true,
      refundable: "on_request",
      carriesForward: "yes",
      unverified: "The policy does not say whether top-ups are split with Overhead; MacFoody deducts them 1:1.",
    },
    commuter: {
      kind: "commuter",
      label: "Mac Express (commuter)",
      description: "Off-campus / commuter Mac Express plan balance.",
      onCampusDining: true,
      offCampusPartners: true,
      taxExempt: false,
      refundable: "unknown",
      carriesForward: "unknown",
      unverified: "Commuter plan terms are on a separate application form; check with the Mac Express office.",
    },
    card: {
      kind: "card",
      label: "Debit / credit",
      description: "Personal card spending.",
      onCampusDining: true,
      offCampusPartners: true,
      taxExempt: false,
      refundable: "unknown",
      carriesForward: "yes",
    },
    cash: {
      kind: "cash",
      label: "Cash",
      description: "Cash spending.",
      onCampusDining: true,
      offCampusPartners: true,
      taxExempt: false,
      refundable: "unknown",
      carriesForward: "yes",
    },
    custom: {
      kind: "custom",
      label: "Custom budget",
      description: "A personal food budget you set yourself.",
      onCampusDining: true,
      offCampusPartners: true,
      taxExempt: false,
      refundable: "unknown",
      carriesForward: "yes",
    },
  },
  plans: [
    { code: "Trad A", group: "traditional", basicCents: d(7045), fixedCostCents: d(235), totalCents: d(7280), fourMonthTotalCents: d(3640) },
    { code: "Trad B", group: "traditional", basicCents: d(7275), fixedCostCents: d(235), totalCents: d(7510), fourMonthTotalCents: d(3755) },
    { code: "Trad C", group: "traditional", basicCents: d(7505), fixedCostCents: d(235), totalCents: d(7740), fourMonthTotalCents: d(3870) },
    { code: "Trad D", group: "traditional", basicCents: d(7725), fixedCostCents: d(235), totalCents: d(7960), fourMonthTotalCents: d(3980) },
    { code: "Apt A", group: "apartment", basicCents: d(4355), fixedCostCents: d(235), totalCents: d(4590), fourMonthTotalCents: d(2295) },
    { code: "Apt B", group: "apartment", basicCents: d(4595), fixedCostCents: d(235), totalCents: d(4830), fourMonthTotalCents: d(2415) },
    { code: "Apt C", group: "apartment", basicCents: d(4835), fixedCostCents: d(235), totalCents: d(5070), fourMonthTotalCents: d(2535) },
    { code: "Apt D", group: "apartment", basicCents: d(5075), fixedCostCents: d(235), totalCents: d(5310), fourMonthTotalCents: d(2655) },
  ],
  notes: [
    "Fixed cost = $50 non-refundable administration charge + $185 capital improvement charge.",
    "At the start of the year the BASIC account is split into a visible Basic balance and an Overhead balance of equal size (e.g. Trad A: $3,522.50 + $3,522.50).",
    "The official budget planner spreads the plan over 238 days (Aug 23, 2026 – Apr 18, 2027).",
    "Residence students who don't choose a plan are assigned the C plan of their group.",
  ],
};

export const POLICIES = [POLICY_2026_27];

export function policyFor(date: string): MealPlanPolicy {
  return POLICIES.find((p) => date >= p.effectiveFrom && date <= p.effectiveTo) ?? POLICIES[POLICIES.length - 1];
}

/** Starting visible balances for a residence plan (Basic and Overhead halves). */
export function startingBalances(plan: PlanOption): { basic: Cents; overhead: Cents } {
  const overhead = Math.floor(plan.basicCents / 2);
  return { basic: plan.basicCents - overhead, overhead };
}

/**
 * The official budget planner's target Basic balance (the number on TouchNet)
 * for a plan on a given date. The published weekly table is a straight line
 * from 50% of the BASIC account on the start date to $0 on the end date over
 * 238 days (34 weeks); this formula reproduces 267 of its 272 values exactly
 * (the other 5 are typos on the page). Returns null outside the planner period.
 */
export function plannerTargetCents(plan: PlanOption, date: string, policy: MealPlanPolicy = POLICY_2026_27): Cents | null {
  if (date < policy.plannerStart || date > policy.plannerEnd) return null;
  const start = startingBalances(plan).basic;
  const days = Math.round((Date.parse(`${date}T12:00:00Z`) - Date.parse(`${policy.plannerStart}T12:00:00Z`)) / 864e5);
  const left = Math.max(0, policy.plannerDays - days);
  return Math.round((start * left) / policy.plannerDays);
}

/** The next Sunday on or after `date` (the planner's week-end rows). */
export function weekEnding(date: string): string {
  const d = new Date(`${date}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + ((7 - d.getUTCDay()) % 7));
  return d.toISOString().slice(0, 10);
}

export function findPlan(code: string | null | undefined, policy: MealPlanPolicy = POLICY_2026_27): PlanOption | undefined {
  return code ? policy.plans.find((p) => p.code === code) : undefined;
}

/** Residences that can choose Apartment-style plans (everyone can choose Traditional). */
export const APARTMENT_RESIDENCES = ["Bates", "Mary E. Keyes", "select Lincoln Alexander Hall rooms"];
