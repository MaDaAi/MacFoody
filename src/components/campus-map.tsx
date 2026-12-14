"use client";

import Link from "next/link";
import { useMemo } from "react";

import { cn } from "@/lib/cn";
import { openStateOn, type HoursByDate } from "@/lib/hours";
import { BUILDINGS, LOCATIONS, distanceMetres, walkingMinutes } from "@/lib/locations";
import { updatePrefs, useHydrated, useStore } from "@/lib/store";
import { useNow } from "@/lib/use-now";
import { Badge, Card } from "./ui";

const ON_CAMPUS = LOCATIONS.filter((l) => !l.offCampus);
const lats = [...ON_CAMPUS.map((l) => l.approxLat), ...BUILDINGS.map((b) => b.lat)];
const lngs = [...ON_CAMPUS.map((l) => l.approxLng), ...BUILDINGS.map((b) => b.lng)];
const [minLat, maxLat, minLng, maxLng] = [Math.min(...lats), Math.max(...lats), Math.min(...lngs), Math.max(...lngs)];
const W = 600;
const H = 420;
const PAD = 36;
const project = (lat: number, lng: number) => ({
  x: PAD + ((lng - minLng) / (maxLng - minLng)) * (W - PAD * 2),
  y: PAD + ((maxLat - lat) / (maxLat - minLat)) * (H - PAD * 2),
});

export function CampusMap({ hours, counts, at }: { hours: Record<string, HoursByDate>; counts: Record<string, number>; at: string }) {
  const now = useNow() ?? new Date(at);
  const status: Record<string, { open: boolean; label: string }> = {};
  for (const [slug, days] of Object.entries(hours)) {
    const s = openStateOn(days, now);
    status[slug] = { open: s.state === "open", label: s.label };
  }
  const { prefs } = useStore();
  const hydrated = useHydrated();
  const building = BUILDINGS.find((b) => b.code === (hydrated ? prefs.building : null)) ?? null;

  const ranked = useMemo(() => {
    if (!building) return ON_CAMPUS.map((l) => ({ loc: l, metres: null as number | null }));
    return ON_CAMPUS.map((l) => ({ loc: l, metres: distanceMetres(building.lat, building.lng, l.approxLat, l.approxLng) })).sort((a, b) => a.metres! - b.metres!);
  }, [building]);

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_360px]">
      <Card className="p-3">
        <svg viewBox={`0 0 ${W} ${H}`} className="h-auto w-full" role="img" aria-label="Schematic campus map of dining locations">
          <rect x="0" y="0" width={W} height={H} rx="16" fill="var(--surface-2)" />
          {BUILDINGS.map((b) => {
            const p = project(b.lat, b.lng);
            const sel = building?.code === b.code;
            return (
              <g key={b.code} onClick={() => updatePrefs({ building: b.code })} className="cursor-pointer">
                <rect x={p.x - 16} y={p.y - 9} width="32" height="18" rx="4" fill={sel ? "var(--primary)" : "var(--border)"} />
                <text x={p.x} y={p.y + 4} textAnchor="middle" fontSize="9" fontWeight="700" fill={sel ? "var(--on-primary)" : "var(--muted)"}>
                  {b.code.slice(0, 5)}
                </text>
              </g>
            );
          })}
          {ON_CAMPUS.map((l) => {
            const p = project(l.approxLat, l.approxLng);
            const open = status[l.slug]?.open;
            return (
              <a key={l.slug} href={`/locations/${l.slug}`} aria-label={`${l.name}, ${status[l.slug]?.label ?? ""}`}>
                <circle cx={p.x} cy={p.y - 16} r="8" fill={open ? "var(--success)" : "var(--muted)"} stroke="var(--surface)" strokeWidth="2.5" />
              </a>
            );
          })}
        </svg>
        <p className="px-2 pb-1 text-xs text-muted">
          Schematic, not to scale. Building positions are approximate. Green dots are open now; grey are closed. Tap a building code to choose it.
        </p>
      </Card>
      <div className="space-y-4">
        <label className="block text-sm">
          <span className="font-semibold">I&apos;m near…</span>
          <select value={building?.code ?? ""} onChange={(e) => updatePrefs({ building: e.target.value || null })} className="mt-1 h-11 w-full rounded-xl border border-border bg-surface px-3">
            <option value="">Choose a building</option>
            {BUILDINGS.map((b) => (
              <option key={b.code} value={b.code}>
                {b.name}
              </option>
            ))}
          </select>
        </label>
        <ol className="space-y-2">
          {ranked.map(({ loc, metres }) => (
            <li key={loc.slug}>
              <Link href={`/locations/${loc.slug}`} className="flex items-center justify-between gap-2 rounded-xl border border-border bg-surface p-3 hover:border-primary">
                <span>
                  <span className="block font-semibold">{loc.name}</span>
                  <span className="text-xs text-muted">
                    {loc.building}
                    {metres != null && ` · ~${walkingMinutes(metres)} min walk`}
                  </span>
                </span>
                <span className="flex flex-col items-end gap-1">
                  <Badge tone={status[loc.slug]?.open ? "success" : "neutral"}>{status[loc.slug]?.open ? "Open" : "Closed"}</Badge>
                  {counts[loc.slug] ? <span className={cn("text-xs text-muted")}>{counts[loc.slug]} dishes</span> : null}
                </span>
              </Link>
            </li>
          ))}
        </ol>
        {building && (
          <Link href={`/search?near=${building.code}&open=1`} className="block text-center text-sm font-semibold text-primary hover:underline">
            Show dishes open now, nearest first
          </Link>
        )}
      </div>
    </div>
  );
}
