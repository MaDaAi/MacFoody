"use client";

import { ChevronDown, Target } from "lucide-react";
import { useRef, useState, type ReactNode } from "react";

import { cn } from "@/lib/cn";
import { NUTRIENT_LABELS, macroSplit, progress, type NutritionGoals, type Totals } from "@/lib/nutrition";
import type { NutrientKey } from "@/lib/types";
import { Button } from "../ui";

/** Same colours as the weekly macro chart, so a colour means the same thing everywhere. */
const MACROS = [
  { key: "protein_g", label: "Protein", color: "#c0264f" },
  { key: "carbohydrate_g", label: "Carbs", color: "var(--accent)" },
  { key: "fat_g", label: "Fat", color: "var(--success)" },
] as const;

/** Goals for these are upper limits, so going past one is not "reaching" it. */
const LIMITS = new Set<NutrientKey>(["sodium_mg", "sugar_g", "saturated_fat_g"]);

/** Extra nutrients behind "Show more", in nutrition-label order. */
const MORE: NutrientKey[] = ["saturated_fat_g", "cholesterol_mg", "sodium_mg", "fibre_g", "sugar_g", "vitamin_c_mg", "calcium_mg", "iron_mg"];

function goalOf(goals: NutritionGoals, k: NutrientKey): number | null {
  const g = (goals as unknown as Record<string, unknown>)[k];
  return typeof g === "number" && g > 0 ? g : null;
}

/**
 * At-a-glance picture of one day: swipeable rings (calories, protein, carbs,
 * fat) and bars measured against the user's own goals, with every other
 * nutrient behind "Show more". MacFoody never invents targets.
 */
export function DaySummary({ totals, goals, hideCalories, onSetGoals }: { totals: Totals; goals: NutritionGoals; hideCalories: boolean; onSetGoals: () => void }) {
  const [more, setMore] = useState(false);
  const v = totals.values;
  const allMacroGoals = MACROS.every((m) => goalOf(goals, m.key) != null);
  const hasAnyGoal = MACROS.some((m) => goalOf(goals, m.key) != null) || (!hideCalories && goalOf(goals, "calories") != null);
  const split = macroSplit(v);
  const rings = [
    ...(hideCalories ? [] : [{ key: "calories" as NutrientKey, label: "Calories", unit: "kcal", color: "var(--primary)" }]),
    ...MACROS.map((m) => ({ key: m.key as NutrientKey, label: m.label, unit: "g", color: m.color })),
  ];
  const star = (k: NutrientKey) => (totals.incomplete.includes(k) ? " *" : "");

  return (
    <div>
      <RingCarousel
        slides={rings.map((r) => (
          <Ring key={r.key} label={r.label} unit={r.unit} color={r.color} value={Math.round(v[r.key] ?? 0)} goal={goalOf(goals, r.key)} className={r.key === "calories" ? "cal" : undefined} />
        ))}
      />

      <div className="mt-4 space-y-3">
        {MACROS.map((m) => (
          <Bar key={m.key} label={m.label + star(m.key)} color={m.color} unit="g" value={v[m.key] ?? 0} goal={goalOf(goals, m.key)} />
        ))}
        {!allMacroGoals && split && (
          <div>
            <p className="text-xs text-muted">Where today&apos;s energy came from</p>
            <div className="mt-1 flex h-2.5 overflow-hidden rounded-full bg-surface-2" role="img" aria-label={`Protein ${pct(split.protein)}, carbs ${pct(split.carbs)}, fat ${pct(split.fat)} of energy`}>
              {MACROS.map((m) => {
                const share = m.key === "protein_g" ? split.protein : m.key === "carbohydrate_g" ? split.carbs : split.fat;
                return <div key={m.key} style={{ width: `${share * 100}%`, background: m.color }} />;
              })}
            </div>
          </div>
        )}
      </div>

      {more && (
        <ul id="more-nutrients" className="mt-4 space-y-3 border-t border-border pt-4">
          {MORE.map((k) => (
            <li key={k}>
              <Bar label={NUTRIENT_LABELS[k].label + star(k)} unit={NUTRIENT_LABELS[k].unit} color="var(--muted)" value={v[k] ?? 0} goal={goalOf(goals, k)} missing={v[k] == null} limit={LIMITS.has(k)} />
            </li>
          ))}
        </ul>
      )}
      {totals.incomplete.length > 0 && <p className="mt-3 text-xs text-muted">* Some foods didn&apos;t list this value, so the real total may be higher.</p>}

      <div className="mt-3 flex flex-wrap items-center gap-2">
        <button type="button" aria-expanded={more} aria-controls="more-nutrients" onClick={() => setMore((m) => !m)} className="inline-flex min-h-8 items-center gap-1 text-sm font-semibold text-primary hover:underline">
          {more ? "Show less" : "Show more nutrients"}
          <ChevronDown className={cn("h-4 w-4 transition-transform", more && "rotate-180")} aria-hidden />
        </button>
        {!hasAnyGoal && (
          <Button variant="secondary" size="sm" onClick={onSetGoals} className="ml-auto">
            <Target className="h-4 w-4" aria-hidden /> Set goals
          </Button>
        )}
      </div>
    </div>
  );
}

function pct(n: number) {
  return `${Math.round(n * 100)}%`;
}

/** Horizontal swipe between rings, with dots that also work as buttons. */
function RingCarousel({ slides }: { slides: ReactNode[] }) {
  const ref = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState(0);
  return (
    <div>
      <div
        ref={ref}
        onScroll={(e) => {
          const el = e.currentTarget;
          setActive(Math.round(el.scrollLeft / Math.max(1, el.clientWidth)));
        }}
        className="scrollbar-none flex snap-x snap-mandatory overflow-x-auto overscroll-x-contain"
        role="group"
        aria-label="Daily goal rings, swipe for more"
      >
        {slides.map((s, i) => (
          <div key={i} className="flex w-full shrink-0 snap-center justify-center">
            {s}
          </div>
        ))}
      </div>
      {slides.length > 1 && (
        <div className="mt-1 flex justify-center gap-0.5">
          {slides.map((_, i) => (
            <button
              key={i}
              type="button"
              aria-label={`Show ring ${i + 1} of ${slides.length}`}
              aria-current={active === i}
              onClick={() => ref.current?.scrollTo({ left: i * ref.current.clientWidth, behavior: "smooth" })}
              className="flex h-6 w-6 items-center justify-center"
            >
              <span className={cn("block h-2 rounded-full transition-all", active === i ? "w-5 bg-primary" : "w-2 bg-border")} />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

function Ring({ label, unit, color, value, goal, className }: { label: string; unit: string; color: string; value: number; goal: number | null; className?: string }) {
  const p = progress(value, goal);
  const over = p != null && p > 1;
  const r = 52;
  const c = 2 * Math.PI * r;
  const shown = p == null ? (value > 0 ? 1 : 0) : Math.min(1, p);
  const left = goal != null ? Math.round(goal - value) : null;
  return (
    <div className={cn("flex flex-col items-center", className)}>
      <div className="relative h-40 w-40">
        <svg viewBox="0 0 120 120" className="h-full w-full -rotate-90" aria-hidden>
          <circle cx="60" cy="60" r={r} fill="none" stroke="var(--surface-2)" strokeWidth="12" />
          <circle
            cx="60"
            cy="60"
            r={r}
            fill="none"
            stroke={over && unit === "kcal" ? "var(--warning)" : p == null ? "var(--border)" : color}
            strokeWidth="12"
            strokeLinecap="round"
            strokeDasharray={c}
            strokeDashoffset={c * (1 - shown)}
            className="transition-[stroke-dashoffset] duration-500"
          />
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center text-center" role="img" aria-label={goal ? `${label}: ${value} of ${goal} ${unit}` : `${label}: ${value} ${unit}`}>
          {left != null ? (
            <>
              <span className="font-display text-2xl font-bold tabular-nums">{Math.abs(left)}</span>
              <span className="text-xs text-muted">{left >= 0 ? `${unit} left` : `${unit} over`}</span>
              <span className="mt-0.5 text-[11px] text-muted tabular-nums">
                {value} / {goal}
              </span>
            </>
          ) : (
            <>
              <span className="font-display text-2xl font-bold tabular-nums">{value}</span>
              <span className="text-xs text-muted">{unit} eaten</span>
              <span className="mt-0.5 text-[11px] text-muted">no goal set</span>
            </>
          )}
        </div>
      </div>
      <span className="mt-1 text-sm font-semibold">{label}</span>
    </div>
  );
}

function Bar({ label, unit, color, value, goal, missing, limit }: { label: string; unit: string; color: string; value: number; goal: number | null; missing?: boolean; limit?: boolean }) {
  const v = Math.round(value);
  const p = progress(value, goal);
  const overLimit = limit && p != null && p > 1;
  return (
    <div>
      <div className="flex items-baseline justify-between gap-2 text-sm">
        <span className="flex items-center gap-2 font-semibold">
          <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: color }} aria-hidden />
          {label}
        </span>
        <span className="text-right tabular-nums text-muted">
          {missing ? (
            "not listed"
          ) : (
            <>
              <strong className="text-text">
                {v} {unit}
              </strong>
              {goal ? (
                <>
                  {" "}
                  / {goal} {unit}
                  {p == null ? "" : overLimit ? ` · ${Math.round(value - goal)} over limit` : p < 1 ? (limit ? ` · ${Math.round(goal - value)} left` : ` · ${Math.round(goal - value)} to go`) : limit ? " · at limit" : " · goal reached"}
                </>
              ) : null}
            </>
          )}
        </span>
      </div>
      {p != null && (
        <div className="mt-1 h-2.5 overflow-hidden rounded-full bg-surface-2" role="progressbar" aria-valuenow={Math.round(p * 100)} aria-valuemin={0} aria-valuemax={100} aria-label={`${label} progress`}>
          <div className="h-full rounded-full transition-[width] duration-500" style={{ width: `${Math.min(100, p * 100)}%`, background: overLimit ? "var(--warning)" : color }} />
        </div>
      )}
    </div>
  );
}
