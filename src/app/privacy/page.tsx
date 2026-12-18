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
      <PageHeader title="Privacy policy" subtitle="Last updated December 16, 2026" />
      <p>
        MacFoody is an independent student project run by the MacFoody team. It is not operated by, affiliated with or endorsed by McMaster University. This policy explains what we collect, why, where it&apos;s processed, and the choices you have. We follow the principles of Canada&apos;s <em>Personal Information Protection and Electronic Documents Act</em> (PIPEDA): collect the minimum, use it only for the purposes stated here, and let you see, export and delete it.
      </p>

      <h2>Private testing period</h2>
      <p>
        While MacFoody is being tested, only invited testers can open it. To check, we compare the email address Google gives us at sign-in with a private list of invited testers&apos; emails. That list is kept in our hosting settings, not in the app&apos;s code. If you sign in and you aren&apos;t on the list, we sign you out and immediately delete the account that the sign-in created, so we keep nothing about you. Testers can ask to be removed from the list at any time (see Contact below).
      </p>

      <h2>Browsing without an account</h2>
      <p>Once MacFoody opens to everyone, you&apos;ll be able to browse menus, prices, nutrition, hours and reviews without signing in. We don&apos;t use advertising, analytics or tracking tools.</p>

      <h2>What we collect and why</h2>
      <ul>
        <li>
          <strong>Email address</strong>: to sign you in, to check tester access during the test, to show a student badge for @mcmaster.ca addresses, and to contact you about your account or a data breach.
        </li>
        <li>
          <strong>Username, display name and bio</strong>: to show who wrote a review.
        </li>
        <li>
          <strong>Reviews, ratings, photos, votes, follows, reports and appeals</strong>: to run the community features you choose to use and to keep them safe.
        </li>
        <li>
          <strong>Which terms you accepted and when</strong>: so we can show what you agreed to.
        </li>
        <li>
          <strong>Request logs kept by our hosting provider</strong> (IP address, page requested, time): for security and to keep the site running.
        </li>
      </ul>
      <p>We don&apos;t use your information for any other purpose, and we don&apos;t sell it. If we ever add paid or commercial features, we&apos;ll update this policy before they launch and ask for your consent where the law requires it.</p>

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
          <strong>Public:</strong> your username, display name, bio, reviews, approved photos and contribution counts. New photos are private until a moderator approves them; rejected photos are deleted.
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
        Sign-in is through Google only (Apple may be added later). When you choose &quot;Continue with Google&quot;, Google shares your name, email address and profile picture link with our sign-in provider (Supabase). We use your email to identify your account and, for @mcmaster.ca addresses, to show a &quot;student&quot; badge. The badge only means the address ends in @mcmaster.ca; McMaster doesn&apos;t verify anything for us. Your name and picture link are stored with your account but aren&apos;t shown publicly. We never receive your Google password or access to anything else in your Google account. You can remove MacFoody&apos;s access at any time from your Google Account&apos;s &quot;Third-party apps &amp; services&quot; page.
      </p>

      <h2>Cookies and storage</h2>
      <p>
        We use one essential sign-in cookie, set only when you sign in, to keep you logged in. Your tracker and settings live in your browser&apos;s local storage as described above, and an offline copy of recently viewed public menu pages may be cached on your device. We don&apos;t use advertising, analytics or tracking cookies, so there&apos;s no cookie banner.
      </p>

      <h2>Service providers and where data is processed</h2>
      <ul>
        <li>
          <strong>Supabase</strong> stores community data (accounts, reviews, photos, votes and reports) in its <strong>Canada (Central)</strong> region in Montréal, and provides sign-in.
        </li>
        <li>
          <strong>Vercel</strong> hosts the website. Its server functions run in <strong>Montréal, Canada</strong>, next to our database. Vercel is a U.S. company, and its content delivery network may serve pages from the location closest to you, so some request data (such as IP address and the page address requested) can be handled outside Canada and may be subject to foreign law. Vercel keeps short-term request logs for security and reliability. Personalised recommendations send your dietary profile in the body of the request, not the address, so it doesn&apos;t appear in those logs.
        </li>
        <li>
          <strong>Google</strong> provides sign-in and processes sign-in data under its own privacy policy, which may include processing outside Canada.
        </li>
        <li>
          <strong>GitHub</strong> stores the app&apos;s code and runs the job that copies the public menus. No personal information from the app goes there.
        </li>
      </ul>
      <p>These providers process data only to run MacFoody. We don&apos;t sell or share personal information with anyone else.</p>

      <h2>How we protect it</h2>
      <ul>
        <li>
          <strong>Technical safeguards:</strong> every connection uses HTTPS encryption, and our providers encrypt stored data. Database access rules let each person read and change only what they&apos;re allowed to. The app also checks that changes come from the site itself, limits how often requests can be made, and keeps administrative keys on the server only. Uploaded photos are checked to be real images and re-encoded on our server, which removes location and camera details. Before upload, your browser runs an automatic nudity check on the photo; that check runs on your device and the photo isn&apos;t sent anywhere for it. Review and profile text is checked for offensive language on our server.
        </li>
        <li>
          <strong>Administrative safeguards:</strong> only the maintainer can manage the database and hosting. Moderators only have access to the moderation tools, and moderation actions are recorded in an audit log. We follow a written plan for handling data incidents.
        </li>
        <li>
          <strong>Physical safeguards and location:</strong> account and community data is stored in Canada (Montréal), in our providers&apos; secured data centres. We don&apos;t keep copies on personal devices.
        </li>
      </ul>

      <h2>If there&apos;s a data breach</h2>
      <p>
        If personal information we hold is lost, accessed or disclosed without permission, we&apos;ll contain it, record it and assess the risk. If there&apos;s a real risk of significant harm, we&apos;ll tell affected people as soon as we can (what happened, what information was involved, what we&apos;ve done, and what you can do) and report it to the Office of the Privacy Commissioner of Canada.
      </p>

      <h2>Your rights and choices</h2>
      <ul>
        <li>Opt out at any time: you don&apos;t need an account to use the private tracker, and you can stop using your account or remove MacFoody&apos;s access from your Google Account.</li>
        <li>Export your community data from your profile, and your device data from Settings.</li>
        <li>Delete your account from your profile, which permanently removes your reviews, photos, votes and profile.</li>
        <li>Correct your profile at any time.</li>
        <li>Ask us a question about your information or make a complaint (see Contact below).</li>
      </ul>

      <h2>How long we keep it</h2>
      <ul>
        <li>
          <strong>Your account, email and terms record:</strong> until you delete your account.
        </li>
        <li>
          <strong>Community content:</strong> until you delete it, delete your account, or it&apos;s removed under the <Link href="/guidelines">community guidelines</Link>.
        </li>
        <li>
          <strong>Moderation records:</strong> kept as an audit trail; copyright complaints for at least six months as the Copyright Act requires.
        </li>
        <li>
          <strong>Sign-ins by people who aren&apos;t invited testers:</strong> deleted straight away.
        </li>
        <li>
          <strong>Tester list:</strong> until the private test ends or you ask to be removed.
        </li>
        <li>
          <strong>Data on your device:</strong> until you delete it in Settings or clear your browser data.
        </li>
      </ul>
      <p>Deleted accounts are removed from our database immediately. Copies in provider backups and logs expire on those providers&apos; normal schedules.</p>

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
      <p>If we make significant changes, we&apos;ll update this page and the date at the top. If you have an account, we&apos;ll show you a summary of what changed and ask you to accept the new version before you keep using it; if you don&apos;t, you can download your data or delete your account. See also our <Link href="/terms">Terms of Use</Link>.</p>
    </Prose>
  );
}
