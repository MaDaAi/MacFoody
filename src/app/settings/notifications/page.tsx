import type { Metadata } from "next";

import { NotificationSettings } from "@/components/notification-settings";
import { PageHeader } from "@/components/ui";

export const metadata: Metadata = { title: "Notifications" };

export default function NotificationsPage() {
  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader title="Notifications" subtitle="Only what you choose. No streaks, no nagging." />
      <NotificationSettings />
    </div>
  );
}
