import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { ReviewForm } from "@/components/review-form";
import { PageHeader } from "@/components/ui";
import { getFoodItem } from "@/lib/data";
import { getLocation } from "@/lib/locations";

export const metadata: Metadata = { title: "Write a review", robots: { index: false } };

export default async function NewReviewPage({ searchParams }: PageProps<"/review/new">) {
  const { food } = await searchParams;
  const id = typeof food === "string" ? food : "";
  if (!/^[a-z0-9-]{3,120}$/.test(id)) notFound();
  const { item, food: rec } = await getFoodItem(id);
  const name = item?.name ?? rec?.name;
  const locationSlug = item?.locationSlug ?? rec?.locationSlug;
  if (!name || !locationSlug) notFound();
  return (
    <div className="mx-auto max-w-2xl">
      <PageHeader title="Write a review" subtitle={`${name} · ${getLocation(locationSlug)?.name ?? locationSlug}`} />
      <ReviewForm foodId={id} foodName={name} locationSlug={locationSlug} />
    </div>
  );
}
