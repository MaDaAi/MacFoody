import type { Metadata } from "next";

import { Prose } from "@/components/prose";
import { PageHeader } from "@/components/ui";

export const metadata: Metadata = { title: "Community guidelines" };

export default function GuidelinesPage() {
  return (
    <Prose>
      <PageHeader title="Community guidelines" subtitle="Help students eat better by being honest and kind." />
      <h2>Do</h2>
      <ul>
        <li>Review food you actually ate, and say what you liked and didn&apos;t.</li>
        <li>Upload only photos you took of the dish you&apos;re reviewing.</li>
        <li>Report wrong prices, missing items or allergen concerns.</li>
        <li>Be respectful of other students and of the staff who cook and serve the food.</li>
      </ul>
      <h2>Don&apos;t</h2>
      <ul>
        <li>Post fake, paid, AI-generated or copied reviews or photos.</li>
        <li>Swear or use slurs, sexual language or other offensive words, even disguised (f*ck, sh1t). Honest criticism is welcome; keep it clean.</li>
        <li>Upload nudity, sexual, violent or gross-out images, or anything that isn&apos;t a photo of food.</li>
        <li>Harass, insult or name individual staff or students.</li>
        <li>Share personal information, including your own.</li>
        <li>Spam, advertise or post off-topic content.</li>
        <li>Post claims about allergens or safety that you can&apos;t back up. Report them instead.</li>
        <li>Promote unsafe eating, extreme dieting or skipping meals.</li>
      </ul>
      <h2>Allergens and official data</h2>
      <p>Community reports never overwrite official allergen or dietary information. Moderators verify corrections before anything official changes. If you have a serious allergy, always confirm with a Hospitality Services manager.</p>
      <h2>Moderation</h2>
      <p>Reviews, usernames, display names and bios are checked automatically for offensive language, and anything that fails isn&apos;t posted. Photos are checked for nudity on your device before upload, then stay private until a moderator approves them.</p>
      <p>Moderators may hide or remove content, warn users, or restrict or ban accounts. Every action is logged with a reason. If action is taken on your account, you can appeal from your profile.</p>
    </Prose>
  );
}
