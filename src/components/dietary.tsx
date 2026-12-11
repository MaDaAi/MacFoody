import { CheckCircle2, CircleHelp, ShieldAlert } from "lucide-react";

import { cn } from "@/lib/cn";
import type { Allergen, DietaryTag, MenuItem } from "@/lib/types";

export const DIET_LABELS: Record<DietaryTag, string> = {
  halal: "Halal",
  vegan: "Vegan",
  vegetarian: "Vegetarian",
  gluten_free: "Gluten-free",
  kosher: "Kosher",
};

export const ALLERGEN_LABELS: Record<Allergen, string> = {
  sesame: "Sesame",
  soy: "Soy",
  peanuts: "Peanuts",
  mustard: "Mustard",
  milk: "Milk",
  wheat: "Wheat",
  fish: "Fish",
  eggs: "Egg",
  tree_nuts: "Tree nuts",
  gluten: "Gluten",
  shellfish: "Shellfish",
  sulphites: "Sulphites",
};

const DIET_STYLE: Record<DietaryTag, string> = {
  halal: "bg-[#e6f4ee] text-[#0f6b45] dark:bg-[#10291f] dark:text-[#6ee7b7]",
  vegan: "bg-[#eaf6dd] text-[#3f6b12] dark:bg-[#1b2a0e] dark:text-[#a3e635]",
  vegetarian: "bg-[#eef7e6] text-[#4d6b1f] dark:bg-[#1f2a12] dark:text-[#bef264]",
  gluten_free: "bg-accent-soft text-warning",
  kosher: "bg-[#e8eefb] text-[#2747a3] dark:bg-[#141d36] dark:text-[#93b4ff]",
};

export function DietBadges({ tags, size = "sm" }: { tags: DietaryTag[]; size?: "sm" | "md" }) {
  if (!tags.length) return null;
  return (
    <ul className="flex flex-wrap gap-1" aria-label="Official dietary classifications">
      {tags.map((t) => (
        <li
          key={t}
          className={cn("rounded-full font-semibold", DIET_STYLE[t], size === "sm" ? "px-2 py-0.5 text-[11px]" : "px-2.5 py-1 text-xs")}
          title={`Officially classified ${DIET_LABELS[t]} on the McMaster nutrition site`}
        >
          {DIET_LABELS[t]}
        </li>
      ))}
    </ul>
  );
}

export function AllergenSummary({ item, highlight = [] }: { item: Pick<MenuItem, "allergens" | "allergenStatus">; highlight?: Allergen[] }) {
  if (item.allergenStatus === "unknown") {
    return (
      <p className="flex items-center gap-1.5 text-xs text-warning">
        <CircleHelp className="h-3.5 w-3.5" aria-hidden /> Allergen info unavailable
      </p>
    );
  }
  if (item.allergenStatus === "declared_none") {
    return (
      <p className="flex items-center gap-1.5 text-xs text-muted">
        <CheckCircle2 className="h-3.5 w-3.5" aria-hidden /> No allergens declared
      </p>
    );
  }
  return (
    <p className="flex items-start gap-1.5 text-xs text-muted">
      <ShieldAlert className="mt-px h-3.5 w-3.5 shrink-0" aria-hidden />
      <span>
        Contains:{" "}
        {item.allergens.map((a, i) => (
          <span key={a} className={cn(highlight.includes(a) && "font-bold text-danger")}>
            {ALLERGEN_LABELS[a]}
            {i < item.allergens.length - 1 ? ", " : ""}
          </span>
        ))}
      </span>
    </p>
  );
}

export const ALLERGY_DISCLAIMER =
  "Allergen and dietary data comes from McMaster's official nutrition site. Recipes and suppliers change and cross-contamination is possible in shared kitchens, so please confirm with a Hospitality Services manager before ordering if you have a serious allergy.";
