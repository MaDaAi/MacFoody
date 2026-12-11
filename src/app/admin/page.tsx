import { CheckCircle2, CircleAlert, CircleX, Database } from "lucide-react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { ModerationQueue } from "@/components/moderation-queue";
import { Badge, Card, Notice, PageHeader, Stat } from "@/components/ui";
import { getAvailableDates, getFoods, getHours, getIngestionRuns, getMenuDay } from "@/lib/data";
import { isStaff } from "@/lib/supabase/roles";
import { campusToday, isOlderThan, relativeTime } from "@/lib/time";

export const metadata: Metadata = { title: "Admin", robots: { index: false } };
export const dynamic = "force-dynamic";

const ICON = { success: CheckCircle2, partial: CircleAlert, failed: CircleX, running: CircleAlert };

export default async function AdminPage() {
  // Staff only. Everyone else gets a 404 so the page isn't discoverable.
  if (!(await isStaff())) notFound();
  const today = campusToday();
  const [runs, foods, dates, day, hours] = await Promise.all([getIngestionRuns(), getFoods(), getAvailableDates(), getMenuDay(today), getHours()]);
  const last = runs[0];
  const lastOk = runs.find((r) => r.status === "success" || r.status === "partial");
  const foodList = Object.values(foods.foods);
  const withLabel = foodList.filter((f) => f.label).length;
  const noPrice = day.items.filter((i) => i.priceCents == null).length;
  const unknownAllergens = day.items.filter((i) => i.allergenStatus === "unknown").length;
  const unrecognized = [...new Set(foodList.flatMap((f) => [...(f.label?.unrecognizedAllergens ?? []), ...(f.label?.unrecognizedTags ?? [])]))];
  const stale = isOlderThan(day.fetchedAt, 36);

  return (
    <div className="space-y-8">
      <PageHeader title="Admin" subtitle="Data health and moderation tools for MacFoody staff." />

      <section className="space-y-4">
        <h2 className="flex items-center gap-2 font-display text-xl font-bold">
          <Database className="h-5 w-5 text-primary" aria-hidden /> Menu ingestion
        </h2>
        {stale && <Notice tone="warning" title="Data may be stale">Today&apos;s menu hasn&apos;t been synced in the last 36 hours. Check the scheduled sync workflow.</Notice>}
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <Stat label="Last run" value={last ? relativeTime(last.startedAt) : "never"} hint={last?.status} />
          <Stat label="Last success" value={lastOk ? relativeTime(lastOk.startedAt) : "never"} />
          <Stat label="Dishes today" value={day.items.length.toLocaleString()} hint={`${dates.length} menu days stored`} />
          <Stat label="Catalogue" value={foodList.length.toLocaleString()} hint={`${withLabel.toLocaleString()} with official labels`} />
          <Stat label="No price today" value={noPrice} />
          <Stat label="Unknown allergens today" value={unknownAllergens} />
          <Stat label="Hours locations" value={hours ? Object.keys(hours.locations).length : 0} hint={hours ? `updated ${relativeTime(hours.fetchedAt)}` : "missing"} />
          <Stat label="Unrecognized labels" value={unrecognized.length} hint={unrecognized.slice(0, 4).join(", ")} />
        </div>
        <Card>
          <table className="w-full text-sm">
            <caption className="sr-only">Recent ingestion runs</caption>
            <thead>
              <tr className="text-left text-xs text-muted">
                <th className="p-3">Started</th>
                <th className="p-3">Status</th>
                <th className="p-3">Offerings</th>
                <th className="p-3">New</th>
                <th className="p-3">Labels</th>
                <th className="p-3">Requests</th>
                <th className="p-3">Errors</th>
              </tr>
            </thead>
            <tbody>
              {runs.slice(0, 15).map((r) => {
                const Icon = ICON[r.status];
                return (
                  <tr key={r.startedAt} className="border-t border-border">
                    <td className="p-3">{new Date(r.startedAt).toLocaleString("en-CA", { timeZone: "America/Toronto" })}</td>
                    <td className="p-3">
                      <Badge tone={r.status === "success" ? "success" : r.status === "failed" ? "danger" : "warning"}>
                        <Icon className="h-3 w-3" aria-hidden /> {r.status}
                      </Badge>
                    </td>
                    <td className="p-3 tabular-nums">{r.offerings}</td>
                    <td className="p-3 tabular-nums">{r.newFoods}</td>
                    <td className="p-3 tabular-nums">{r.labelsFetched}</td>
                    <td className="p-3 tabular-nums">{r.requests}</td>
                    <td className="p-3">{r.errors.length ? <details><summary className="cursor-pointer text-danger">{r.errors.length}</summary><ul className="mt-1 max-w-md text-xs text-muted">{r.errors.slice(0, 10).map((e) => <li key={e}>{e}</li>)}</ul></details> : 0}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </Card>
      </section>

      <section>
        <h2 className="mb-3 font-display text-xl font-bold">Moderation</h2>
        <ModerationQueue />
      </section>
    </div>
  );
}
