import type { Metadata } from "next";

import { Prose } from "@/components/prose";
import { PageHeader } from "@/components/ui";

export const metadata: Metadata = { title: "Privacy policy" };

export default function PrivacyPage() {
  return (
    <Prose>
      <PageHeader title="Privacy policy" subtitle="Last updated December 10, 2026" />
      <p>
        MacFoody is an independent student project. It is not operated by, affiliated with or endorsed by McMaster University. This policy explains what we collect, why, and the choices you have. We aim to follow Canada&apos;s <em>Personal Information Protection and Electronic Documents Act</em> (PIPEDA) principles: collect the minimum, use it only for stated purposes, and let you see and delete it.
      </p>
      <h2>Browsing without an account</h2>
      <p>You can browse menus, prices, nutrition and reviews without signing in. We don&apos;t use advertising or third-party analytics trackers.</p>
      <h2>Data that stays on your device</h2>
      <p>
        Your meal-plan balances, purchases, food diary, nutrition goals, dietary and allergen profile, favourites and settings are stored in your browser&apos;s local storage. They are <strong>not</strong> sent to MacFoody&apos;s servers, except that dietary filters you apply are sent with a request so the server can return matching dishes; they are not stored. You can export or delete this data at any time in Settings. Clearing your browser data removes it.
      </p>
      <h2>Community accounts</h2>
      <ul>
        <li>
          <strong>What we store:</strong> your email address (for sign-in only, never shown publicly), a username, optional display name and bio, your reviews, ratings, photos, helpful votes, reports and follows.
        </li>
        <li>
          <strong>Public:</strong> your username, display name, bio, reviews, photos and contribution counts.
        </li>
        <li>
          <strong>Private:</strong> your email and anything in the tracker. We never ask for your MacID password or access your MacCard account.
        </li>
        <li>
          <strong>Photos:</strong> resized and re-encoded in your browser before upload, which removes EXIF metadata such as GPS location.
        </li>
      </ul>
      <h2>Service providers</h2>
      <p>Community data is stored with Supabase (database, authentication and file storage). The site may be hosted on a provider such as Vercel, which processes standard server logs (like IP addresses) for security and reliability.</p>
      <h2>Your rights</h2>
      <ul>
        <li>Export your community data from your profile, and your device data from Settings.</li>
        <li>Delete your account, which permanently removes your reviews, photos, votes and profile.</li>
        <li>Correct your profile at any time.</li>
      </ul>
      <h2>Retention</h2>
      <p>Community content stays until you delete it or it&apos;s removed by moderation. Moderation records are kept as an audit trail. Deleted accounts are removed from the database immediately; backups held by our providers expire on their normal schedule.</p>
      <h2>Health information</h2>
      <p>Nutrition and dietary data you enter is sensitive. That&apos;s why it stays on your device. MacFoody is not a medical service.</p>
      <h2>Contact</h2>
      <p>Questions or requests: open an issue on the project&apos;s GitHub repository, or use the report tools in the app.</p>
    </Prose>
  );
}
