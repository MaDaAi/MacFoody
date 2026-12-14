import { Clock, ExternalLink, Navigation, Wallet } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { FavouriteLocationButton } from "@/components/favourite-location";
import { LocationMenu } from "@/components/location-menu";
import { LiveOpenBadge } from "@/components/open-status";
import { StationHoursCard } from "@/components/station-hours-card";
import { ReportButton } from "@/components/report-button";
import { Badge, Card, EmptyState, Notice, PageHeader } from "@/components/ui";
import { getHours, getMenuDay, getStationSections } from "@/lib/data";
import { formatRanges, hoursAround } from "@/lib/hours";
import { LOCATIONS, directionsUrl, getLocation } from "@/lib/locations";
import { getRatingStats } from "@/lib/supabase/public";
import { campusToday, formatDateLabel } from "@/lib/time";

export const revalidate = 300;

export function generateStaticParams() {
  return LOCATIONS.map((l) => ({ slug: l.slug }));
}

export async function generateMetadata({ params }: PageProps<"/locations/[slug]">): Promise<Metadata> {
  const loc = getLocation((await params).slug);
  return loc ? { title: loc.name, description: `${loc.name} in ${loc.building}: hours, today's menu, prices and student reviews.` } : {};
}

const MEAL_PLAN_TEXT = {
  basic_and_flex: "Accepts residence meal plans (Basic) and Flex. Basic purchases are tax-exempt.",
  flex_only: "Accepts Flex but not residence Basic.",
  unknown: "Meal-plan acceptance not confirmed. Check at the till.",
};

export default async function LocationPage({ params }: PageProps<"/locations/[slug]">) {
  const { slug } = await params;
  const loc = getLocation(slug);
  if (!loc) notFound();
  const today = campusToday();
  const [day, hoursDoc, ratings, sections] = await Promise.all([getMenuDay(today), getHours(), getRatingStats(), getStationSections(slug)]);
  const days = hoursDoc?.locations[slug]?.days ?? {};
  const todayHours = days[today];
  const renderedAt = new Date().toISOString();
  const items = day.items.filter((i) => i.locationSlug === slug);
  const week = Object.keys(days).filter((d) => d >= today).sort().slice(0, 7);
  const reviewed = items.filter((i) => ratings.get(i.id)?.reviewCount);
  const locRating = reviewed.length
    ? reviewed.reduce((s, i) => s + (ratings.get(i.id)!.avgOverall ?? 0) * ratings.get(i.id)!.reviewCount, 0) / reviewed.reduce((s, i) => s + ratings.get(i.id)!.reviewCount, 0)
    : null;

  return (
    <div className="space-y-8">
      <PageHeader
        title={loc.name}
        subtitle={
          <span className="flex flex-wrap items-center gap-2">
            {loc.building}
            <LiveOpenBadge days={hoursAround(days, today)} at={renderedAt} />
            {locRating != null && <Badge tone="accent">{locRating.toFixed(1)}★ community rating</Badge>}
          </span>
        }
      >
        <div className="flex flex-wrap gap-2">
          <FavouriteLocationButton slug={slug} />
          <a href={directionsUrl(loc)} target="_blank" rel="noopener noreferrer" className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-border bg-surface px-3 text-sm font-semibold hover:bg-surface-2">
            <Navigation className="h-4 w-4" aria-hidden /> Directions
          </a>
          <a href={loc.officialUrl} target="_blank" rel="noopener noreferrer" className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-border bg-surface px-3 text-sm font-semibold hover:bg-surface-2">
            Official page <ExternalLink className="h-3.5 w-3.5" aria-hidden />
          </a>
          <ReportButton targetType="location" targetId={slug} label="Report a change" kinds={["station_hours", "incorrect_info", "unavailable", "other"]} />
        </div>
      </PageHeader>
      <p className="max-w-2xl text-muted">{loc.description}</p>

      <div className="grid gap-4 md:grid-cols-2">
        <Card className="p-5">
          <h2 className="flex items-center gap-2 font-display text-lg font-bold">
            <Clock className="h-5 w-5 text-primary" aria-hidden /> Hours
          </h2>
          {week.length === 0 ? (
            <p className="mt-2 text-sm text-muted">Hours aren&apos;t published for this location.</p>
          ) : (
            <table className="mt-2 w-full text-sm">
              <tbody>
                {week.map((d) => (
                  <tr key={d} className={d === today ? "font-semibold" : ""}>
                    <th scope="row" className="py-1 text-left font-normal">{formatDateLabel(d, today)}</th>
                    <td className="py-1 text-right">{formatRanges(days[d])}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
          {todayHours?.note && <p className="mt-2 text-xs text-muted">{todayHours.note}</p>}
        </Card>
        <Card className="p-5">
          <h2 className="flex items-center gap-2 font-display text-lg font-bold">
            <Wallet className="h-5 w-5 text-primary" aria-hidden /> Paying
          </h2>
          <p className="mt-2 text-sm">{MEAL_PLAN_TEXT[loc.mealPlans]}</p>
          <p className="mt-2 text-xs text-muted">With a residence plan, each purchase takes half the price from Basic and half from Overhead.</p>
        </Card>
      </div>

      <StationHoursCard sections={sections} locationCloses={todayHours?.ranges.at(-1)?.close ?? null} />

      <section>
        <h2 className="mb-3 font-display text-xl font-bold">Today&apos;s menu</h2>
        {!loc.hasOfficialMenu ? (
          <Notice>This location doesn&apos;t publish nutrition menus on McMaster&apos;s nutrition site. See the <a href={loc.officialUrl}>official page</a>.</Notice>
        ) : items.length === 0 ? (
          <EmptyState title="No menu published for today">Menus usually appear on the official site by the morning.</EmptyState>
        ) : (
          <LocationMenu sections={sections} locationCloses={todayHours?.ranges.at(-1)?.close ?? null} items={items.map((i) => ({ ...i, ingredients: null, priceHistory: [], sourceUrl: "", servingText: null }))} ratings={Object.fromEntries([...ratings].filter(([id]) => items.some((i) => i.id === id)))} />
        )}
        <p className="mt-4 text-xs text-muted">
          Scheduled menus don&apos;t guarantee an item is in stock. <Link href="/about" className="underline">About our data</Link>
        </p>
      </section>
    </div>
  );
}
