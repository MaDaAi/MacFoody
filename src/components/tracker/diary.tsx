"use client";

import { BookmarkPlus, ChevronLeft, ChevronRight, Plus, Trash2, X } from "lucide-react";
import Link from "next/link";
import { useState } from "react";

import { cn } from "@/lib/cn";
import { scaleNutrition, sumNutrition } from "@/lib/nutrition";
import { setStore, uid, type DiaryEntry, type Store } from "@/lib/store";
import { addDays, campusToday, formatDateLabel } from "@/lib/time";
import type { Nutrition } from "@/lib/types";
import { Button, Card, EmptyState } from "../ui";
import { DaySummary } from "./day-summary";
import { GENERAL_MEAL, MEAL_TAGS, MealTagPicker } from "./meal-tag";
import { GoalsForm } from "./nutrition";

export function Diary({ store }: { store: Store }) {
  const today = campusToday();
  const [date, setDate] = useState(today);
  const [adding, setAdding] = useState(false);
  const [editingGoals, setEditingGoals] = useState(false);
  const entries = store.diary.filter((e) => e.date === date);
  const total = sumNutrition(entries.map((e) => e.nutrition)).values;
  // Only show meal headings when the user actually tagged something.
  const tagged = entries.some((e) => e.meal && e.meal !== GENERAL_MEAL);
  const order = [...MEAL_TAGS, ...new Set(entries.map((e) => e.meal).filter((m) => m && m !== GENERAL_MEAL && !(MEAL_TAGS as readonly string[]).includes(m))), GENERAL_MEAL];
  const groups = tagged
    ? order.map((meal) => ({ meal, list: entries.filter((e) => (e.meal || GENERAL_MEAL) === meal) })).filter((g) => g.list.length > 0)
    : [{ meal: GENERAL_MEAL, list: entries }];

  function saveMeal(meal: string, items: DiaryEntry[]) {
    if (!items.length) return;
    const suggested = meal === GENERAL_MEAL ? "My usual" : `${meal[0].toUpperCase()}${meal.slice(1)} combo`;
    const name = prompt("Name this saved meal", suggested);
    if (!name) return;
    setStore((s) => ({
      ...s,
      savedMeals: [
        ...s.savedMeals,
        { id: uid(), name: name.slice(0, 60), items: items.map((e) => ({ ref: { foodId: e.foodId, name: e.name, locationSlug: e.locationSlug, locationName: e.locationName }, servings: e.servings, perServing: e.perServing })) },
      ],
    }));
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2">
        <Button variant="ghost" size="sm" onClick={() => setDate((d) => addDays(d, -1))} aria-label="Previous day">
          <ChevronLeft className="h-4 w-4" />
        </Button>
        <label className="text-center">
          <span className="block font-display text-lg font-bold">{formatDateLabel(date, today)}</span>
          <input type="date" value={date} max={today} onChange={(e) => e.target.value && setDate(e.target.value)} className="text-xs text-muted" aria-label="Diary date" />
        </label>
        <Button variant="ghost" size="sm" disabled={date >= today} onClick={() => setDate((d) => addDays(d, 1))} aria-label="Next day">
          <ChevronRight className="h-4 w-4" />
        </Button>
      </div>

      <Card className="p-5">
        <DaySummary totals={total} goals={store.goals} hideCalories={store.prefs.hideCalories} onSetGoals={() => setEditingGoals(true)} />
        {editingGoals ? (
          <GoalsForm store={store} onDone={() => setEditingGoals(false)} />
        ) : (
          (store.goals.calories || store.goals.protein_g || store.goals.carbohydrate_g || store.goals.fat_g) && (
            <button type="button" onClick={() => setEditingGoals(true)} className="mt-4 inline-flex min-h-6 items-center text-xs font-semibold text-primary hover:underline">
              Change goals
            </button>
          )
        )}
      </Card>

      <Card className="p-4">
        <div className="flex items-center justify-between gap-2">
          <h3 className="font-semibold">{entries.length ? `What you ate (${entries.length})` : "What you ate"}</h3>
          <div className="flex items-center gap-1">
            {!tagged && entries.length > 1 && (
              <Button variant="ghost" size="sm" onClick={() => saveMeal(GENERAL_MEAL, entries)} aria-label="Save these as a meal">
                <BookmarkPlus className="h-4 w-4" />
              </Button>
            )}
            <Button size="sm" variant={adding ? "secondary" : "primary"} onClick={() => setAdding((a) => !a)}>
              {adding ? <X className="h-4 w-4" aria-hidden /> : <Plus className="h-4 w-4" aria-hidden />} {adding ? "Close" : "Add food"}
            </Button>
          </div>
        </div>
        {adding && <AddFood store={store} date={date} onDone={() => setAdding(false)} />}
        {entries.length === 0 ? (
          <p className="mt-2 text-sm text-muted">
            Nothing logged {date === today ? "today" : "this day"}. Tap <strong>Log</strong> on any dish, or{" "}
            <Link href="/search" className="inline-flex min-h-6 items-center font-semibold text-primary hover:underline">
              find something to eat
            </Link>
            .
          </p>
        ) : (
          groups.map(({ meal, list }) => (
            <section key={meal} className="mt-3">
              {tagged && (
                <div className="flex items-center justify-between">
                  <h4 className="text-xs font-semibold uppercase tracking-wide text-muted">{meal === GENERAL_MEAL ? "Other" : meal}</h4>
                  {list.length > 1 && (
                    <Button variant="ghost" size="sm" onClick={() => saveMeal(meal, list)} aria-label={meal === GENERAL_MEAL ? "Save these as a meal" : `Save ${meal} as a meal`}>
                      <BookmarkPlus className="h-4 w-4" />
                    </Button>
                  )}
                </div>
              )}
              <ul className="divide-y divide-border">
                {list.map((e) => (
                  <EntryRow key={e.id} e={e} />
                ))}
              </ul>
            </section>
          ))
        )}
      </Card>
    </div>
  );
}

function EntryRow({ e }: { e: DiaryEntry }) {
  return (
    <li className="flex items-center gap-3 py-2 text-sm">
      <div className="min-w-0 flex-1">
        {e.foodId ? (
          <Link href={`/food/${e.foodId}`} className="font-semibold hover:underline">
            {e.name}
          </Link>
        ) : (
          <span className="font-semibold">{e.name}</span>
        )}
        <p className="text-xs text-muted">
          {e.locationName ? `${e.locationName} · ` : ""}
          <span className="cal">{Math.round(e.nutrition.calories ?? 0)} kcal · </span>
          {Math.round(e.nutrition.protein_g ?? 0)} g protein
        </p>
      </div>
      <label className="flex items-center gap-1 text-xs text-muted">
        <span className="sr-only">Servings</span>
        <input
          type="number"
          min={0.25}
          step={0.25}
          value={e.servings}
          onChange={(ev) => {
            const servings = Math.max(0.25, Number(ev.target.value) || 1);
            // Scale from the stored snapshot so later recipe changes never alter past entries.
            setStore((s) => ({ ...s, diary: s.diary.map((x) => (x.id === e.id ? { ...x, servings, nutrition: scaleNutrition(x.perServing, servings) } : x)) }));
          }}
          className="h-8 w-16 rounded-lg border border-border bg-bg px-2 text-text"
        />
        ×
      </label>
      <button type="button" onClick={() => setStore((s) => ({ ...s, diary: s.diary.filter((x) => x.id !== e.id) }))} aria-label={`Remove ${e.name}`} className="text-muted hover:text-danger">
        <Trash2 className="h-4 w-4" />
      </button>
    </li>
  );
}

function AddFood({ store, date, onDone }: { store: Store; date: string; onDone: () => void }) {
  const [meal, setMeal] = useState<string>(GENERAL_MEAL);
  const [tab, setTab] = useState<"recent" | "saved" | "custom">("recent");
  const [name, setName] = useState("");
  const [vals, setVals] = useState({ calories: "", protein_g: "", carbohydrate_g: "", fat_g: "" });
  const recent = [...new Map([...store.diary].reverse().map((e) => [e.foodId ?? e.name, e])).values()].slice(0, 8);

  const add = (entry: Omit<DiaryEntry, "id" | "date" | "meal" | "loggedAt">) =>
    setStore((s) => ({ ...s, diary: [...s.diary, { ...entry, id: uid(), date, meal, loggedAt: new Date().toISOString() }] }));

  return (
    <div className="mt-3 space-y-3 rounded-xl bg-surface-2 p-3">
      <MealTagPicker value={meal} onChange={setMeal} />
      <div role="tablist" className="flex gap-1 text-sm">
        {(["recent", "saved", "custom"] as const).map((t) => (
          <button key={t} role="tab" aria-selected={tab === t} type="button" onClick={() => setTab(t)} className={cn("rounded-full px-3 py-1 capitalize", tab === t ? "bg-surface font-semibold" : "text-muted")}>
            {t === "saved" ? "Saved meals" : t === "custom" ? "Custom food" : "Recent"}
          </button>
        ))}
      </div>
      {tab === "recent" &&
        (recent.length === 0 ? (
          <p className="text-sm text-muted">
            Log campus food from any dish page with the <strong>Log</strong> button, or add a custom food.
          </p>
        ) : (
          <ul className="space-y-1">
            {recent.map((e) => (
              <li key={e.id}>
                <button
                  type="button"
                  className="w-full rounded-lg px-2 py-1.5 text-left text-sm hover:bg-surface"
                  onClick={() => {
                    add({ foodId: e.foodId, name: e.name, locationSlug: e.locationSlug, locationName: e.locationName, servings: 1, perServing: e.perServing, nutrition: scaleNutrition(e.perServing, 1), source: e.source });
                    onDone();
                  }}
                >
                  {e.name} <span className="text-xs text-muted">{e.locationName}</span>
                </button>
              </li>
            ))}
          </ul>
        ))}
      {tab === "saved" &&
        (store.savedMeals.length === 0 ? (
          <EmptyState title="No saved meals">Use the bookmark icon on a meal to save the combination.</EmptyState>
        ) : (
          <ul className="space-y-1">
            {store.savedMeals.map((m) => (
              <li key={m.id} className="flex items-center gap-2">
                <button
                  type="button"
                  className="flex-1 rounded-lg px-2 py-1.5 text-left text-sm hover:bg-surface"
                  onClick={() => {
                    m.items.forEach((i) => add({ ...i.ref, servings: i.servings, perServing: i.perServing, nutrition: scaleNutrition(i.perServing, i.servings), source: "saved_meal" }));
                    onDone();
                  }}
                >
                  {m.name} <span className="text-xs text-muted">({m.items.length} items)</span>
                </button>
                <button type="button" aria-label={`Delete saved meal ${m.name}`} onClick={() => setStore((s) => ({ ...s, savedMeals: s.savedMeals.filter((x) => x.id !== m.id) }))} className="text-muted hover:text-danger">
                  <Trash2 className="h-4 w-4" />
                </button>
              </li>
            ))}
          </ul>
        ))}
      {tab === "custom" && (
        <form
          className="space-y-2"
          onSubmit={(e) => {
            e.preventDefault();
            const per: Nutrition = Object.fromEntries(Object.entries(vals).map(([k, v]) => [k, v === "" ? null : Math.max(0, Number(v))]));
            add({ name: name.trim().slice(0, 80), servings: 1, perServing: per, nutrition: per, source: "custom" });
            onDone();
          }}
        >
          <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Food name (e.g. Homemade sandwich)" required aria-label="Food name" className="h-10 w-full rounded-lg border border-border bg-bg px-2 text-sm" />
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {(
              [
                ["calories", "Calories"],
                ["protein_g", "Protein g"],
                ["carbohydrate_g", "Carbs g"],
                ["fat_g", "Fat g"],
              ] as const
            ).map(([k, l]) => (
              <label key={k} className={cn("text-xs text-muted", k === "calories" && "cal")}>
                {l}
                <input type="number" min={0} value={vals[k]} onChange={(e) => setVals((v) => ({ ...v, [k]: e.target.value }))} className="mt-1 h-9 w-full rounded-lg border border-border bg-bg px-2 text-sm text-text" />
              </label>
            ))}
          </div>
          <p className="text-xs text-muted">Leave a value blank if you don&apos;t know it. We never guess.</p>
          <Button type="submit" size="sm">
            {meal === GENERAL_MEAL ? "Add" : `Add to ${meal}`}
          </Button>
        </form>
      )}
    </div>
  );
}
