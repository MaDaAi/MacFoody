import type { Metadata } from "next";

import { FavouritesList } from "@/components/favourites-list";
import { PageHeader } from "@/components/ui";

export const metadata: Metadata = { title: "Favourites" };

export default function FavouritesPage() {
  return (
    <div>
      <PageHeader title="Favourites" />
      <FavouritesList />
    </div>
  );
}
