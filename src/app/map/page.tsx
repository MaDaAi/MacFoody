import type { Metadata } from "next";

import { CampusMap } from "@/components/campus-map";
import { PageHeader } from "@/components/ui";
import { getHours, getMenuDay } from "@/lib/data";
import { hoursAround, type HoursByDate } from "@/lib/hours";
import { LOCATIONS } from "@/lib/locations";
import { campusToday } from "@/lib/time";

export const metadata: Metadata = { title: "Campus map" };
export const revalidate = 300;

export default async function MapPage() {
  const today = campusToday();
  const [day, hoursDoc] = await Promise.all([getMenuDay(today), getHours()]);
  const counts: Record<string, number> = {};
  day.items.forEach((i) => (counts[i.locationSlug] = (counts[i.locationSlug] ?? 0) + 1));
  const hours: Record<string, HoursByDate> = {};
  for (const l of LOCATIONS) hours[l.slug] = hoursAround(hoursDoc?.locations[l.slug]?.days, today);
  return (
    <div>
      <PageHeader title="Campus map" subtitle="Pick the building you're in to see the closest food. No location permission needed." />
      <CampusMap hours={hours} counts={counts} at={new Date().toISOString()} />
    </div>
  );
}
