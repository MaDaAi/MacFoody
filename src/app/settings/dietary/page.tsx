import type { Metadata } from "next";

import { DietaryProfile } from "@/components/dietary-profile";
import { PageHeader } from "@/components/ui";

export const metadata: Metadata = { title: "Dietary profile" };

export default function DietaryPage() {
  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader title="Dietary profile" subtitle="Used to personalise picks and to pre-fill filters. Stored only on this device." />
      <DietaryProfile />
    </div>
  );
}
