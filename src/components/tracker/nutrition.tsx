"use client";

import { useMemo, useState } from "react";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

import { cn } from "@/lib/cn";
import { NUTRIENT_LABELS, sumNutrition, validateGoals, type GoalCategory, type NutritionGoals } from "@/lib/nutrition";
import { setStore, type Store } from "@/lib/store";
import { addDays, campusToday } from "@/lib/time";
import type { NutrientKey } from "@/lib/types";
import { Button, Card, Notice, Stat } from "../ui";

const GOAL_KEYS: (keyof NutritionGoals & NutrientKey)[] = ["calories", "protein_g", "carbohydrate_g", "fat_g", "fibre_g", "sugar_g", "sodium_mg"];

const CATEGORIES: [GoalCategory, string][] = [
  ["balanced", "General balanced nutrition"],
  ["maintain", "Maintaining weight"],
  ["muscle", "Supporting muscle development"],
  ["athletic", "Supporting athletic performance"],
  ["custom", "Custom"],
];

/** Last 7 days: averages, a macro chart and the most logged foods. Today lives in the food log above. */
export function WeekSummary({ store }: { store: Store }) {
  const today = campusToday();
  const hideCal = store.prefs.hideCalories;
  const days = useMemo(() => Array.from({ length: 7 }, (_, i) => addDays(today, i - 6)), [today]);
  const weekly = days.map((d) => {
    const t = sumNutrition(store.diary.filter((e) => e.date === d).map((e) => e.nutrition)).values;
    return { day: d.slice(5), protein: Math.round(t.protein_g ?? 0), carbs: Math.round(t.carbohydrate_g ?? 0), fat: Math.round(t.fat_g ?? 0), calories: Math.round(t.calories ?? 0) };
  });
  const loggedDays = days.filter((d) => store.diary.some((e) => e.date === d)).length;
  const avg = (k: "protein" | "carbs" | "fat" | "calories") => (loggedDays ? Math.round(weekly.reduce((s, w) => s + w[k], 0) / loggedDays) : null);
  const frequent = useMemo(() => {
    const m = new Map<string, number>();
    store.diary.forEach((e) => m.set(e.name, (m.get(e.name) ?? 0) + 1));
    return [...m.entries()].sort((a, b) => b[1] - a[1]).slice(0, 5);
  }, [store.diary]);
  if (loggedDays === 0) return null;

  return (
    <section className="space-y-4">
      <h2 className="font-display text-lg font-bold">This week</h2>
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        {!hideCal && <Stat className="cal" label="Avg calories" value={avg("calories") ?? "—"} hint={`${loggedDays} of 7 days logged`} />}
        <Stat label="Avg protein" value={`${avg("protein")} g`} />
        <Stat label="Avg carbs" value={`${avg("carbs")} g`} />
        <Stat label="Avg fat" value={`${avg("fat")} g`} />
      </div>

      <Card className="p-5">
        <h3 className="font-semibold">Macros by day</h3>
        <div className="mt-3 h-52" role="img" aria-label="Stacked bars of grams of protein, carbs and fat per day">
          <ResponsiveContainer>
            <BarChart data={weekly} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
              <CartesianGrid vertical={false} stroke="var(--border)" />
              <XAxis dataKey="day" tick={{ fontSize: 11, fill: "var(--muted)" }} tickLine={false} axisLine={false} />
              <YAxis tick={{ fontSize: 11, fill: "var(--muted)" }} tickLine={false} axisLine={false} unit="g" />
              <Tooltip contentStyle={{ background: "var(--surface)", border: "1px solid var(--border)", borderRadius: 12 }} />
              <Bar dataKey="protein" stackId="m" fill="#c0264f" name="Protein (g)" />
              <Bar dataKey="carbs" stackId="m" fill="var(--accent)" name="Carbs (g)" />
              <Bar dataKey="fat" stackId="m" fill="var(--success)" name="Fat (g)" radius={[6, 6, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </Card>

      {frequent.length > 1 && (
        <Card className="p-5">
          <h3 className="font-semibold">You eat these the most</h3>
          <ul className="mt-2 space-y-1 text-sm">
            {frequent.map(([name, n]) => (
              <li key={name} className="flex justify-between gap-2">
                <span className="truncate">{name}</span>
                <span className="text-muted">{n}×</span>
              </li>
            ))}
          </ul>
        </Card>
      )}
    </section>
  );
}

export function GoalsForm({ store, onDone }: { store: Store; onDone: () => void }) {
  const [goals, setGoals] = useState<NutritionGoals>(store.goals);
  const v = validateGoals(goals, { under18: store.prefs.under18 });
  return (
    <form
      className="mt-4 space-y-3 rounded-xl bg-surface-2 p-4"
      onSubmit={(e) => {
        e.preventDefault();
        if (!v.ok) return;
        setStore((s) => ({ ...s, goals }));
        onDone();
      }}
    >
      <label className="block text-sm">
        <span className="font-semibold">Goal type</span>
        <select value={goals.category} onChange={(e) => setGoals((g) => ({ ...g, category: e.target.value as GoalCategory }))} className="mt-1 h-10 w-full rounded-lg border border-border bg-bg px-2">
          {CATEGORIES.map(([c, l]) => (
            <option key={c} value={c}>
              {l}
            </option>
          ))}
        </select>
      </label>
      <p className="text-xs text-muted">Set only the goals you want. MacFoody doesn&apos;t generate targets for you or support weight-loss plans.</p>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {GOAL_KEYS.filter((k) => !(store.prefs.hideCalories && k === "calories")).map((k) => (
          <label key={k} className={cn("text-xs text-muted", k === "calories" && "cal")}>
            {NUTRIENT_LABELS[k].label} ({NUTRIENT_LABELS[k].unit})
            <input
              type="number"
              min={0}
              value={goals[k] ?? ""}
              disabled={k === "calories" && store.prefs.under18}
              onChange={(e) => setGoals((g) => ({ ...g, [k]: e.target.value === "" ? null : Number(e.target.value) }))}
              className="mt-1 h-9 w-full rounded-lg border border-border bg-bg px-2 text-sm text-text"
            />
          </label>
        ))}
      </div>
      {v.errors.map((e) => (
        <Notice key={e} tone="danger">
          {e}
        </Notice>
      ))}
      {v.warnings.map((w) => (
        <Notice key={w} tone="warning">
          {w}
        </Notice>
      ))}
      <Button type="submit" size="sm" disabled={!v.ok}>
        Save goals
      </Button>
    </form>
  );
}
