/**
 * Lost Vowels, filled gap by gap (owner, 22 Dec 2026: "since these are missing fields", the player types only what's
 * missing: CL_V_CL_ + A, I, E → CLAVICLE). Tiny on purpose: the phone imports it, not the word lists.
 */

/** How many gaps a skeleton has ("CL_V_CL_" → 3). */
export const gapCount = (shown: string) => (shown.match(/_/g) ?? []).length;

/** The skeleton with the typed letters in its gaps, in order; the rest stay gaps ("CL_V_CL_", "AI" → "CLAVICL_"). */
export function fillGaps(shown: string, typed: string) {
  let j = 0;
  return shown.replace(/_/g, () => typed[j++] ?? "_");
}

/** What may be typed into the gaps: letters only, capitals, no more than there are gaps. */
export const gapLetters = (value: string, shown: string) => value.toUpperCase().replace(/[^A-Z]/g, "").slice(0, gapCount(shown));
