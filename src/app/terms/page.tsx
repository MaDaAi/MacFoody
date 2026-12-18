import type { Metadata } from "next";
import Link from "next/link";

import { Prose } from "@/components/prose";
import { PageHeader } from "@/components/ui";

export const metadata: Metadata = { title: "Terms of Use" };

export default function TermsPage() {
  return (
    <Prose>
      <PageHeader title="Terms of Use" subtitle="Last updated December 11, 2026" />
      <p>
        MacFoody is a free, independent student project run by the MacFoody team. It is not affiliated with, endorsed by or operated by McMaster University. By using MacFoody you agree to these terms.
      </p>

      <h2>1. Using MacFoody</h2>
      <p>
        You can browse without an account. To post reviews, photos or votes you need an account and must be at least <strong>13 years old</strong>. Keep your account secure; you&apos;re responsible for what&apos;s posted from it.
      </p>

      <h2>2. Information is provided as-is</h2>
      <ul>
        <li>Menus, prices, nutrition, allergen and hours information comes from McMaster Hospitality Services and may be wrong, late or change without notice. A dish on the menu may not be in stock.</li>
        <li>
          <strong>If you have an allergy, always confirm with Hospitality Services staff before ordering.</strong>
        </li>
        <li>The budget tracker and nutrition features are estimates for your own planning, not financial, medical or dietary advice. Your MacCard / TouchNet statement is the source of truth for balances.</li>
      </ul>

      <h2>3. Your content</h2>
      <p>
        You keep ownership of the reviews and photos you post. You give MacFoody a non-exclusive, royalty-free licence to host, display and resize them within MacFoody for as long as they&apos;re posted. Only post content you created and have the right to share; for photos, that means you took them. Deleting a review or your account removes your content from the site.
      </p>

      <h2>4. Copyright complaints</h2>
      <p>
        If a review or photo uses your work without permission, use <strong>Report &rarr; copyright</strong> on it, or open a GitHub issue without personal details and we&apos;ll arrange a private channel. Include your name, the work you own, where it appears on MacFoody and why you believe it infringes. Under Canada&apos;s notice-and-notice rules (Copyright Act, s. 41.25&ndash;41.26) we forward valid notices to the person who posted the content, tell you when we have, and keep a record for six months. We may also remove content that is clearly someone else&apos;s work.
      </p>

      <h2>5. Community rules</h2>
      <p>
        Follow the <Link href="/guidelines">community guidelines</Link>. We may hide or remove content, warn, restrict or ban accounts that break them, and every moderation action is logged. If action is taken on your account you can appeal from your profile.
      </p>

      <h2>6. No warranty and limited liability</h2>
      <p>
        MacFoody is provided free and &quot;as is&quot;, without warranties. To the extent the law allows, we aren&apos;t liable for losses arising from your use of the service, including reliance on menu, allergen, price, hours or budget information. Nothing in these terms limits rights you have under consumer-protection law that can&apos;t be waived.
      </p>

      <h2>7. Changes and ending</h2>
      <p>
        We may change these terms or the service. If changes are significant we&apos;ll note them here with a new date, show you a summary of what changed, and ask you to accept them before you keep using your account. If you don&apos;t agree, you can sign out, download your data or delete your account. You can stop using MacFoody and delete your account at any time from your profile.
      </p>

      <h2>8. Governing law</h2>
      <p>These terms are governed by the laws of the Province of Ontario and the federal laws of Canada that apply there.</p>

      <h2>9. Contact</h2>
      <p>
        Use the report tools in the app, or reach the MacFoody team through{" "}
        <a href="https://github.com/MaDaAi/MacFoody/issues" target="_blank" rel="noopener noreferrer">
          GitHub
        </a>
        . See our <Link href="/privacy">privacy policy</Link> for how we handle personal information.
      </p>
    </Prose>
  );
}
