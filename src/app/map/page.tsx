import type { Metadata } from "next";

import { CampusMap } from "@/components/campus-map";
import { PageHeader } from "@/components/ui";
import { getDayHours, getMenuDay } from "@/lib/data";
import { openStateNow } from "@/lib/hours";
import { LOCATIONS } from "@/lib/locations";
import { campusToday } from "@/lib/time";

export const metadata: Metadata = { title: "Campus map" };
export const revalidate = 300;

export default async function MapPage() {
  const today = campusToday();
  const day = await getMenuDay(today);
  const counts: Record<string, number> = {};
  day.items.forEach((i) => (counts[i.locationSlug] = (counts[i.locationSlug] ?? 0) + 1));
  const status: Record<string, { open: boolean; label: string }> = {};
  for (const l of LOCATIONS) {
    const s = openStateNow(await getDayHours(l.slug, today));
    status[l.slug] = { open: s.state === "open", label: s.label };
  }
  return (
    <div>
      <PageHeader title="Campus map" subtitle="Pick the building you're in to see the closest food. No location permission needed." />
      <CampusMap status={status} counts={counts} />
    </div>
  );
}
