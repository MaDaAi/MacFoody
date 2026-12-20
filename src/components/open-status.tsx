"use client";

import { ExternalLink } from "lucide-react";
import Link from "next/link";

import { formatRanges, openStateOn, type HoursByDate, type OpenState } from "@/lib/hours";
import { BUILDINGS, distanceMetres, walkingMinutes, type DiningLocation } from "@/lib/locations";
import { updatePrefs, useHydrated, useStore } from "@/lib/store";
import { campusToday } from "@/lib/time";
import { useNow } from "@/lib/use-now";
import { Badge, Card, EmptyState } from "./ui";

/*
 * Open/closed status is worked out in the browser from the visitor's own clock and the
 * official weekly hours, so it stays right while a page is open, after midnight, and
 * even when a sync is late. Only the hours themselves come from the sync.
 * `at` is the time the page was rendered: it is used until the browser takes over, so
 * the server and the first client render agree.
 */

function useLiveNow(at: string): Date {
  return useNow() ?? new Date(at);
}

function tone(s: OpenState) {
  return s.state === "open" ? "success" : s.state === "closed" ? "neutral" : "warning";
}

export function LiveOpenBadge({ days, at }: { days: HoursByDate | undefined; at: string }) {
  const s = openStateOn(days, useLiveNow(at));
  return <Badge tone={tone(s)}>{s.label}</Badge>;
}

export function LiveTodayHours({ days, at }: { days: HoursByDate | undefined; at: string }) {
  const now = useLiveNow(at);
  return <>{formatRanges(days?.[campusToday(now)])}</>;
}

export interface OpenSpot {
  slug: string;
  name: string;
  building: string;
  hasOfficialMenu: boolean;
  dishes: number;
  days: HoursByDate;
}

/** "Open right now" rail on the home page. */
export function OpenNowRail({ spots, at }: { spots: OpenSpot[]; at: string }) {
  const now = useLiveNow(at);
  const open = spots
    .map((x) => ({ ...x, state: openStateOn(x.days, now) }))
    .filter((x) => x.state.state === "open")
    .sort((a, b) => Number(b.hasOfficialMenu) - Number(a.hasOfficialMenu));
  if (!open.length) {
    return <EmptyState title="Nothing is open at the moment">Check the directory for today&apos;s hours.</EmptyState>;
  }
  return (
    <div className="scrollbar-none -mx-4 flex gap-3 overflow-x-auto px-4 pb-1">
      {open.map((x) => (
        <Link key={x.slug} href={`/locations/${x.slug}`} className="w-56 shrink-0 rounded-2xl border border-border bg-surface p-4 hover:border-primary">
          <div className="flex items-center gap-2">
            <span className="h-2 w-2 rounded-full bg-success" aria-hidden />
            <span className="text-xs font-semibold text-success">{x.state.label}</span>
          </div>
          <p className="mt-2 font-semibold">{x.name}</p>
          <p className="truncate text-xs text-muted">{x.building}</p>
          <p className="mt-2 text-xs text-muted">{formatRanges(x.days[campusToday(now)])}</p>
          {x.dishes ? <Badge className="mt-2">{x.dishes} dishes today</Badge> : null}
        </Link>
      ))}
    </div>
  );
}

/** Location directory, open places first. */
export function LocationsList({ rows, at }: { rows: { loc: DiningLocation; days: HoursByDate; dishes: number }[]; at: string }) {
  const now = useLiveNow(at);
  const today = campusToday(now);
  const { prefs } = useStore();
  const hydrated = useHydrated();
  // "I'm near" is a building picked by hand and kept on this device. No location permission.
  const near = BUILDINGS.find((b) => b.code === (hydrated ? prefs.building : null)) ?? null;
  const walk = (loc: DiningLocation) => (near && !loc.offCampus ? walkingMinutes(distanceMetres(near.lat, near.lng, loc.approxLat, loc.approxLng)) : null);
  const live = rows
    .map((r) => ({ ...r, state: openStateOn(r.days, now), mins: walk(r.loc) }))
    .sort(
      (a, b) =>
        Number(b.state.state === "open") - Number(a.state.state === "open") ||
        (a.mins ?? 999) - (b.mins ?? 999) ||
        Number(b.loc.hasOfficialMenu) - Number(a.loc.hasOfficialMenu) ||
        a.loc.name.localeCompare(b.loc.name),
    );
  return (
    <div className="space-y-4">
      <label className="flex items-center gap-3 text-sm">
        <span className="shrink-0 font-semibold">I&apos;m near</span>
        <select value={near?.code ?? ""} onChange={(e) => updatePrefs({ building: e.target.value || null })} className="h-11 min-w-0 flex-1 rounded-xl border border-border bg-surface px-3">
          <option value="">Anywhere on campus</option>
          {BUILDINGS.map((b) => (
            <option key={b.code} value={b.code}>
              {b.name}
            </option>
          ))}
        </select>
      </label>
    <ul className="grid gap-3 md:grid-cols-2">
      {live.map(({ loc, days, dishes, state, mins }) => (
        <li key={loc.slug}>
          <Card className="flex h-full flex-col gap-2 p-4">
            <div className="flex items-start justify-between gap-2">
              <div>
                <Link href={`/locations/${loc.slug}`} className="font-display text-lg font-bold hover:underline">
                  {loc.name}
                </Link>
                <p className="text-xs text-muted">
                  {loc.building}
                  {mins != null && ` · ~${mins} min walk`}
                </p>
              </div>
              <Badge tone={tone(state)}>{state.label}</Badge>
            </div>
            <div className="mt-auto flex flex-wrap items-center gap-2 pt-1 text-xs text-muted">
              <span>Today: {formatRanges(days[today])}</span>
              {loc.hasOfficialMenu ? (
                <Badge tone="primary">{dishes} dishes with nutrition</Badge>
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
