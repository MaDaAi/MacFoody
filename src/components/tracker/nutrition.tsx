"use client";

import { useMemo, useState } from "react";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

import { cn } from "@/lib/cn";
import { NUTRIENT_LABELS, macroSplit, progress, sumNutrition, validateGoals, type GoalCategory, type NutritionGoals } from "@/lib/nutrition";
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

export function NutritionDashboard({ store }: { store: Store }) {
  const today = campusToday();
  const hideCal = store.prefs.hideCalories;
  const [editing, setEditing] = useState(false);
  const days = useMemo(() => Array.from({ length: 7 }, (_, i) => addDays(today, i - 6)), [today]);
  const todayTotals = sumNutrition(store.diary.filter((e) => e.date === today).map((e) => e.nutrition));
  const weekly = days.map((d) => {
    const t = sumNutrition(store.diary.filter((e) => e.date === d).map((e) => e.nutrition)).values;
    return { day: d.slice(5), protein: Math.round(t.protein_g ?? 0), carbs: Math.round(t.carbohydrate_g ?? 0), fat: Math.round(t.fat_g ?? 0), calories: Math.round(t.calories ?? 0) };
  });
  const loggedDays = days.filter((d) => store.diary.some((e) => e.date === d)).length;
  const avg = (k: "protein" | "carbs" | "fat" | "calories") => (loggedDays ? Math.round(weekly.reduce((s, w) => s + w[k], 0) / loggedDays) : null);
  const split = macroSplit(todayTotals.values);
  const frequent = useMemo(() => {
    const m = new Map<string, number>();
    store.diary.forEach((e) => m.set(e.name, (m.get(e.name) ?? 0) + 1));
    return [...m.entries()].sort((a, b) => b[1] - a[1]).slice(0, 6);
  }, [store.diary]);
  const g = store.goals;
  const keys = GOAL_KEYS.filter((k) => !(hideCal && k === "calories"));

  return (
    <div className="space-y-6">
      <Notice>MacFoody isn&apos;t a medical app. Nutrition values come from McMaster&apos;s published data; for personal advice, talk to a registered dietitian. You can turn tracking off or hide calories in Settings.</Notice>

      <Card className="p-5">
        <div className="flex items-center justify-between">
          <h3 className="font-display text-lg font-bold">Today</h3>
          <Button variant="secondary" size="sm" onClick={() => setEditing((e) => !e)}>
            {editing ? "Close" : "Set goals"}
          </Button>
        </div>
        {editing && <GoalsForm store={store} onDone={() => setEditing(false)} />}
        <ul className="mt-4 space-y-3">
          {keys.map((k) => {
            const v = todayTotals.values[k];
            const goal = g[k];
            const p = progress(v, goal);
            return (
              <li key={k} className={cn(k === "calories" && "cal")}>
                <div className="flex justify-between text-sm">
                  <span>{NUTRIENT_LABELS[k].label}</span>
                  <span className="tabular-nums text-muted">
                    <strong className="text-text">{Math.round(v ?? 0)}</strong>
                    {goal ? ` / ${goal}` : ""} {NUTRIENT_LABELS[k].unit}
                    {todayTotals.incomplete.includes(k) && " *"}
                  </span>
                </div>
                {p != null && (
                  <div className="mt-1 h-2 overflow-hidden rounded-full bg-surface-2" role="progressbar" aria-valuenow={Math.round(p * 100)} aria-valuemin={0} aria-valuemax={100} aria-label={`${NUTRIENT_LABELS[k].label} progress`}>
                    <div className="h-full rounded-full bg-primary" style={{ width: `${Math.min(100, p * 100)}%` }} />
                  </div>
                )}
              </li>
            );
          })}
        </ul>
        {todayTotals.incomplete.length > 0 && <p className="mt-2 text-xs text-muted">* Some foods didn&apos;t list this value, so the total may be higher.</p>}
        {split && (
          <p className="mt-4 text-sm text-muted">
            Energy split today: protein {Math.round(split.protein * 100)}% · carbs {Math.round(split.carbs * 100)}% · fat {Math.round(split.fat * 100)}%
          </p>
        )}
      </Card>

      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        {!hideCal && <Stat className="cal" label="Avg calories (7d)" value={avg("calories") ?? "—"} hint={`${loggedDays} days logged`} />}
        <Stat label="Avg protein (7d)" value={avg("protein") != null ? `${avg("protein")} g` : "—"} />
        <Stat label="Avg carbs (7d)" value={avg("carbs") != null ? `${avg("carbs")} g` : "—"} />
        <Stat label="Avg fat (7d)" value={avg("fat") != null ? `${avg("fat")} g` : "—"} />
      </div>

      <Card className="p-5">
        <h3 className="font-display text-lg font-bold">Macros this week</h3>
        <div className="mt-3 h-56" role="img" aria-label="Stacked bars of grams of protein, carbs and fat per day">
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

      {frequent.length > 0 && (
        <Card className="p-5">
          <h3 className="font-display text-lg font-bold">Most logged</h3>
          <ul className="mt-2 space-y-1 text-sm">
            {frequent.map(([name, n]) => (
              <li key={name} className="flex justify-between">
                <span className="truncate">{name}</span>
                <span className="text-muted">{n}×</span>
              </li>
            ))}
          </ul>
        </Card>
      )}
    </div>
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
