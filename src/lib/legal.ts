/**
 * Version of the Terms of Use, privacy policy and community guidelines that sign-in asks people to accept.
 * Bump it (YYYY-MM-DD of the change) whenever one of those documents changes materially, and rewrite
 * TERMS_CHANGES to say what changed. Everyone signed in then sees the "We've updated our terms" screen
 * (`/terms/updated`) and can't use their account until they accept the new version.
 */
export const TERMS_VERSION = "2026-12-16";
export const TERMS_UPDATED_LABEL = "December 16, 2026";

/** Plain-language summary of what changed in TERMS_VERSION, shown on the update screen. */
export const TERMS_CHANGES: string[] = [
  "The privacy policy now explains in more detail why we collect data, how long we keep it, how it's protected, and what we'd do after a data breach.",
  "Your data is stored and processed in Canada (Montréal).",
  "Review text and profile text are checked for offensive language, and photos are checked automatically and approved by a moderator before anyone else can see them.",
];
