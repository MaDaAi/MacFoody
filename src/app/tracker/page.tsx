import type { Metadata } from "next";

import { Tracker } from "@/components/tracker/tracker";
import { PageHeader } from "@/components/ui";

export const metadata: Metadata = { title: "Tracker" };

export default function TrackerPage() {
  return (
    <div>
      <PageHeader title="Tracker" subtitle="Meal plan, purchases and nutrition, kept private on this device." />
      <Tracker />
    </div>
  );
}
