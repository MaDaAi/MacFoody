"use client";

import { Clock3, ExternalLink, Users } from "lucide-react";
import { useSyncExternalStore } from "react";

import { cn } from "@/lib/cn";
import { formatDays, sectionState, type StationSection } from "@/lib/station-hours";
import { campusMinutes, campusWeekday, formatHHMM } from "@/lib/time";
import { Card } from "./ui";

/** Current campus weekday/minute, refreshed every minute on the client. */
export function useCampusClock(): { weekday: number; minutes: number } | null {
  const tick = useSyncExternalStore(
    (cb) => {
      const t = setInterval(cb, 60_000);
      return () => clearInterval(t);
    },
    () => Math.floor(Date.now() / 60_000),
    () => -1,
  );
  if (tick < 0) return null;
  const now = new Date(tick * 60_000);
  return { weekday: campusWeekday(now), minutes: campusMinutes(now) };
}

export function StationHoursCard({ sections, locationCloses }: { sections: StationSection[]; locationCloses: string | null }) {
  const clock = useCampusClock();
  if (!sections.length) return null;
  const sourceUrl = sections.find((s) => s.sourceUrl)?.sourceUrl;
  return (
    <Card className="p-5">
      <h2 className="flex items-center gap-2 font-display text-lg font-bold">
        <Clock3 className="h-5 w-5 text-primary" aria-hidden /> Times inside this location
      </h2>
      <p className="mt-1 text-sm text-muted">Some stations and menus run on their own schedule.</p>
      <ul className="mt-3 divide-y divide-border">
        {sections.map((s) => {
          const st = clock ? sectionState(s, clock.weekday, clock.minutes, locationCloses) : null;
          return (
            <li key={`${s.name}-${s.open}`} className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-sm">
              <span>
                <span className="font-semibold">{titleCase(s.name)}</span>
                <span className="block text-xs text-muted">
                  {formatDays(s.days)} · {formatHHMM(s.open)}–{s.close ? formatHHMM(s.close) : "close"}
                  {s.source === "community" && (
                    <span className="ml-1 inline-flex items-center gap-0.5 text-gold">
                      <Users className="h-3 w-3" aria-hidden /> student-verified{s.checkedOn ? ` ${s.checkedOn}` : ""}
                    </span>
                  )}
                </span>
              </span>
              {st && (
                <span
                  className={cn(
                    "rounded-full px-2.5 py-0.5 text-xs font-semibold",
                    st.state === "open" ? "bg-success-soft text-success" : st.state === "later" ? "bg-accent-soft text-gold" : "bg-surface-2 text-muted",
                  )}
                >
                  {st.label}
                </span>
              )}
            </li>
          );
        })}
      </ul>
      {sourceUrl && (
        <a href={sourceUrl} target="_blank" rel="noopener noreferrer" className="mt-2 inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline">
          Official menu page <ExternalLink className="h-3 w-3" aria-hidden />
        </a>
      )}
    </Card>
  );
}

export function titleCase(s: string): string {
  return s === s.toUpperCase() ? s.toLowerCase().replace(/\b\w/g, (c) => c.toUpperCase()) : s;
}
