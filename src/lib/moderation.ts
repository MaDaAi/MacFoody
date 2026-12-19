/**
 * Filters for public text (reviews, display names, bios, usernames).
 *
 * 1. Language: built on `obscenity`'s English word list, which catches common
 *    disguises (f*ck, sh1t, fuuuck, accents and look-alike letters) without
 *    flagging innocent words that merely contain a swear (Scunthorpe,
 *    assessment, cocktail). We add milder words, insults and self-harm taunts
 *    because the community guidelines ask for no swearing or harassment at all,
 *    join spaced-out letters ("b i t c h"), and strip invisible characters and
 *    accents that could hide a word ("f\u00ADuck", "fück").
 * 2. Links and contact details: no URLs, email addresses or phone numbers, so
 *    reviews can't be used for spam, phishing or sharing someone's details.
 *
 * Honest criticism is fine: this only looks at words, never at the rating.
 * The server is the gate (see the API routes); the browser runs the same check
 * only to give a faster message.
 */
import {
  DataSet,
  RegExpMatcher,
  englishDataset,
  englishRecommendedTransformers,
  pattern,
} from "obscenity";

const dataset = new DataSet<{ originalWord: string }>()
  .addAll(englishDataset)
  .addPhrase((p) => p.setMetadata({ originalWord: "damn" }).addPattern(pattern`|damn`).addPattern(pattern`goddam`))
  .addPhrase((p) => p.setMetadata({ originalWord: "crap" }).addPattern(pattern`|crap|`).addPattern(pattern`|crappy|`))
  .addPhrase((p) => p.setMetadata({ originalWord: "hell" }).addPattern(pattern`|hell|`))
  .addPhrase((p) => p.setMetadata({ originalWord: "piss" }).addPattern(pattern`|piss`))
  .addPhrase((p) => p.setMetadata({ originalWord: "fuck" }).addPattern(pattern`|phuck`).addPattern(pattern`|phuk`))
  .addPhrase((p) =>
    p
      .setMetadata({ originalWord: "ass" })
      .addPattern(pattern`|dumbass`)
      .addPattern(pattern`|jackass`)
      .addPattern(pattern`|smartass`)
      .addPattern(pattern`|badass`)
      .addPattern(pattern`|fatass`)
      .addPattern(pattern`|lardass`),
  )
  .addPhrase((p) => p.setMetadata({ originalWord: "wtf" }).addPattern(pattern`|wtf|`))
  .addPhrase((p) => p.setMetadata({ originalWord: "stfu" }).addPattern(pattern`|stfu|`))
  .addPhrase((p) => p.setMetadata({ originalWord: "gtfo" }).addPattern(pattern`|gtfo|`))
  .addPhrase((p) =>
    p
      .setMetadata({ originalWord: "kys" })
      .addPattern(pattern`|kys|`)
      .addPattern(pattern`|kill yourself`)
      .addPattern(pattern`|kill urself`)
      .addPattern(pattern`|kill ur self`)
      .addPattern(pattern`|kill your self`)
      .addPattern(pattern`|neck yourself`),
  );

/** Food words and brands that contain a blocked word ("shiitake", "cumin", Jongga kimchi) and must stay allowed. */
const FOOD_WORDS = ["shiitake", "shitake", "cumin", "cummin", "jongga"];

const built = dataset.build();
const matcher = new RegExpMatcher({
  ...built,
  whitelistedTerms: [...(built.whitelistedTerms ?? []), ...FOOD_WORDS],
  ...englishRecommendedTransformers,
});

/** "b i t c h" or "s.h.i.t" → "bitch" / "shit", so spaced-out words are checked too. */
function joinSpacedLetters(text: string): string {
  return text.replace(/(?:^|(?<=\s))(?:[\p{L}\p{N}@$!*][\s._\-]+){2,}[\p{L}\p{N}@$!*](?=\s|$)/gu, (run) => run.replace(/[\s._\-]+/g, ""));
}

/** Drop invisible characters (soft hyphens, zero-width joiners, bidi marks) and accents. */
function stripHidden(text: string): string {
  return text.normalize("NFKD").replace(/[\p{Cf}\p{Mn}\p{Me}]/gu, "").normalize("NFKC");
}

/** True when the text contains swearing, slurs, sexual language or self-harm taunts. */
export function hasBlockedLanguage(text: string | null | undefined): boolean {
  if (!text) return false;
  const forms = new Set([text.normalize("NFKC"), stripHidden(text)]);
  for (const t of forms) if (matcher.hasMatch(t) || matcher.hasMatch(joinSpacedLetters(t))) return true;
  return false;
}

const TLDS = "com|ca|net|org|io|co|me|ly|gg|xyz|app|dev|info|biz|link|site|online|shop|store|tv|us|uk|ru|cn|tk|club|live|top|to|cc|bit|onion|edu|gov";
const LINK_PATTERNS = [
  /\b(?:https?|ftp):\/\//i,
  /\bwww\s*\./i,
  new RegExp(String.raw`\b[\p{L}\p{N}-]{2,}(?:\.|\s*[([]dot[)\]]\s*)(?:${TLDS})(?![\p{L}\p{N}])`, "iu"),
  /[\p{L}\p{N}._%+-]+(?:@|\s*[([]at[)\]]\s*)[\p{L}\p{N}-]+(?:\.|\s*[([]dot[)\]]\s*)[a-z]{2,}/iu,
];
/** Ten-digit North American numbers with or without separators, or 11+ digit international ones. */
const PHONE_PATTERNS = [/(?<!\d)(?:\+?1[\s.-]?)?\(?\d{3}\)?[\s.-]?\d{3}[\s.-]?\d{4}(?!\d)/, /(?<!\d)\+\d[\d\s.-]{9,}\d(?!\d)/];

/** True when the text contains a web link, an email address or a phone number. */
export function hasLinkOrContact(text: string | null | undefined): boolean {
  if (!text) return false;
  const t = stripHidden(text);
  return LINK_PATTERNS.some((re) => re.test(t)) || PHONE_PATTERNS.some((re) => re.test(t));
}

export const BLOCKED_LANGUAGE_MESSAGE =
  "Please remove the swearing or offensive language and try again. Honest criticism is welcome, just keep it clean.";

export const LINK_OR_CONTACT_MESSAGE = "Links, email addresses and phone numbers aren't allowed here. Please remove them and try again.";

/** The reason public text can't be posted, or null when it's fine. */
export function publicTextProblem(text: string | null | undefined): string | null {
  if (hasBlockedLanguage(text)) return BLOCKED_LANGUAGE_MESSAGE;
  if (hasLinkOrContact(text)) return LINK_OR_CONTACT_MESSAGE;
  return null;
}
