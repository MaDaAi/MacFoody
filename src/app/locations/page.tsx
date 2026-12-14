import { Map as MapIcon } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";

import { DataSourceStamp } from "@/components/data-source-stamp";
import { LocationsList } from "@/components/open-status";
import { Notice, PageHeader } from "@/components/ui";
import { getHours, getMenuDay } from "@/lib/data";
import { hoursAround } from "@/lib/hours";
import { LOCATIONS } from "@/lib/locations";
import { campusToday } from "@/lib/time";

export const metadata: Metadata = { title: "Dining locations" };
export const revalidate = 300;

export default async function LocationsPage() {
  const today = campusToday();
  const [day, hoursDoc] = await Promise.all([getMenuDay(today), getHours()]);
  const counts = new Map<string, number>();
  day.items.forEach((i) => counts.set(i.locationSlug, (counts.get(i.locationSlug) ?? 0) + 1));
  const rows = LOCATIONS.map((l) => ({ loc: l, days: hoursAround(hoursDoc?.locations[l.slug]?.days, today), dishes: counts.get(l.slug) ?? 0 }));
  const renderedAt = new Date().toISOString();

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
      <LocationsList rows={rows} at={renderedAt} />
    </div>
  );
}
