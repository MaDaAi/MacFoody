"use client";

import { Heart } from "lucide-react";

import { cn } from "@/lib/cn";
import { updatePrefs, useHydrated, useStore } from "@/lib/store";
import { buttonClass } from "./ui";

export function FavouriteLocationButton({ slug }: { slug: string }) {
  const { prefs } = useStore();
  const hydrated = useHydrated();
  const on = hydrated && prefs.favouriteLocations.includes(slug);
  return (
    <button
      type="button"
      aria-pressed={on}
      onClick={() => updatePrefs({ favouriteLocations: on ? prefs.favouriteLocations.filter((s) => s !== slug) : [...prefs.favouriteLocations, slug] })}
      className={cn(buttonClass("secondary", "sm"), on && "text-primary")}
    >
      <Heart className={cn("h-4 w-4", on && "fill-primary")} aria-hidden /> {on ? "Favourite" : "Add to favourites"}
    </button>
  );
}
