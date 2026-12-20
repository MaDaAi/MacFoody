"use client";

import { cn } from "@/lib/cn";

/** Optional meal tags. Entries without one are plain "general" log items. */
export const MEAL_TAGS = ["breakfast", "lunch", "dinner", "snack"] as const;
export const GENERAL_MEAL = "general";

/** Optional meal tag picker: nothing selected means a plain log entry. */
export function MealTagPicker({ value, onChange }: { value: string; onChange: (meal: string) => void }) {
  return (
    <fieldset>
      <legend className="mb-1.5 text-sm">
        <span className="font-semibold">Meal</span> <span className="text-muted">(optional)</span>
      </legend>
      <div className="flex flex-wrap gap-1.5">
        {MEAL_TAGS.map((m) => {
          const on = value === m;
          return (
            <button
              key={m}
              type="button"
              aria-pressed={on}
              onClick={() => onChange(on ? GENERAL_MEAL : m)}
              className={cn("min-h-8 rounded-full border px-3 text-sm capitalize", on ? "border-primary bg-primary-soft font-semibold text-primary" : "border-border text-muted hover:text-text")}
            >
              {m}
            </button>
          );
        })}
      </div>
    </fieldset>
  );
}
