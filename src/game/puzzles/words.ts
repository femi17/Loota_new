/**
 * Word Chain and Word Ladder's rules (owner, 2 Dec 2026), the same on the phone (to tick or refuse each word as it's
 * typed) and on the game's server (to check the whole answer). The dictionary isn't here: it's words-data.ts, passed in
 * as `isWord`, so the phone loads it only when one of these puzzles is on screen.
 *
 * - Word Chain: "start a new word with the end of the last letter … form like 20 words … in 60 seconds". Each word
 *   starts with the last letter of the word before (the first with the start word's), 3+ letters, none twice.
 * - Word Ladder: "a four letter words, clean out a letter and then replace with another letter to form another four
 *   letter words, they need to form 20". Each word is the one before with one letter changed, none twice.
 */
export type WordGamePuzzle = { start: string; count: number };
export type WordGameAnswer = string[];

/** How many words, and the seconds for them, at levels 1–3: 20 at the last keys (as the owner asked), fewer before.
 * 20 in 60 seconds is more typing than thumbs can do (scripts/tests/puzzle-sixty-check.mts: the hand may take at most
 * half the time), so the last keys get 90. */
export const WORD_GAME_COUNTS: [number, number, number] = [12, 16, 20];
/** The ladder has fewer (owner, 8 Dec 2026: "The word ladder is hard, can you make it 13 words to get instead of 16"):
 * each rung is one letter from the last, and four-letter words run out faster than a chain's. */
export const LADDER_COUNTS: [number, number, number] = [10, 13, 16];
export const WORD_GAME_SECONDS: [number, number, number] = [60, 75, 90];

export const CHAIN_MIN_LETTERS = 3;

/** As typed, made plain: lower case, no spaces. */
export const tidyWord = (w: unknown) => (typeof w === "string" ? w.trim().toLowerCase() : "");

/** What's wrong with the next word of a chain, or null if it's good. `used`: the start word and the words so far. */
export function chainFault(prev: string, word: string, used: Iterable<string>, isWord: (w: string) => boolean): string | null {
  if (!/^[a-z]+$/.test(word)) return "Letters only";
  if (word.length < CHAIN_MIN_LETTERS) return `At least ${CHAIN_MIN_LETTERS} letters`;
  const need = prev.at(-1)!;
  if (word[0] !== need) return `It must start with ${need.toUpperCase()}`;
  if ([...used].includes(word)) return "Already used";
  if (!isWord(word)) return "Not a word we know";
  return null;
}

/** What's wrong with the next rung of a ladder, or null if it's good. */
export function ladderFault(prev: string, word: string, used: Iterable<string>, isWord: (w: string) => boolean): string | null {
  if (!/^[a-z]{4}$/.test(word)) return "Four letters";
  let changed = 0;
  for (let i = 0; i < 4; i++) if (word[i] !== prev[i]) changed++;
  if (changed !== 1) return "Change one letter";
  if ([...used].includes(word)) return "Already used";
  if (!isWord(word)) return "Not a word we know";
  return null;
}

/** A whole answer: every word good in turn, and enough of them. */
export function checkWordGame(kind: "chain" | "ladder", p: WordGamePuzzle, answer: unknown, isWord: (w: string) => boolean) {
  if (!Array.isArray(answer) || answer.length < p.count || answer.length > p.count + 20) return false;
  const fault = kind === "chain" ? chainFault : ladderFault;
  const used = [p.start];
  for (const typed of answer) {
    const w = tidyWord(typed);
    if (fault(used.at(-1)!, w, used, isWord)) return false;
    used.push(w);
  }
  return true;
}
