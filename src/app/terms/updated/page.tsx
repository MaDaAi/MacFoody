import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";

import { TermsUpdateForm } from "@/components/terms-update-form";
import { Card, PageHeader } from "@/components/ui";
import { TERMS_CHANGES, TERMS_UPDATED_LABEL, TERMS_VERSION } from "@/lib/legal";
import { safeNextPath } from "@/lib/safe-redirect";
import { getServerSupabase } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "We've updated our terms", robots: { index: false } };
export const dynamic = "force-dynamic";

export default async function TermsUpdatedPage({ searchParams }: PageProps<"/terms/updated">) {
  const raw = (await searchParams).next;
  const next = safeNextPath(typeof raw === "string" ? raw : null, "https://macfoody.invalid", "/");
  const sb = await getServerSupabase();
  if (!sb) redirect(next);
  const { data } = await sb.auth.getUser();
  const user = data.user;
  if (!user) redirect(`/auth?next=${encodeURIComponent(next)}`);
  const { data: accepted } = await sb.from("terms_acceptances").select("version").eq("user_id", user.id).eq("version", TERMS_VERSION).maybeSingle();
  if (accepted) redirect(next);

  return (
    <div className="mx-auto max-w-2xl">
      <PageHeader title="We've updated our terms" subtitle={`Updated ${TERMS_UPDATED_LABEL}`} />
      <Card className="space-y-4 p-5 text-[15px] leading-relaxed">
        <p>
          We&apos;ve made changes to our Terms of Use, Privacy Policy and Community Guidelines. Please read them. To keep using your MacFoody account, you need to agree to the new version.
        </p>
        <div>
          <h2 className="font-display text-lg font-bold">What changed</h2>
          <ul className="mt-2 space-y-1">
            {TERMS_CHANGES.map((change) => (
              <li key={change} className="ml-5 list-disc">
                {change}
              </li>
            ))}
          </ul>
        </div>
        <div>
          <h2 className="font-display text-lg font-bold">Read the full versions</h2>
          <ul className="mt-2 flex flex-wrap gap-x-4 gap-y-1 font-semibold text-primary underline">
            <li><Link href="/terms" target="_blank" className="inline-flex min-h-6 items-center">Terms of Use</Link></li>
            <li><Link href="/privacy" target="_blank" className="inline-flex min-h-6 items-center">Privacy Policy</Link></li>
            <li><Link href="/guidelines" target="_blank" className="inline-flex min-h-6 items-center">Community Guidelines</Link></li>
          </ul>
        </div>
        <TermsUpdateForm next={next} version={TERMS_VERSION} />
      </Card>
    </div>
  );
}
