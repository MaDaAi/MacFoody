import type { Metadata } from "next";

import { FavouritesList } from "@/components/favourites-list";
import { PageHeader } from "@/components/ui";

export const metadata: Metadata = { title: "Favourites" };

export default function FavouritesPage() {
  return (
    <div>
      <PageHeader title="Favourites" subtitle="Saved dishes, and whether they're on today's menu." />
      <FavouritesList />
    </div>
  );
}
