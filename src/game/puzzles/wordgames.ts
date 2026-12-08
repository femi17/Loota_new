/**
 * Word Chain and Word Ladder (owner, 2 Dec 2026), made and checked on the game's server: a start word (common, and for
 * a ladder one with plenty of words a letter away), and how many words to make (rules: words.ts). The answer kept is
 * one way through, to show it can be done; any good chain or ladder wins.
 */
import { seeded } from "./rng.ts";
import { CHAIN_STARTS, LADDER_STARTS, WORDS } from "./words-data.ts";
import { checkWordGame, LADDER_COUNTS, WORD_GAME_COUNTS, type WordGameAnswer, type WordGamePuzzle } from "./words.ts";

let words: Set<string> | null = null;
export const isWord = (w: string) => (words ??= new Set(WORDS.split(" "))).has(w);

let byLetter: Map<string, string[]> | null = null;
/** Everyday words (4–6 letters) by first letter, for a sample chain. */
const startingWith = (c: string) => {
  if (!byLetter) {
    byLetter = new Map();
    for (const w of CHAIN_STARTS.concat(LADDER_STARTS)) if (w.length <= 6) byLetter.set(w[0], [...(byLetter.get(w[0]) ?? []), w]);
  }
  return byLetter.get(c) ?? [];
};

const level = (l: number) => Math.max(1, Math.min(3, Math.round(l || 1)));

export function makeChain(seed: number, l = 1): { puzzle: WordGamePuzzle; answer: WordGameAnswer } {
  const rng = seeded(seed);
  const count = WORD_GAME_COUNTS[level(l) - 1];
  for (let tries = 0; ; tries++) {
    const start = CHAIN_STARTS[rng.int(CHAIN_STARTS.length)];
    const used = new Set([start]);
    const answer: string[] = [];
    let at = start;
    while (answer.length < count) {
      const next = rng.shuffle(startingWith(at.at(-1)!)).find((w) => !used.has(w));
      if (!next) break;
      used.add(next);
      answer.push(next);
      at = next;
    }
    if (answer.length === count || tries > 20) return { puzzle: { start, count }, answer };
  }
}

const ABC = "abcdefghijklmnopqrstuvwxyz";
const rungs = new Map<string, string[]>();
const rungsFrom = (w: string) => {
  const known = rungs.get(w);
  if (known) return known;
  const out: string[] = [];
  for (let i = 0; i < 4; i++) for (const c of ABC) if (c !== w[i]) {
    const v = w.slice(0, i) + c + w.slice(i + 1);
    if (isWord(v)) out.push(v);
  }
  rungs.set(w, out);
  return out;
};

export function makeLadder(seed: number, l = 1): { puzzle: WordGamePuzzle; answer: WordGameAnswer } {
  const rng = seeded(seed);
  const count = LADDER_COUNTS[level(l) - 1];
  const start = LADDER_STARTS[rng.int(LADDER_STARTS.length)];
  // One way through (each start was checked to have a ladder of 24 when the list was made: scripts/build-word-list.mjs)
  const used = new Set([start]);
  const path: string[] = [];
  let steps = 0;
  const go = (at: string): boolean => {
    if (path.length === count) return true;
    if (++steps > 20000) return false;
    for (const v of rungsFrom(at).filter((x) => !used.has(x)).sort((a, b) => rungsFrom(b).length - rungsFrom(a).length)) {
      used.add(v);
      path.push(v);
      if (go(v)) return true;
      path.pop();
      used.delete(v);
    }
    return false;
  };
  go(start);
  return { puzzle: { start, count }, answer: path };
}

export const checkChain = (p: WordGamePuzzle, answer: unknown) => checkWordGame("chain", p, answer, isWord);
export const checkLadder = (p: WordGamePuzzle, answer: unknown) => checkWordGame("ladder", p, answer, isWord);
