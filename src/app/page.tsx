import Link from "next/link";

import { DailyWelcome, type WelcomePick } from "@/components/daily-welcome";
import { DataSourceStamp } from "@/components/data-source-stamp";
import { FoodCard, FoodRail } from "@/components/food-card";
import { PersonalRail } from "@/components/personal-rail";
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
  const pick = (i: (typeof items)[number], why: string): WelcomePick => ({ id: i.id, name: i.name, where: i.locationName, priceCents: i.priceCents, why });
  const picks: WelcomePick[] = [
    ...(value[0] ? [pick(value[0].item, "Most protein per dollar")] : []),
    ...(fresh[0] ? [pick(fresh[0], "New today")] : topRated[0] ? [pick(topRated[0].item, "Top rated")] : []),
  ];

  return (
    <div className="space-y-8">
      {!day.isFallback && items.length > 0 && (
        <DailyWelcome date={day.date} dateLabel={new Date(`${day.date}T12:00:00Z`).toLocaleDateString("en-CA", { weekday: "long", month: "long", day: "numeric", timeZone: "UTC" })} dishes={items.length} fresh={items.filter((i) => i.firstSeen === day.date).length} cheap={items.filter((i) => i.priceCents != null && i.priceCents <= 800).length} spots={spots.map((x) => x.days)} picks={picks} />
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
