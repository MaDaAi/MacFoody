"use client";

import Link from "next/link";

import { cn } from "@/lib/cn";
import { parseDollars } from "@/lib/money";
import { updatePrefs, useHydrated, useStore } from "@/lib/store";
import { ALLERGENS, DIETARY_TAGS } from "@/lib/types";
import { ALLERGEN_LABELS, ALLERGY_DISCLAIMER, DIET_LABELS } from "./dietary";
import { Card, Notice, Skeleton, buttonClass } from "./ui";

export function DietaryProfile() {
  const { prefs } = useStore();
  const hydrated = useHydrated();
  if (!hydrated) return <Skeleton className="h-80 w-full" />;
  const chip = (on: boolean) => cn("rounded-full border px-4 py-2 text-sm", on ? "border-primary bg-primary-soft font-semibold text-primary" : "border-border bg-surface");
  const query = new URLSearchParams();
  if (prefs.diets.length) query.set("diet", prefs.diets.join(","));
  if (prefs.excludeDiets.length) query.set("notdiet", prefs.excludeDiets.join(","));
  if (prefs.excludeAllergens.length) query.set("no", prefs.excludeAllergens.join(","));
  if (prefs.strict) query.set("strict", "1");
  return (
    <div className="space-y-6">
      <Card className="p-5">
        <h2 className="font-display text-lg font-bold">I eat</h2>
        <p className="text-sm text-muted">Only dishes McMaster officially classifies will match. We never guess from a dish&apos;s name.</p>
        <div className="mt-3 flex flex-wrap gap-2">
          {DIETARY_TAGS.filter((t) => t !== "kosher").map((t) => (
            <button key={t} type="button" aria-pressed={prefs.diets.includes(t)} onClick={() => updatePrefs({ diets: prefs.diets.includes(t) ? prefs.diets.filter((x) => x !== t) : [...prefs.diets, t], excludeDiets: prefs.excludeDiets.filter((x) => x !== t) })} className={chip(prefs.diets.includes(t))}>
              {DIET_LABELS[t]}
            </button>
          ))}
        </div>
      </Card>
      <Card className="p-5">
        <h2 className="font-display text-lg font-bold">I don&apos;t eat</h2>
        <p className="text-sm text-muted">
          Hide dishes McMaster labels as any of these, for example if you don&apos;t eat halal meat. Dishes without official labels can&apos;t be checked, so they show with a note (or are hidden in strict mode).
        </p>
        <div className="mt-3 flex flex-wrap gap-2">
          {DIETARY_TAGS.filter((t) => t !== "kosher").map((t) => {
            const on = prefs.excludeDiets.includes(t);
            return (
              <button
                key={t}
                type="button"
                aria-pressed={on}
                aria-label={`Don't eat ${DIET_LABELS[t]}`}
                onClick={() =>
                  updatePrefs({
                    excludeDiets: on ? prefs.excludeDiets.filter((x) => x !== t) : [...prefs.excludeDiets, t],
                    // Can't both want and exclude the same label.
                    diets: on ? prefs.diets : prefs.diets.filter((x) => x !== t),
                  })
                }
                className={chip(on)}
              >
                {DIET_LABELS[t]}
              </button>
            );
          })}
        </div>
      </Card>
      <Card className="p-5">
        <h2 className="font-display text-lg font-bold">I avoid</h2>
        <div className="mt-3 flex flex-wrap gap-2">
          {ALLERGENS.map((a) => (
            <button key={a} type="button" aria-pressed={prefs.excludeAllergens.includes(a)} onClick={() => updatePrefs({ excludeAllergens: prefs.excludeAllergens.includes(a) ? prefs.excludeAllergens.filter((x) => x !== a) : [...prefs.excludeAllergens, a] })} className={chip(prefs.excludeAllergens.includes(a))}>
              {ALLERGEN_LABELS[a]}
            </button>
          ))}
        </div>
        <label className="mt-4 flex items-start gap-2 text-sm">
          <input type="checkbox" checked={prefs.strict} onChange={(e) => updatePrefs({ strict: e.target.checked })} className="mt-0.5 h-4 w-4 accent-[var(--primary)]" />
          <span>
            <strong>Strict mode</strong>: hide any dish whose allergen or dietary information is unknown.
          </span>
        </label>
        <Notice tone="warning" className="mt-4">
          {ALLERGY_DISCLAIMER}
        </Notice>
      </Card>
      <Card className="p-5">
        <h2 className="font-display text-lg font-bold">Budget preference</h2>
        <label className="mt-2 block text-sm">
          <span className="font-semibold">Usual maximum price per item</span>
          <input
            inputMode="decimal"
            defaultValue={prefs.maxPriceCents != null ? (prefs.maxPriceCents / 100).toFixed(2) : ""}
            onBlur={(e) => updatePrefs({ maxPriceCents: e.target.value.trim() ? parseDollars(e.target.value) : null })}
            placeholder="No limit"
            className="mt-1 h-10 w-40 rounded-lg border border-border bg-bg px-2"
          />
        </label>
      </Card>
      <Link href={`/search?${query}`} className={buttonClass()}>
        See today&apos;s dishes that match
      </Link>
    </div>
  );
}
