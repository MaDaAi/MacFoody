import type { Metadata } from "next";
import Link from "next/link";

import { Prose } from "@/components/prose";
import { PageHeader } from "@/components/ui";

export const metadata: Metadata = { title: "Privacy policy" };

const SECURITY_REPORT = "https://github.com/MaDaAi/MacFoody/security/advisories/new";
const ISSUES = "https://github.com/MaDaAi/MacFoody/issues";

export default function PrivacyPage() {
  return (
    <Prose>
      <PageHeader title="Privacy policy" subtitle="Last updated December 14, 2026" />
      <p>
        MacFoody is an independent student project run by the MacFoody team. It is not operated by, affiliated with or endorsed by McMaster University. This policy explains what we collect, why, where it&apos;s processed, and the choices you have. We follow the principles of Canada&apos;s <em>Personal Information Protection and Electronic Documents Act</em> (PIPEDA): collect the minimum, use it only for the purposes stated here, and let you see, export and delete it.
      </p>

      <h2>Browsing without an account</h2>
      <p>You can browse menus, prices, nutrition, hours and reviews without signing in. We don&apos;t use advertising, analytics or tracking tools.</p>

      <h2>Data that stays on your device</h2>
      <p>
        Your meal-plan balances, purchases, food diary, nutrition goals, dietary and allergen profile, favourites and settings are stored in your browser&apos;s local storage. They are <strong>not</strong> stored on MacFoody&apos;s servers. When you use personalised picks, your dietary filters and favourite dish IDs are sent with that request so the server can return matching dishes; they aren&apos;t saved. You can export or delete this data at any time in Settings, and clearing your browser data removes it.
      </p>

      <h2>Community accounts</h2>
      <ul>
        <li>
          <strong>What we store:</strong> your email address (used for sign-in, never shown publicly), a username (randomly generated at sign-up, so it doesn&apos;t reveal your email or MacID, and you can change it), a record of which version of these terms you accepted and when, optional display name and bio, and the reviews, ratings, photos, helpful votes, reports, follows and appeals you create.
        </li>
        <li>
          <strong>Public:</strong> your username, display name, bio, reviews, photos and contribution counts.
        </li>
        <li>
          <strong>Private:</strong> your email and everything in the tracker. We never ask for your MacID password and never access your MacCard or TouchNet account.
        </li>
        <li>
          <strong>Photos:</strong> resized and re-encoded in your browser before upload, which removes hidden metadata such as GPS location.
        </li>
        <li>
          <strong>Age:</strong> you must be 13 or older to create an account or post.
        </li>
      </ul>

      <h2>Signing in with Google</h2>
      <p>
        Sign-in is through Google only (Apple may be added later). When you choose &quot;Continue with Google&quot;, Google shares your name, email address and profile picture link with our sign-in provider (Supabase). We use your email to identify your account and, for @mcmaster.ca addresses, to show a &quot;verified student&quot; badge. Your name and picture link are stored with your account but aren&apos;t shown publicly. We never receive your Google password or access to anything else in your Google account. You can remove MacFoody&apos;s access at any time from your Google Account&apos;s &quot;Third-party apps &amp; services&quot; page.
      </p>

      <h2>Cookies and storage</h2>
      <p>
        We use one essential sign-in cookie, set only when you sign in, to keep you logged in. Your tracker and settings live in your browser&apos;s local storage as described above, and an offline copy of recently viewed public menu pages may be cached on your device. We don&apos;t use advertising, analytics or tracking cookies, so there&apos;s no cookie banner.
      </p>

      <h2>Service providers and where data is processed</h2>
      <ul>
        <li>
          <strong>Supabase</strong> stores community data (accounts, reviews, photos, votes and reports) in its <strong>Canada (Central)</strong> region and provides sign-in.
        </li>
        <li>
          <strong>Vercel</strong> hosts the website. Its server functions run in the <strong>United States</strong> (Washington, D.C. region), so requests to the site, including your sign-in cookie and any filters you apply, are processed there and may be subject to U.S. law. Vercel keeps standard short-term request logs (such as IP address and the page address requested) for security and reliability. Personalised recommendations send your dietary profile in the body of the request, not the address, so it doesn&apos;t appear in those logs.
        </li>
        <li>
          <strong>Google</strong> provides sign-in.
        </li>
      </ul>
      <p>These providers process data only to run MacFoody. We don&apos;t sell or share personal information with anyone else.</p>

      <h2>Your rights</h2>
      <ul>
        <li>Export your community data from your profile, and your device data from Settings.</li>
        <li>Delete your account from your profile, which permanently removes your reviews, photos, votes and profile.</li>
        <li>Correct your profile at any time.</li>
        <li>Ask us a question about your information or make a complaint (see Contact below).</li>
      </ul>

      <h2>Retention</h2>
      <p>
        Community content stays until you delete it or it&apos;s removed under the <Link href="/guidelines">community guidelines</Link>. Moderation records are kept as an audit trail, and copyright complaints for at least six months as the Copyright Act requires. Deleted accounts are removed from our database immediately; copies in provider backups and logs expire on their normal schedules.
      </p>

      <h2>Health information</h2>
      <p>Nutrition and dietary data can be sensitive, which is why it stays on your device. MacFoody is not a medical service.</p>

      <h2>Who is responsible</h2>
      <p>The MacFoody team, the maintainers of the open-source project, is responsible for how personal information is handled here.</p>

      <h2>Contact</h2>
      <p>
        For privacy questions or requests, use the report tools in the app or{" "}
        <a href={ISSUES} target="_blank" rel="noopener noreferrer">
          open an issue on GitHub
        </a>{" "}
        (don&apos;t include personal details in a public issue). For anything sensitive, or to report a security problem, send a{" "}
        <a href={SECURITY_REPORT} target="_blank" rel="noopener noreferrer">
          private report on GitHub
        </a>
        . We aim to respond within 30 days. You can also contact the Office of the Privacy Commissioner of Canada.
      </p>

      <h2>Changes</h2>
      <p>If we make significant changes, we&apos;ll update this page and the date at the top. See also our <Link href="/terms">Terms of Use</Link>.</p>
    </Prose>
  );
}
