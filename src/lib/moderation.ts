/**
 * Language filter for public text (reviews, display names, bios, usernames).
 *
 * Built on `obscenity`'s English word list, which catches common disguises
 * (f*ck, sh1t, fuuuck, accents and look-alike letters) without flagging
 * innocent words that merely contain a swear (Scunthorpe, assessment, cocktail).
 * We add a few milder words and acronyms because the community guidelines ask
 * for no swearing at all, and we join spaced-out letters ("b i t c h").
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
  .addPhrase((p) => p.setMetadata({ originalWord: "wtf" }).addPattern(pattern`|wtf|`))
  .addPhrase((p) => p.setMetadata({ originalWord: "stfu" }).addPattern(pattern`|stfu|`))
  .addPhrase((p) => p.setMetadata({ originalWord: "gtfo" }).addPattern(pattern`|gtfo|`));

const matcher = new RegExpMatcher({ ...dataset.build(), ...englishRecommendedTransformers });

/** "b i t c h" or "s.h.i.t" → "bitch" / "shit", so spaced-out words are checked too. */
function joinSpacedLetters(text: string): string {
  return text.replace(/(?:^|(?<=\s))(?:[\p{L}\p{N}@$!*][\s._\-]+){2,}[\p{L}\p{N}@$!*](?=\s|$)/gu, (run) => run.replace(/[\s._\-]+/g, ""));
}

/** True when the text contains swearing, slurs or sexual language. */
export function hasBlockedLanguage(text: string | null | undefined): boolean {
  if (!text) return false;
  const t = text.normalize("NFKC");
  return matcher.hasMatch(t) || matcher.hasMatch(joinSpacedLetters(t));
}

export const BLOCKED_LANGUAGE_MESSAGE =
  "Please remove the swearing or offensive language and try again. Honest criticism is welcome, just keep it clean.";
