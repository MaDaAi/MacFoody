import type { Metadata } from "next";

import { SettingsView } from "@/components/settings-view";
import { PageHeader } from "@/components/ui";

export const metadata: Metadata = { title: "Settings" };

export default function SettingsPage() {
  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader title="Settings" />
      <SettingsView />
    </div>
  );
}
