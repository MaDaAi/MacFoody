import type { Metadata } from "next";

import { ProfileView } from "@/components/profile-view";
import { PageHeader } from "@/components/ui";

export const metadata: Metadata = { title: "Profile" };

export default function ProfilePage() {
  return (
    <div>
      <PageHeader title="Profile" />
      <ProfileView />
    </div>
  );
}
