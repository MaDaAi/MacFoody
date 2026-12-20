"use client";

import { Target } from "lucide-react";

import { cn } from "@/lib/cn";
import { macroSplit, progress, type NutritionGoals } from "@/lib/nutrition";
import type { NutrientKey } from "@/lib/types";
import { Button } from "../ui";

type Totals = Partial<Record<NutrientKey, number | null>>;

/** Same colours as the weekly macro chart, so a colour means the same thing everywhere. */
const MACROS = [
  { key: "protein_g", label: "Protein", color: "#c0264f" },
  { key: "carbohydrate_g", label: "Carbs", color: "var(--accent)" },
  { key: "fat_g", label: "Fat", color: "var(--success)" },
] as const;

/**
 * At-a-glance picture of one day: a calorie ring and macro bars measured
 * against the user's own goals. Without goals it shows the macro split and
 * offers to set goals; MacFoody never invents targets.
 */
export function DaySummary({ totals, goals, hideCalories, onSetGoals }: { totals: Totals; goals: NutritionGoals; hideCalories: boolean; onSetGoals: () => void }) {
  const kcal = Math.round(totals.calories ?? 0);
  const kcalGoal = goals.calories ?? null;
  const hasMacroGoal = MACROS.some((m) => (goals[m.key] ?? 0) > 0);
  const allMacroGoals = MACROS.every((m) => (goals[m.key] ?? 0) > 0);
  const hasAnyGoal = hasMacroGoal || (!hideCalories && (kcalGoal ?? 0) > 0);
  const split = macroSplit(totals);

  return (
    <div className="flex flex-col items-center gap-5 sm:flex-row sm:items-center">
      {!hideCalories && <CalorieRing value={kcal} goal={kcalGoal} />}
      <div className="w-full min-w-0 flex-1 space-y-3">
        {MACROS.map((m) => (
          <MacroBar key={m.key} label={m.label} color={m.color} value={totals[m.key] ?? 0} goal={goals[m.key] ?? null} />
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
        {!hasAnyGoal && (
          <Button variant="secondary" size="sm" onClick={onSetGoals}>
            <Target className="h-4 w-4" aria-hidden /> Set goals to see how you&apos;re doing
          </Button>
        )}
      </div>
    </div>
  );
}

function pct(n: number) {
  return `${Math.round(n * 100)}%`;
}

function CalorieRing({ value, goal }: { value: number; goal: number | null }) {
  const p = progress(value, goal);
  const over = p != null && p > 1;
  const r = 52;
  const c = 2 * Math.PI * r;
  const shown = p == null ? (value > 0 ? 1 : 0) : Math.min(1, p);
  const left = goal != null ? Math.round(goal - value) : null;
  return (
    <div className="cal relative h-36 w-36 shrink-0">
      <svg viewBox="0 0 120 120" className="h-full w-full -rotate-90" aria-hidden>
        <circle cx="60" cy="60" r={r} fill="none" stroke="var(--surface-2)" strokeWidth="12" />
        <circle
          cx="60"
          cy="60"
          r={r}
          fill="none"
          stroke={over ? "var(--warning)" : p == null ? "var(--border)" : "var(--primary)"}
          strokeWidth="12"
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={c * (1 - shown)}
          className="transition-[stroke-dashoffset] duration-500"
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center" role="group" aria-label={goal ? `${value} of ${goal} calories` : `${value} calories`}>
        {left != null ? (
          <>
            <span className="font-display text-2xl font-bold tabular-nums">{Math.abs(left)}</span>
            <span className="text-xs text-muted">{left >= 0 ? "kcal left" : "kcal over"}</span>
            <span className="mt-0.5 text-[11px] text-muted tabular-nums">
              {value} / {goal}
            </span>
          </>
        ) : (
          <>
            <span className="font-display text-2xl font-bold tabular-nums">{value}</span>
            <span className="text-xs text-muted">kcal eaten</span>
          </>
        )}
      </div>
    </div>
  );
}

function MacroBar({ label, color, value, goal }: { label: string; color: string; value: number; goal: number | null }) {
  const v = Math.round(value);
  const p = progress(value, goal);
  return (
    <div>
      <div className="flex items-baseline justify-between text-sm">
        <span className="flex items-center gap-2 font-semibold">
          <span className="h-2.5 w-2.5 rounded-full" style={{ background: color }} aria-hidden />
          {label}
        </span>
        <span className="tabular-nums text-muted">
          <strong className="text-text">{v} g</strong>
          {goal ? <> / {goal} g{p != null && p < 1 ? ` · ${Math.round(goal - value)} g to go` : p != null && p >= 1 ? " · goal reached" : ""}</> : null}
        </span>
      </div>
      {p != null && (
        <div className="mt-1 h-2.5 overflow-hidden rounded-full bg-surface-2" role="progressbar" aria-valuenow={Math.round(p * 100)} aria-valuemin={0} aria-valuemax={100} aria-label={`${label} progress`}>
          <div className={cn("h-full rounded-full transition-[width] duration-500")} style={{ width: `${Math.min(100, p * 100)}%`, background: color }} />
        </div>
      )}
    </div>
  );
}
