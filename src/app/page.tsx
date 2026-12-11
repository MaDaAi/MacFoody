import { ArrowRight, Clock, Leaf, Sparkles } from "lucide-react";
import Link from "next/link";

import { FoodCard, FoodRail } from "@/components/food-card";
import { PersonalRail } from "@/components/personal-rail";
import { Badge, Card, EmptyState, Notice, SectionHeader } from "@/components/ui";
import { getDayHours, getMenuDay } from "@/lib/data";
import { formatRanges, openStateNow } from "@/lib/hours";
import { LOCATIONS } from "@/lib/locations";
import { recommend } from "@/lib/recommend";
import { getRatingStats } from "@/lib/supabase/public";
import { campusToday, formatDateLabel, relativeTime } from "@/lib/time";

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
  const [day, ratings] = await Promise.all([getMenuDay(today), getRatingStats()]);
  const items = day.items;

  const withHours = await Promise.all(
    LOCATIONS.filter((l) => !l.offCampus).map(async (l) => ({ loc: l, hours: await getDayHours(l.slug, today) })),
  );
  const open = withHours
    .map((x) => ({ ...x, state: openStateNow(x.hours) }))
    .filter((x) => x.state.state === "open")
    .sort((a, b) => Number(b.loc.hasOfficialMenu) - Number(a.loc.hasOfficialMenu));

  const value = recommend(items, NO_PREFS, "best_value", { ratings, limit: 10 });
  const affordable = recommend(items, NO_PREFS, "affordable", { ratings, limit: 10 });
  const protein = recommend(items, NO_PREFS, "high_protein", { ratings, limit: 10 });
  const topRated = recommend(items, NO_PREFS, "top_rated", { ratings, limit: 10 });
  const fresh = items.filter((i) => i.firstSeen === day.date && i.priceCents != null).slice(0, 10);
  const locationCounts = new Map<string, number>();
  items.forEach((i) => locationCounts.set(i.locationSlug, (locationCounts.get(i.locationSlug) ?? 0) + 1));

  return (
    <div className="space-y-10">
      <section className="relative overflow-hidden rounded-[1.6rem] bg-[linear-gradient(135deg,#7a003c_0%,#5c002d_55%,#3f001f_100%)] px-6 py-8 text-white shadow-card md:px-10 md:py-10">
        <div className="pointer-events-none absolute -right-20 -top-24 h-72 w-72 rounded-full bg-[#fdbf57]/25 blur-3xl" aria-hidden />
        <div className="pointer-events-none absolute -bottom-1 left-0 h-1.5 w-full bg-[#fdbf57]" aria-hidden />
        <p className="text-sm font-semibold text-[#fdbf57]">{formatDateLabel(day.date, today)} on campus</p>
        <h1 className="mt-1 max-w-2xl font-display text-3xl font-extrabold leading-tight tracking-tight md:text-5xl">
          Eat smarter at <span className="text-[#fdbf57]">Mac</span>.
        </h1>
        <p className="mt-3 max-w-xl text-sm text-white/85 md:text-base">
          {items.length > 0
            ? `${items.length.toLocaleString()} dishes across ${locationCounts.size} dining locations today, with prices, nutrition and allergens from McMaster's official nutrition site.`
            : "Today's menus haven't been published yet."}
        </p>
        <div className="mt-5 flex flex-wrap gap-2">
          <Link href="/search" className="inline-flex h-11 items-center gap-2 rounded-xl bg-[#fdbf57] px-4 text-sm font-bold text-[#3d2600] hover:bg-[#ffd182]">
            Browse today&apos;s menu <ArrowRight className="h-4 w-4" aria-hidden />
          </Link>
          <Link href="/tracker" className="inline-flex h-11 items-center gap-2 rounded-xl border border-white/40 px-4 text-sm font-bold text-white hover:bg-white/10">
            Plan my meal budget
          </Link>
        </div>
      </section>

      {day.isFallback && day.items.length > 0 && (
        <Notice tone="warning" title="Showing an older menu">
          Today&apos;s menu couldn&apos;t be loaded, so this is the menu for {formatDateLabel(day.date, today)}. It may be outdated.
        </Notice>
      )}
      {day.fetchedAt && (
        <p className="-mt-6 flex items-center gap-1.5 text-xs text-muted">
          <Clock className="h-3.5 w-3.5" aria-hidden /> Menu data updated {relativeTime(day.fetchedAt)} ·{" "}
          <a href="https://macnutrition.mcmaster.ca/Nutrition/ServiceMenuReport/Today" className="underline" rel="noopener noreferrer" target="_blank">
            official source
          </a>
        </p>
      )}

      <nav aria-label="Quick filters" className="scrollbar-none -mx-4 flex gap-2 overflow-x-auto px-4">
        {QUICK_FILTERS.map((f) => (
          <Link key={f.label} href={f.href} className="shrink-0 rounded-full border border-border bg-surface px-4 py-2 text-sm font-semibold shadow-card hover:border-accent-strong hover:bg-accent-soft">
            {f.label}
          </Link>
        ))}
      </nav>

      <PersonalRail />

      <section>
        <SectionHeader title="Open right now" subtitle="Official hours from Hospitality Services" href="/locations" linkLabel="All locations" />
        {open.length === 0 ? (
          <EmptyState title="Nothing is open at the moment">Check the directory for today&apos;s hours.</EmptyState>
        ) : (
          <div className="scrollbar-none -mx-4 flex gap-3 overflow-x-auto px-4 pb-1">
            {open.map(({ loc, hours, state }) => (
              <Link key={loc.slug} href={`/locations/${loc.slug}`} className="w-56 shrink-0 rounded-2xl border border-border bg-surface p-4 hover:border-primary">
                <div className="flex items-center gap-2">
                  <span className="h-2 w-2 rounded-full bg-success" aria-hidden />
                  <span className="text-xs font-semibold text-success">{state.label}</span>
                </div>
                <p className="mt-2 font-semibold">{loc.name}</p>
                <p className="truncate text-xs text-muted">{loc.building}</p>
                <p className="mt-2 text-xs text-muted">{formatRanges(hours)}</p>
                {locationCounts.get(loc.slug) ? <Badge className="mt-2">{locationCounts.get(loc.slug)} dishes today</Badge> : null}
              </Link>
            ))}
          </div>
        )}
      </section>

      {topRated.length > 0 && (
        <Rail title="Top rated by students" subtitle="Confidence-weighted, so one 5-star review can't top the list" href="/search?sort=rating" recs={topRated} ratings={ratings} />
      )}
      <Rail title="Best value" subtitle="Most protein per dollar on today's menu" href="/search?sort=protein_per_dollar" recs={value} ratings={ratings} />
      <Rail title="Affordable picks" subtitle="Mains and snacks under $8" href="/search?price_max=8&sort=price_asc" recs={affordable} ratings={ratings} />
      <Rail title="High protein" subtitle="25 g of protein or more" href="/search?protein_g_min=25&sort=protein_desc" recs={protein} ratings={ratings} />

      {fresh.length > 0 && (
        <section>
          <SectionHeader title="New on the menu" subtitle="First seen today" />
          <FoodRail>
            {fresh.map((i) => (
              <FoodCard key={i.id} item={i} stats={ratings.get(i.id)} />
            ))}
          </FoodRail>
        </section>
      )}

      <section>
        <SectionHeader title="Dining locations" subtitle="Where today's food is" href="/locations" />
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {LOCATIONS.filter((l) => l.hasOfficialMenu)
            .sort((a, b) => (locationCounts.get(b.slug) ?? 0) - (locationCounts.get(a.slug) ?? 0))
            .map((l) => (
              <Link key={l.slug} href={`/locations/${l.slug}`} className="flex items-center justify-between rounded-2xl border border-border bg-surface p-4 hover:border-primary">
                <div>
                  <p className="font-semibold">{l.name}</p>
                  <p className="text-xs text-muted">{l.building}</p>
                </div>
                <span className="text-sm font-bold text-primary">{locationCounts.get(l.slug) ?? 0}</span>
              </Link>
            ))}
        </div>
      </section>

      <Card className="flex flex-col items-start gap-3 bg-surface-2 p-6 md:flex-row md:items-center md:justify-between">
        <div className="flex gap-3">
          <Sparkles className="mt-1 h-5 w-5 text-primary" aria-hidden />
          <div>
            <p className="font-display text-lg font-bold">Know something we don&apos;t?</p>
            <p className="text-sm text-muted">Review dishes, upload real photos and help other students decide.</p>
          </div>
        </div>
        <Link href="/community" className="inline-flex h-11 items-center gap-2 rounded-xl bg-primary px-4 text-sm font-bold text-on-primary">
          <Leaf className="h-4 w-4" aria-hidden /> Visit the community
        </Link>
      </Card>
    </div>
  );
}

function Rail({
  title,
  subtitle,
  href,
  recs,
  ratings,
}: {
  title: string;
  subtitle: string;
  href: string;
  recs: ReturnType<typeof recommend>;
  ratings: Awaited<ReturnType<typeof getRatingStats>>;
}) {
  if (!recs.length) return null;
  return (
    <section>
      <SectionHeader title={title} subtitle={subtitle} href={href} />
      <FoodRail>
        {recs.map((r) => (
          <FoodCard key={r.item.id} item={r.item} stats={ratings.get(r.item.id)} reasons={r.reasons} />
        ))}
      </FoodRail>
    </section>
  );
}
