"use client";

import { Heart } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";

import { useHydrated, useStore } from "@/lib/store";
import { campusToday } from "@/lib/time";
import type { MenuItem } from "@/lib/types";
import { FoodCard, FoodGrid } from "./food-card";
import { FavouriteButton } from "./food-actions";
import { Card, EmptyState, SectionHeader, Skeleton, buttonClass } from "./ui";

interface Result {
  id: string;
  item: MenuItem | null;
  scheduled: string[];
}

export function FavouritesList() {
  const store = useStore();
  const hydrated = useHydrated();
  const ids = Object.keys(store.favourites);
  const key = ids.join(",");
  const [results, setResults] = useState<Result[] | null>(null);

  useEffect(() => {
    if (!hydrated || !key) return;
    const chunks: string[][] = [];
    const all = key.split(",");
    for (let i = 0; i < all.length; i += 20) chunks.push(all.slice(i, i + 20));
    Promise.all(chunks.map((c) => fetch(`/api/items?ids=${c.join(",")}`).then((r) => r.json())))
      .then((rs) => setResults(rs.flatMap((r) => r.items)))
      .catch(() => setResults([]));
  }, [hydrated, key]);

  if (!hydrated) return <Skeleton className="h-60 w-full" />;
  if (ids.length === 0) {
    return (
      <EmptyState icon={<Heart className="h-8 w-8" />} title="No favourites yet" action={<Link href="/search" className={buttonClass()}>Browse today&apos;s menu</Link>}>
        Tap the heart on any dish to save it here.
      </EmptyState>
    );
  }
  if (results == null) return <Skeleton className="h-60 w-full" />;
  const today = campusToday();
  const onToday = results.filter((r) => r.item && r.scheduled.includes(today));
  const notToday = results.filter((r) => !(r.item && r.scheduled.includes(today)));
  return (
    <div className="space-y-8">
      <section>
        <SectionHeader title="On the menu today" subtitle={`${onToday.length} of ${ids.length} favourites`} />
        {onToday.length === 0 ? (
          <p className="text-sm text-muted">None of your favourites are on today&apos;s menu.</p>
        ) : (
          <FoodGrid>
            {onToday.map((r) => (
              <FoodCard key={r.id} item={r.item!} />
            ))}
          </FoodGrid>
        )}
      </section>
      {notToday.length > 0 && (
        <section>
          <SectionHeader title="Not on today's menu" />
          <Card>
            <ul className="divide-y divide-border">
              {notToday.map((r) => {
                const fav = store.favourites[r.id];
                return (
                  <li key={r.id} className="flex items-center justify-between gap-2 p-3 text-sm">
                    <span>
                      <Link href={`/food/${r.id}`} className="font-semibold hover:underline">{fav?.name ?? r.id}</Link>
                      <span className="block text-xs text-muted">{fav?.locationName}{r.item ? ` · last seen ${r.item.date}` : ""}</span>
                    </span>
                    <FavouriteButton id={r.id} name={fav?.name ?? r.id} locationSlug={fav?.locationSlug ?? ""} locationName={fav?.locationName ?? ""} />
                  </li>
                );
              })}
            </ul>
          </Card>
        </section>
      )}
    </div>
  );
}
