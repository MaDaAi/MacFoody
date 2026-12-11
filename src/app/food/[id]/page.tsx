import { CalendarDays, ExternalLink, MapPin } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { ALLERGEN_LABELS, ALLERGY_DISCLAIMER, AllergenSummary, DietBadges } from "@/components/dietary";
import { CompareButton, FavouriteButton, LogButton, ShareButton } from "@/components/food-actions";
import { FoodCard, FoodRail } from "@/components/food-card";
import { NutritionPanel } from "@/components/nutrition-panel";
import { PriceHistoryChart } from "@/components/price-history";
import { RatingSummary } from "@/components/rating-summary";
import { ReportButton } from "@/components/report-button";
import { ReviewList } from "@/components/review-list";
import { Badge, Card, Notice, SectionHeader } from "@/components/ui";
import { getFoodItem, getMenuDay } from "@/lib/data";
import { normalizeText } from "@/lib/filters";
import { getLocation } from "@/lib/locations";
import { mealPlanCharge } from "@/lib/budget";
import { formatCents } from "@/lib/money";
import { getRatingStats } from "@/lib/supabase/public";
import { campusToday, formatDateLabel, relativeTime } from "@/lib/time";

export const revalidate = 600;

const ID_RE = /^[a-z0-9-]{3,120}$/;

// Rendered on first request, then cached and revalidated (ISR).
export async function generateStaticParams() {
  return [];
}

export async function generateMetadata({ params }: PageProps<"/food/[id]">): Promise<Metadata> {
  const { id } = await params;
  if (!ID_RE.test(id)) return {};
  const { item, food } = await getFoodItem(id);
  const name = item?.name ?? food?.name;
  if (!name) return {};
  const loc = getLocation(item?.locationSlug ?? food?.locationSlug ?? "");
  return { title: `${name}${loc ? ` at ${loc.name}` : ""}`, description: `Price, nutrition, allergens and student reviews for ${name}.` };
}

export default async function FoodPage({ params }: PageProps<"/food/[id]">) {
  const { id } = await params;
  if (!ID_RE.test(id)) notFound();
  const { item, food, scheduled } = await getFoodItem(id);
  if (!item) notFound();
  const today = campusToday();
  const loc = getLocation(item.locationSlug);
  const [ratings, day] = await Promise.all([getRatingStats([id]), getMenuDay(today)]);
  const stats = ratings.get(id);
  const onToday = scheduled.includes(today);

  const words = new Set(normalizeText(item.name).split(" ").filter((w) => w.length > 3));
  const similar = day.items
    .filter((i) => i.id !== id)
    .map((i) => ({ i, score: normalizeText(i.name).split(" ").filter((w) => words.has(w)).length + (i.stations.some((s) => item.stations.includes(s)) ? 0.5 : 0) }))
    .filter((x) => x.score >= 1)
    .sort((a, b) => b.score - a.score)
    .slice(0, 8)
    .map((x) => x.i);

  return (
    <div className="space-y-8">
      <nav aria-label="Breadcrumb" className="text-sm text-muted">
        <Link href="/search" className="hover:underline">
          Menu
        </Link>{" "}
        /{" "}
        <Link href={`/locations/${item.locationSlug}`} className="hover:underline">
          {loc?.name ?? item.locationName}
        </Link>
      </nav>

      <header className="grid gap-6 md:grid-cols-[1fr_auto]">
        <div>
          <h1 className="font-display text-3xl font-extrabold tracking-tight md:text-4xl">{item.name}</h1>
          <p className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted">
            <span className="inline-flex items-center gap-1">
              <MapPin className="h-4 w-4" aria-hidden /> {loc?.name ?? item.locationName} · {item.stations.join(", ")}
            </span>
            {item.courses.length > 0 && <span>{item.courses.join(" · ")}</span>}
          </p>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <DietBadges tags={item.dietaryTags} size="md" />
            {item.extraTags.map((t) => (
              <Badge key={t}>{t}</Badge>
            ))}
            {onToday ? <Badge tone="success">On today&apos;s menu</Badge> : <Badge tone="warning">Not on today&apos;s menu</Badge>}
          </div>
        </div>
        <Card className="flex min-w-56 flex-col gap-1 p-5">
          <span className="text-xs font-semibold uppercase tracking-wide text-muted">Listed price</span>
          <span className="font-display text-3xl font-extrabold tabular-nums">{item.priceCents == null ? "Not listed" : formatCents(item.priceCents)}</span>
          <span className="text-xs text-muted">per {item.servingText ?? item.servingUnit ?? "serving"}</span>
          {item.priceCents == null && <span className="mt-1 text-xs text-muted">McMaster hasn&apos;t published a price for this item.</span>}
          {item.priceCents != null && (
            <div className="mt-3 space-y-1.5 border-t border-border pt-3 text-sm">
              <p className="flex items-center justify-between gap-3">
                <span className="text-muted">Residence meal plan</span>
                <strong className="rounded-full bg-accent-soft px-2 py-0.5 text-gold">{formatCents(mealPlanCharge(item.priceCents))}</strong>
              </p>
              <p className="text-xs text-muted">What leaves your TouchNet balance. No tax.</p>
              <p className="flex items-center justify-between gap-3">
                <span className="text-muted">Flex or card</span>
                <strong>{formatCents(item.priceCents)} + HST</strong>
              </p>
            </div>
          )}
        </Card>
      </header>

      <div className="flex flex-wrap gap-2">
        <LogButton item={item} />
        <FavouriteButton id={item.id} name={item.name} locationSlug={item.locationSlug} locationName={item.locationName} withLabel />
        <CompareButton id={item.id} />
        <Link href={`/review/new?food=${item.id}`} className="inline-flex h-9 items-center rounded-xl border border-border bg-surface px-3 text-sm font-semibold hover:bg-surface-2">
          Write a review
        </Link>
        <ShareButton title={item.name} />
        <ReportButton targetType="food" targetId={item.id} label="Report an issue" kinds={["incorrect_info", "unavailable", "allergen_discrepancy", "other"]} />
      </div>

      {!onToday && scheduled.length === 0 && (
        <Notice tone="warning">
          This dish isn&apos;t on any upcoming menu we have. It was last offered {formatDateLabel(item.date, today)}; the details below are from then.
        </Notice>
      )}

      <div className="grid gap-6 lg:grid-cols-[1fr_340px]">
        <div className="space-y-6">
          <NutritionPanel nutrition={item.nutrition} servingLabel={item.servingText ?? item.servingUnit ?? "serving"} priceCents={item.priceCents} suspect={item.nutritionSuspect} />

          <Card className="p-5">
            <h2 className="font-display text-lg font-bold">Allergens &amp; ingredients</h2>
            <div className="mt-3">
              {item.allergenStatus === "official" ? (
                <ul className="flex flex-wrap gap-2" aria-label="Official allergens">
                  {item.allergens.map((a) => (
                    <li key={a} className="rounded-full bg-danger-soft px-3 py-1 text-sm font-semibold text-danger">
                      {ALLERGEN_LABELS[a]}
                    </li>
                  ))}
                </ul>
              ) : (
                <AllergenSummary item={item} />
              )}
            </div>
            <p className="mt-4 text-sm">
              <strong>Ingredients:</strong> <span className="text-muted">{item.ingredients ?? "Not published by the official source."}</span>
            </p>
            <Notice tone="warning" className="mt-4">
              {ALLERGY_DISCLAIMER}
            </Notice>
          </Card>

          <section>
            <SectionHeader title="Student reviews" subtitle="Real reviews from signed-in students" />
            <ReviewList foodId={item.id} />
          </section>
        </div>

        <aside className="space-y-6">
          <RatingSummary stats={stats} foodId={item.id} />

          <Card className="p-5">
            <h2 className="flex items-center gap-2 font-display text-lg font-bold">
              <CalendarDays className="h-5 w-5 text-primary" aria-hidden /> Availability
            </h2>
            {scheduled.length > 0 ? (
              <ul className="mt-2 space-y-1 text-sm">
                {scheduled.map((d) => (
                  <li key={d}>{formatDateLabel(d, today)}</li>
                ))}
              </ul>
            ) : (
              <p className="mt-2 text-sm text-muted">Not on an upcoming published menu.</p>
            )}
            <p className="mt-3 text-xs text-muted">
              Being on the menu doesn&apos;t guarantee it&apos;s in stock right now. First seen {food?.firstSeen ?? item.firstSeen}, last seen {food?.lastSeen ?? item.lastSeen}.
            </p>
          </Card>

          <Card className="p-5">
            <h2 className="font-display text-lg font-bold">Price history</h2>
            <PriceHistoryChart points={item.priceHistory} />
          </Card>

          <Card className="p-5 text-sm">
            <h2 className="font-display text-lg font-bold">Source</h2>
            <p className="mt-2 text-muted">
              Official data from McMaster&apos;s MacNutrition menu report, updated {relativeTime(item.fetchedAt)}.
            </p>
            <a href={item.sourceUrl} target="_blank" rel="noopener noreferrer" className="mt-2 inline-flex items-center gap-1 font-semibold text-primary hover:underline">
              View official menu <ExternalLink className="h-3.5 w-3.5" aria-hidden />
            </a>
          </Card>
        </aside>
      </div>

      {similar.length > 0 && (
        <section>
          <SectionHeader title="Similar dishes today" />
          <FoodRail>
            {similar.map((i) => (
              <FoodCard key={i.id} item={i} />
            ))}
          </FoodRail>
        </section>
      )}
    </div>
  );
}
