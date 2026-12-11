"use client";

import { BellRing } from "lucide-react";
import { useEffect, useMemo, useState } from "react";

import { updatePrefs, useHydrated, useStore, type NotificationCategory } from "@/lib/store";
import { campusToday } from "@/lib/time";
import { remainingToday, trackerForecast } from "@/lib/tracker";
import { Card, EmptyState, Notice, Skeleton } from "./ui";

const CATEGORIES: [NotificationCategory, string, string][] = [
  ["favourite_returns", "Favourite dishes on the menu", "When a saved dish is on today's menu."],
  ["new_matching_meals", "New dishes that match my diet", "New items that fit your dietary profile."],
  ["low_balance", "Low meal-plan balance", "When your daily budget drops below $15."],
  ["over_budget", "Spending above budget", "When your 14-day average is over your daily budget."],
  ["schedule_changes", "Hours changes", "When a favourite location's hours change."],
  ["review_replies", "Activity on my reviews", "Replies and moderation updates (requires an account)."],
  ["helpful_votes", "Helpful votes", "When someone finds your review helpful (requires an account)."],
  ["community_updates", "Community news", "Occasional community announcements."],
];

interface Alert {
  key: string;
  category: NotificationCategory;
  text: string;
}

export function NotificationSettings() {
  const store = useStore();
  const hydrated = useHydrated();
  const [favsToday, setFavsToday] = useState<string[]>([]);
  const favIds = Object.keys(store.favourites).slice(0, 20).join(",");

  useEffect(() => {
    if (!hydrated || !favIds || !store.prefs.notifications.favourite_returns) return;
    fetch(`/api/items?ids=${favIds}`)
      .then((r) => r.json())
      .then((d: { items: { id: string; scheduled: string[]; item: { name: string } | null }[] }) =>
        setFavsToday(d.items.filter((x) => x.scheduled.includes(campusToday()) && x.item).map((x) => x.item!.name)),
      )
      .catch(() => {});
  }, [hydrated, favIds, store.prefs.notifications.favourite_returns]);

  const alerts = useMemo<Alert[]>(() => {
    if (!hydrated) return [];
    const out: Alert[] = [];
    const n = store.prefs.notifications;
    const f = trackerForecast(store, campusToday());
    if (n.favourite_returns && favsToday.length) out.push({ key: "fav", category: "favourite_returns", text: `On today's menu: ${favsToday.slice(0, 4).join(", ")}${favsToday.length > 4 ? "…" : ""}` });
    if (n.low_balance && f && f.remainingDays > 0 && f.dailyCents < 1500) out.push({ key: "low", category: "low_balance", text: `Your daily budget is $${(f.dailyCents / 100).toFixed(2)}.` });
    if (n.over_budget && f?.status === "over") out.push({ key: "over", category: "over_budget", text: "You're spending above your daily budget." });
    const left = remainingToday(store, campusToday());
    if (n.over_budget && left != null && left < 0) out.push({ key: "today", category: "over_budget", text: `You're $${(-left / 100).toFixed(2)} over today's budget.` });
    return out;
  }, [hydrated, store, favsToday]);

  if (!hydrated) return <Skeleton className="h-80 w-full" />;
  return (
    <div className="space-y-6">
      <section>
        <h2 className="mb-2 font-display text-lg font-bold">Current alerts</h2>
        {alerts.length === 0 ? (
          <EmptyState icon={<BellRing className="h-7 w-7" />} title="Nothing right now" />
        ) : (
          <div className="space-y-2">
            {alerts.map((a) => (
              <Notice key={a.key} tone={a.category === "favourite_returns" ? "info" : "warning"}>
                {a.text}
              </Notice>
            ))}
          </div>
        )}
      </section>
      <Card className="divide-y divide-border px-5">
        {CATEGORIES.map(([k, label, hint]) => (
          <label key={k} className="flex items-start justify-between gap-4 py-3">
            <span>
              <span className="block text-sm font-semibold">{label}</span>
              <span className="block text-xs text-muted">{hint}</span>
            </span>
            <input type="checkbox" role="switch" checked={store.prefs.notifications[k]} onChange={(e) => updatePrefs({ notifications: { ...store.prefs.notifications, [k]: e.target.checked } })} className="mt-1 h-5 w-5 accent-[var(--primary)]" />
          </label>
        ))}
      </Card>
      <p className="text-xs text-muted">Alerts are shown in the app when you open it. Push notifications aren&apos;t enabled yet.</p>
    </div>
  );
}
