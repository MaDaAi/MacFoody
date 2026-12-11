import type { Metadata } from "next";

import { CompareView } from "@/components/compare-view";
import { PageHeader } from "@/components/ui";

export const metadata: Metadata = { title: "Compare dishes" };

export default function ComparePage() {
  return (
    <div>
      <PageHeader title="Compare" subtitle="Up to four dishes side by side. Differences are highlighted, not judged." />
      <CompareView />
    </div>
  );
}
