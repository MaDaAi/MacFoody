import Link from "next/link";

import { DailyWelcome, type WelcomePick } from "@/components/daily-welcome";
import { DataSourceStamp } from "@/components/data-source-stamp";
import { FoodCard, FoodRail } from "@/components/food-card";
import { PersonalRail } from "@/components/personal-rail";
import { TrySomethingNew } from "@/components/try-something-new";
import { Notice, SectionHeader } from "@/components/ui";
import { OpenNowRail } from "@/components/open-status";
import { getHours, getMenuDay } from "@/lib/data";
import { hoursAround } from "@/lib/hours";
import { LOCATIONS } from "@/lib/locations";
import { recommend } from "@/lib/recommend";
import { getRatingStats } from "@/lib/supabase/public";
import { campusToday, formatDateLabel } from "@/lib/time";

export const revalidate = 300;

const QUICK_FILTERS = [
  { label: "Halal", href: "/search?diet=halal" },
  { label: "Vegetarian", href: "/search?diet=vegetarian" },
  { label: "Vegan", href: "/search?diet=vegan" },
  { label: "Gluten-free", href: "/search?diet=gluten_free" },
  { label: "No milk", href: "/search?no=milk" },
  { label: "No nuts", href: "/search?no=peanuts,tree_nuts" },
  { label: "Under $8", href: "/search?price_max=8&sort=price_asc" },
  { label: "30g+ protein", href: "/search?protein_g_min=30&sort=protein_desc" },
];

const NO_PREFS = { diets: [], excludeAllergens: [], strict: false, favouriteIds: [], favouriteLocations: [] };

export default async function ExplorePage() {
  const today = campusToday();
  const [day, ratings, hoursDoc] = await Promise.all([getMenuDay(today), getRatingStats(), getHours()]);
  const items = day.items;

  const value = recommend(items, NO_PREFS, "best_value", { ratings, limit: 10 });
  const affordable = recommend(items, NO_PREFS, "affordable", { ratings, limit: 10 });
  const protein = recommend(items, NO_PREFS, "high_protein", { ratings, limit: 10 });
  const topRated = recommend(items, NO_PREFS, "top_rated", { ratings, limit: 10 });
  const fresh = items.filter((i) => i.firstSeen === day.date && i.priceCents != null).slice(0, 10);
  const locationCounts = new Map<string, number>();
  items.forEach((i) => locationCounts.set(i.locationSlug, (locationCounts.get(i.locationSlug) ?? 0) + 1));
  const spots = LOCATIONS.filter((l) => !l.offCampus).map((l) => ({
    slug: l.slug,
    name: l.name,
    building: l.building,
    hasOfficialMenu: l.hasOfficialMenu,
    dishes: locationCounts.get(l.slug) ?? 0,
    days: hoursAround(hoursDoc?.locations[l.slug]?.days, today),
  }));
  const renderedAt = new Date().toISOString();
  const picks = welcomePicks(items);

  return (
    <div className="space-y-8">
      {!day.isFallback && items.length > 0 && (
        <DailyWelcome date={day.date} dateLabel={new Date(`${day.date}T12:00:00Z`).toLocaleDateString("en-CA", { weekday: "long", month: "long", day: "numeric", timeZone: "UTC" })} picks={picks} />
      )}
      <h1 className="font-display text-2xl font-extrabold tracking-tight">{day.isFallback ? "Latest menu" : "Today's menu"}</h1>

      {day.isFallback && day.items.length > 0 && (
        <Notice tone="warning">Today&apos;s menu isn&apos;t out yet. Showing the menu from {formatDateLabel(day.date, today)}.</Notice>
      )}

      <nav aria-label="Quick filters" className="scrollbar-none -mx-4 -mt-4 flex gap-2 overflow-x-auto px-4">
        {QUICK_FILTERS.map((f) => (
          <Link key={f.label} href={f.href} className="shrink-0 rounded-full border border-border bg-surface px-4 py-2 text-sm font-semibold shadow-card hover:border-accent-strong hover:bg-accent-soft">
            {f.label}
          </Link>
        ))}
      </nav>

      <PersonalRail />

      <TrySomethingNew />

      <section>
        <SectionHeader title="Open now" href="/locations" linkLabel="All locations" />
        <OpenNowRail spots={spots} at={renderedAt} />
      </section>

      {topRated.length > 0 && (
        <Rail title="Top rated" href="/search?sort=rating" recs={topRated} ratings={ratings} />
      )}
      <Rail title="Most protein per dollar" href="/search?sort=protein_per_dollar" recs={value} ratings={ratings} />
      <Rail title="Under $8" href="/search?price_max=8&sort=price_asc" recs={affordable} ratings={ratings} />
      <Rail title="High protein" href="/search?protein_g_min=25&sort=protein_desc" recs={protein} ratings={ratings} />

      {fresh.length > 0 && (
        <section>
          <SectionHeader title="New today" />
          <FoodRail>
            {fresh.map((i) => (
              <FoodCard key={i.id} item={i} stats={ratings.get(i.id)} />
            ))}
          </FoodRail>
        </section>
      )}

      <DataSourceStamp compact what="Menus, prices and nutrition" fetchedAt={day.fetchedAt} sourceUrl={day.sourceUrl} />
    </div>
  );
}

function Rail({
  title,
  href,
  recs,
  ratings,
}: {
  title: string;
  href: string;
  recs: ReturnType<typeof recommend>;
  ratings: Awaited<ReturnType<typeof getRatingStats>>;
}) {
  if (!recs.length) return null;
  return (
    <section>
      <SectionHeader title={title} href={href} />
      <FoodRail>
        {recs.map((r) => (
          <FoodCard key={r.item.id} item={r.item} stats={ratings.get(r.item.id)} reasons={r.reasons} />
        ))}
      </FoodRail>
    </section>
  );
}

/**
 * Three picks for the daily card, from real meals only (not toppings or sides):
 * most protein per dollar, most filling for the price, and the cheapest full meal.
 */
function welcomePicks(items: Awaited<ReturnType<typeof getMenuDay>>["items"]): WelcomePick[] {
  const meals = items.filter((i) => i.priceCents != null && i.priceCents >= 400 && (i.nutrition.calories ?? 0) >= 400);
  const per = (i: (typeof meals)[number], v: number | null | undefined) => (v ?? 0) / (i.priceCents! / 100);
  const used = new Set<string>();
  const best = (list: typeof meals, score: (i: (typeof meals)[number]) => number, why: string): WelcomePick[] => {
    const top = list.filter((i) => !used.has(i.id)).sort((a, b) => score(b) - score(a))[0];
    if (!top) return [];
    used.add(top.id);
    return [{ id: top.id, name: top.name, where: top.locationName, priceCents: top.priceCents, why }];
  };
  return [
    ...best(meals, (i) => per(i, i.nutrition.protein_g), "Most protein per dollar"),
    ...best(meals, (i) => per(i, i.nutrition.calories), "Most filling for the price"),
    ...best(meals.filter((i) => (i.nutrition.calories ?? 0) >= 500 && (i.nutrition.protein_g ?? 0) >= 20), (i) => -i.priceCents!, "Cheapest full meal"),
  ];
}
