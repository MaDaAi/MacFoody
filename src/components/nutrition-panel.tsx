import { proteinPerDollar } from "@/lib/filters";
import { NUTRIENT_LABELS, macroSplit } from "@/lib/nutrition";
import type { NutrientKey, Nutrition } from "@/lib/types";
import { Card, Notice } from "./ui";

const ROWS: NutrientKey[] = [
  "calories",
  "fat_g",
  "saturated_fat_g",
  "cholesterol_mg",
  "sodium_mg",
  "carbohydrate_g",
  "fibre_g",
  "sugar_g",
  "protein_g",
  "vitamin_c_mg",
  "calcium_mg",
  "iron_mg",
];

function fmt(v: number | null | undefined, unit: string) {
  if (v == null) return <span className="text-muted">Not listed</span>;
  const rounded = v >= 100 ? Math.round(v) : Math.round(v * 10) / 10;
  return (
    <>
      {rounded.toLocaleString()}
      <span className="ml-0.5 text-xs text-muted">{unit}</span>
    </>
  );
}

export function NutritionPanel({ nutrition, servingLabel, priceCents, suspect = false }: { nutrition: Nutrition; servingLabel: string; priceCents: number | null; suspect?: boolean }) {
  const split = suspect ? null : macroSplit(nutrition);
  const ppd = proteinPerDollar({ nutrition, priceCents, nutritionSuspect: suspect } as Parameters<typeof proteinPerDollar>[0]);
  return (
    <Card className="p-5">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <h2 className="font-display text-lg font-bold">Nutrition</h2>
        <p className="text-xs text-muted">Per {servingLabel} · official values</p>
      </div>
      {suspect && (
        <Notice tone="warning" className="mt-3" title="These official numbers don't add up">
          McMaster&apos;s nutrition site lists values that can&apos;t be right for one serving (it may be a whole batch). We show them as published but leave this dish out of nutrition rankings and filters. Use the report button if you know the correct values.
        </Notice>
      )}
      <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
        {(["calories", "protein_g", "carbohydrate_g", "fat_g"] as const).map((k) => (
          <div key={k} className={k === "calories" ? "cal rounded-xl bg-surface-2 p-3" : "rounded-xl bg-surface-2 p-3"}>
            <p className="text-xs text-muted">{NUTRIENT_LABELS[k].label}</p>
            <p className="font-display text-xl font-bold tabular-nums">{fmt(nutrition[k], NUTRIENT_LABELS[k].unit)}</p>
          </div>
        ))}
      </div>
      {split && (
        <div className="mt-4">
          <div className="flex h-2.5 overflow-hidden rounded-full" role="img" aria-label={`Energy from protein ${Math.round(split.protein * 100)}%, carbs ${Math.round(split.carbs * 100)}%, fat ${Math.round(split.fat * 100)}%`}>
            <span className="bg-[#c0264f]" style={{ width: `${split.protein * 100}%` }} />
            <span className="bg-accent" style={{ width: `${split.carbs * 100}%` }} />
            <span className="bg-success" style={{ width: `${split.fat * 100}%` }} />
          </div>
          <p className="mt-1.5 flex flex-wrap gap-3 text-xs text-muted">
            <span><span className="mr-1 inline-block h-2 w-2 rounded-full bg-[#c0264f]" />Protein {Math.round(split.protein * 100)}%</span>
            <span><span className="mr-1 inline-block h-2 w-2 rounded-full bg-accent" />Carbs {Math.round(split.carbs * 100)}%</span>
            <span><span className="mr-1 inline-block h-2 w-2 rounded-full bg-success" />Fat {Math.round(split.fat * 100)}%</span>
            {ppd != null && <span className="ml-auto font-semibold text-text">{ppd.toFixed(1)} g protein per $</span>}
          </p>
        </div>
      )}
      <table className="mt-4 w-full text-sm">
        <caption className="sr-only">Full nutrition facts</caption>
        <tbody>
          {ROWS.map((k) => (
            <tr key={k} className={k === "calories" ? "cal border-t border-border" : "border-t border-border"}>
              <th scope="row" className="py-1.5 text-left font-normal text-muted">
                {NUTRIENT_LABELS[k].label}
              </th>
              <td className="py-1.5 text-right tabular-nums">{fmt(nutrition[k], NUTRIENT_LABELS[k].unit)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="mt-3 text-xs text-muted">MacFoody is not a medical app. Values come from the official source and are not verified by us.</p>
    </Card>
  );
}
