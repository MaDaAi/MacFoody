import { ExternalLink, Map as MapIcon } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";

import { DataSourceStamp } from "@/components/data-source-stamp";
import { Badge, Card, Notice, PageHeader } from "@/components/ui";
import { getDayHours, getHours, getMenuDay } from "@/lib/data";
import { formatRanges, openStateNow } from "@/lib/hours";
import { LOCATIONS } from "@/lib/locations";
import { campusToday } from "@/lib/time";

export const metadata: Metadata = { title: "Dining locations" };
export const revalidate = 300;

export default async function LocationsPage() {
  const today = campusToday();
  const [day, hoursDoc] = await Promise.all([getMenuDay(today), getHours()]);
  const counts = new Map<string, number>();
  day.items.forEach((i) => counts.set(i.locationSlug, (counts.get(i.locationSlug) ?? 0) + 1));
  const rows = await Promise.all(
    LOCATIONS.map(async (l) => {
      const hours = await getDayHours(l.slug, today);
      return { loc: l, hours, state: openStateNow(hours) };
    }),
  );
  rows.sort((a, b) => Number(b.state.state === "open") - Number(a.state.state === "open") || Number(b.loc.hasOfficialMenu) - Number(a.loc.hasOfficialMenu) || a.loc.name.localeCompare(b.loc.name));

  return (
    <div>
      <PageHeader title="Dining locations" subtitle={`${LOCATIONS.length} campus food spots`}>
        <Link href="/map" className="inline-flex h-11 items-center gap-2 rounded-xl border border-border bg-surface px-4 text-sm font-semibold hover:bg-surface-2">
          <MapIcon className="h-4 w-4" aria-hidden /> Campus map
        </Link>
      </PageHeader>
      {hoursDoc && (
        <div className="-mt-3 mb-4">
          <DataSourceStamp what="Opening hours" fetchedAt={hoursDoc.fetchedAt} sourceUrl={hoursDoc.sourceUrl} serverDate={hoursDoc.retrieval?.serverDate} retrievedFrom={hoursDoc.retrieval?.url} />
          <p className="mt-1 pl-5 text-xs text-muted">Hours can change without notice.</p>
        </div>
      )}
      {!hoursDoc && <Notice tone="warning" className="mb-4">Operating hours are unavailable right now.</Notice>}
      <ul className="grid gap-3 md:grid-cols-2">
        {rows.map(({ loc, hours, state }) => (
          <li key={loc.slug}>
            <Card className="flex h-full flex-col gap-2 p-4">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <Link href={`/locations/${loc.slug}`} className="font-display text-lg font-bold hover:underline">
                    {loc.name}
                  </Link>
                  <p className="text-xs text-muted">{loc.building}</p>
                </div>
                <Badge tone={state.state === "open" ? "success" : state.state === "closed" ? "neutral" : "warning"}>{state.label}</Badge>
              </div>
              <p className="text-sm text-muted">{loc.description}</p>
              <div className="mt-auto flex flex-wrap items-center gap-2 pt-1 text-xs text-muted">
                <span>Today: {formatRanges(hours)}</span>
                {loc.hasOfficialMenu ? (
                  <Badge tone="primary">{counts.get(loc.slug) ?? 0} dishes with nutrition</Badge>
                ) : (
                  <a href={loc.officialUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-primary hover:underline">
                    Menu on official site <ExternalLink className="h-3 w-3" aria-hidden />
                  </a>
                )}
                {loc.offCampus && <Badge tone="accent">Downtown</Badge>}
              </div>
            </Card>
          </li>
        ))}
      </ul>
    </div>
  );
}
