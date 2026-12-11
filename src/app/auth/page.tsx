import type { Metadata } from "next";

import { AuthForm } from "@/components/auth-form";
import { PageHeader } from "@/components/ui";

export const metadata: Metadata = { title: "Sign in", robots: { index: false } };

export default function AuthPage() {
  return (
    <div className="mx-auto max-w-md">
      <PageHeader title="Sign in" subtitle="Join the MacFoody community to review dishes, upload photos and vote." />
      <AuthForm />
    </div>
  );
}
