/**
 * The Key Trial puzzles (owner, 24 Oct 2026): which puzzle, how big at each level (1 for early keys, 3 for the last),
 * made from a seed, and checked by their rules. Used by the game's server only (/api/trial/puzzle, /api/trial/solve):
 * answers never go to the phone.
 */
import { checkAdire, makeAdire, type AdirePuzzle } from "./adire.ts";
import { checkRoute, makeRoute, type RoutePuzzle } from "./route.ts";
import { checkSentries, makeSentries, type SentriesPuzzle } from "./sentries.ts";
import { checkTornMap, type TornMapAnswer, type TornMapPuzzle } from "./tornmap.ts";
import { checkSudoku, makeSudokuOneEach, type SudokuPuzzle } from "./sudoku.ts";
import { checkThreads, makeThreads, type ThreadsPuzzle } from "./threads.ts";
import { checkPlots, makePlots, type PlotsAnswer, type PlotsPuzzle } from "./plots.ts";
import { checkPatchwork, makePatchwork, type PatchworkPlacement, type PatchworkPuzzle } from "./patchwork.ts";
import { checkVowels, makeVowels, type VowelsAnswer, type VowelsPuzzle } from "./vowels.ts";
import { checkGrammar, makeGrammar, type GrammarPuzzle } from "./grammar.ts";
import { checkAlgebra, makeAlgebra, type AlgebraPuzzle } from "./algebra.ts";
import { checkCountries, makeCountries, type CountriesPuzzle } from "./namecountries.ts";
import { checkFlags, flagName, flagRight, makeFlags, type FlagsPuzzle } from "./flags.ts";
import { brandName, brandRight, checkBrands, makeBrands, type BrandsPuzzle } from "./brands.ts";
import { acronymHint, acronymRight, checkAcronyms, makeAcronyms, type AcronymsAnswer, type AcronymsPuzzle } from "./acronyms.ts";
import { checkChain, checkLadder, makeChain, makeLadder } from "./wordgames.ts";
import { checkNumberMatch, makeNumberMatch, type NumberMatchPuzzle } from "./numbermatch.ts";
import { checkTeasers, makeTeasers, teaserRight, type TeasersAnswer, type TeasersPuzzle } from "./teasers.ts";
import { checkTyped, makeTyped, typedKey, typedMain, typedRight, type TypedAnswer, type TypedPuzzle } from "./typed.ts";
import { checkFloor, checkLanterns, checkNonogram, checkPairs, checkScales, checkSlide, checkSpotDiff, checkWordSearch, makeFloor, makeLanterns, makeNonogram, makePairs, makeScales, makeSlide, makeSpotDiff, makeWordSearch, type FloorPuzzle, type LanternsPuzzle, type NonogramPuzzle, type PairsPuzzle, type ScalesPuzzle, type SlidePuzzle, type SpotDiffPuzzle, type WordSearchPuzzle } from "./boards.ts";
import { WORD_GAME_SECONDS, type WordGamePuzzle } from "./words.ts";
import { PUZZLE_COUNTS, isTypedKind, type PuzzleKind, type TypedItem } from "./names.ts";

export { PUZZLE_NAMES, PUZZLE_COUNTS, STEPPED_KINDS, TYPED_KINDS, isTypedKind, GRAMMAR_LIVES, VOWELS_LIVES, puzzleCount, puzzleLives, puzzleTask, type PuzzleKind } from "./names.ts";

export type AnyPuzzle = SentriesPuzzle | RoutePuzzle | AdirePuzzle | TornMapPuzzle | SudokuPuzzle | ThreadsPuzzle | PlotsPuzzle | PatchworkPuzzle | VowelsPuzzle | GrammarPuzzle | AlgebraPuzzle | CountriesPuzzle | FlagsPuzzle | BrandsPuzzle | AcronymsPuzzle | WordGamePuzzle | NumberMatchPuzzle | TeasersPuzzle | TypedPuzzle | WordSearchPuzzle | NonogramPuzzle | SpotDiffPuzzle | ScalesPuzzle | FloorPuzzle | PairsPuzzle | LanternsPuzzle | SlidePuzzle;

/** The puzzles picked now (owner, 4 Nov 2026: "Remove this sentrie game, replace with something else"): every kind but
 * Sentries (kept only so a trial already under way can finish) and the Torn Map (it needs the streets: the Key Trial
 * makes it itself). */
export const PICKED_KINDS: PuzzleKind[] = ["route", "adire", "sudoku", "threads", "plots", "patchwork", "vowels", "grammar", "algebra", "countries", "flags", "brands", "acronyms", "chain", "ladder"];

/**
 * How long a puzzle gets, by kind and level (owner, 8 Nov 2026: "add the right time to solving this if 60 secs is not
 * right"): the quick picks less, the harder words and boards more. Kept the same as puzzle_seconds() in the database
 * (scripts/tests/puzzle-sixty-check.mts checks both, and that the hand needs at most half of it).
 */
export const PUZZLE_SECONDS: Record<PuzzleKind, [number, number, number]> = {
  // Typed since 21 Dec 2026 (no choice of four): 10 seconds more than a tap needed
  flags: [40, 50, 60],
  brands: [40, 50, 60],
  grammar: [45, 60, 75],
  algebra: [60, 75, 90],
  vowels: [60, 90, 120],
  countries: [60, 75, 90],
  // Typed meanings (owner, 22 Dec 2026): long to type (NAFDAC is 60 letters), so 3, 3 and 4 of them, with time
  acronyms: [75, 105, 150],
  sudoku: [60, 60, 60],
  route: [60, 75, 90],
  threads: [60, 75, 90],
  plots: [60, 75, 90],
  patchwork: [60, 75, 90],
  adire: [60, 75, 90],
  sentries: [60, 75, 90],
  tornmap: [75, 90, 90],
  // 20 words at the last keys (owner, 2 Dec 2026), which needs more than a minute of typing: words.ts
  chain: WORD_GAME_SECONDS,
  ladder: WORD_GAME_SECONDS,
  // 3, 4 and 4 targets on a 4×4, 4×4 and 5×5 grid (owner, 25 Dec 2026); the database's puzzle_seconds() gives the same
  numbermatch: [60, 75, 90],
  // Brain Teasers (owner, 26 Dec 2026): a moment to think, and the answer typed; puzzle_seconds() in the database matches
  teasers: [75, 90, 120],
  // The typed ones (owner, 26 Dec 2026): short answers quicker, the long reads and the codes more; puzzle_seconds() matches
  anagrams: [60, 75, 90],
  capitals: [45, 60, 75],
  opposites: [45, 60, 75],
  decode: [75, 90, 120],
  sequence: [60, 75, 90],
  missing: [60, 75, 90],
  clock: [60, 75, 90],
  memory: [60, 75, 90],
  science: [60, 75, 90],
  rebus: [75, 90, 105],
  riddles: [75, 90, 105],
  whoami: [60, 75, 90],
  proverbs: [60, 75, 90],
  animals: [60, 75, 90],
  movies: [60, 75, 90],
  emoji: [60, 75, 90],
  landmarks: [60, 75, 90],
  nextup: [60, 75, 90],
  hidden: [75, 90, 105],
  traits: [60, 75, 90],
  sentences: [60, 75, 90],
  crossword: [75, 90, 120],
  logic: [90, 105, 120],
  // The boards (owner, 26 Dec 2026)
  wordsearch: [60, 75, 90],
  nonogram: [75, 90, 120],
  spotdiff: [60, 75, 90],
  scales: [45, 60, 75],
  floor: [45, 60, 75],
  pairs: [60, 75, 90],
  lanterns: [60, 75, 90],
  slide: [60, 75, 90],
};
export const puzzleSeconds = (kind: PuzzleKind, level: number) => PUZZLE_SECONDS[kind]?.[Math.max(1, Math.min(3, Math.round(level || 1))) - 1] ?? 60;

/** Who the puzzle is for: `nigeria` for a player in Nigeria (Nigeria's own acronyms too: Loota plays as the country you're in). */
export type PuzzleFor = { nigeria?: boolean };

/** The puzzle for a kind and level (1–3), from a seed. */
export function makePuzzle(kind: PuzzleKind, level: number, seed: number, penalty?: (key: string) => number, who: PuzzleFor = {}): { puzzle: AnyPuzzle; answer: unknown } {
  const l = Math.max(1, Math.min(3, Math.round(level || 1)));
  if (kind === "tornmap") throw new Error("A Torn Map needs its streets: makeTornMap with drawingAround");
  // Every puzzle fair in 60 seconds (owner, 3 Nov 2026: "each puzzle time should be 60"): small boards, with enough
  // given that there's no guessing and the hand has time (scripts/tests/puzzle-sixty-check.mts checks each kind).
  if (kind === "sentries") return makeSentries(seed, [6, 6, 7][l - 1]);
  // One empty square in each box (owner, 7 Nov 2026: "one cell removed from every cell … Just 1"): 72 of 81 given.
  if (kind === "sudoku") return makeSudokuOneEach(seed);
  if (kind === "threads") return makeThreads(seed, [5, 5, 6][l - 1], [4, 5, 5][l - 1]);
  if (kind === "plots") return makePlots(seed, [5, 5, 6][l - 1], [6, 7, 8][l - 1]);
  if (kind === "patchwork") return makePatchwork(seed, [4, 4, 5][l - 1]);
  if (kind === "vowels") return makeVowels(seed, PUZZLE_COUNTS.vowels![l - 1], l);
  // The quick ones (owner, 4 Nov 2026: "grammar, simple algebra, type 5 coutries starting with L, guess the flag, …
  // guess the brand")
  // More of them at the later keys (owner, 8 Nov 2026: "the questions are cheap not tasking").
  if (kind === "grammar") return makeGrammar(seed, PUZZLE_COUNTS.grammar![l - 1], l, penalty);
  if (kind === "algebra") return makeAlgebra(seed, l, PUZZLE_COUNTS.algebra![l - 1]);
  if (kind === "countries") return makeCountries(seed, 5, l); // six is more typing than its time allows (puzzle-sixty-check)
  if (kind === "flags") return makeFlags(seed, PUZZLE_COUNTS.flags![l - 1], penalty);
  if (kind === "brands") return makeBrands(seed, PUZZLE_COUNTS.brands![l - 1], penalty);
  if (kind === "acronyms") return makeAcronyms(seed, PUZZLE_COUNTS.acronyms![l - 1], l, !!who.nigeria, penalty);
  // The word games (owner, 2 Dec 2026): a start word, and 12, 16 or 20 words to make from it (the ladder 10, 13 or 16)
  if (kind === "chain") return makeChain(seed, l);
  if (kind === "ladder") return makeLadder(seed, l);
  if (kind === "numbermatch") return makeNumberMatch(seed, l);
  if (kind === "teasers") return makeTeasers(seed, PUZZLE_COUNTS.teasers![l - 1], l, penalty);
  if (isTypedKind(kind)) return makeTyped(kind, seed, PUZZLE_COUNTS[kind]![l - 1], l, penalty);
  if (kind === "wordsearch") return makeWordSearch(seed, l);
  if (kind === "nonogram") return makeNonogram(seed, l);
  if (kind === "spotdiff") return makeSpotDiff(seed, l);
  if (kind === "scales") return makeScales(seed, l);
  if (kind === "floor") return makeFloor(seed, l);
  if (kind === "pairs") return makePairs(seed, l);
  if (kind === "lanterns") return makeLanterns(seed, l);
  if (kind === "slide") return makeSlide(seed, l);
  if (kind === "route") {
    const [n, keep] = ([[5, 8], [5, 7], [6, 9]] as const)[l - 1];
    return makeRoute(seed, n, keep);
  }
  return makeAdire(seed, 6, [10, 8, 6][l - 1], [20, 18, 16][l - 1]);
}

/**
 * What a puzzle is made of, for the kinds drawn from a list (owner, 19 Nov 2026: "The games are repeated"): the grammar
 * sentences, the vowels' theme, the flags and logos shown, the countries' letter. Empty for a board made fresh each time.
 */
export function puzzleItems(kind: string, puzzle: unknown): string[] {
  const p = puzzle as { items?: { sentence?: string; image?: string; acronym?: string }[]; theme?: string; letter?: string; end?: boolean } | null;
  if (!p) return [];
  if (kind === "grammar") return (p.items ?? []).map((i) => `g:${i.sentence}`);
  if (kind === "flags" || kind === "brands") return (p.items ?? []).map((i) => `${kind}:${i.image}`);
  if (kind === "acronyms") return (p.items ?? []).map((i) => `a:${i.acronym}`);
  if (kind === "teasers") return (p.items ?? []).map((i) => `t:${(i as { clue?: string }).clue}`);
  if (isTypedKind(kind)) return ((p.items ?? []) as TypedItem[]).map((i) => typedKey(kind, i));
  if (kind === "wordsearch" && p.theme) return [`ws:${p.theme}`];
  if (kind === "vowels" && p.theme) return [`v:${p.theme}`];
  if (kind === "countries" && p.letter) return [`c:${p.end ? "end:" : ""}${p.letter}`];
  const start = (puzzle as { start?: string }).start;
  if ((kind === "chain" || kind === "ladder") && start) return [`${kind}:${start}`];
  return [];
}

/**
 * The puzzle, but none of what this player has had already (`seen`: puzzleItems of their past ones), and where it can,
 * none of what the other hunters have now (`others`): other seeds tried until one has nothing of either, or else the
 * one with least seen by this player first, then least held by others (a player who has had nearly everything). The
 * kinds made of several items from a list (grammar, flags, logos) take the unseen ones first.
 */
export function makeFreshPuzzle(kind: PuzzleKind, level: number, seed: number, seen: Set<string>, others: Set<string> = new Set(), who: PuzzleFor = {}) {
  if (!seen.size && !others.size) return makePuzzle(kind, level, seed, undefined, who);
  const penalty = (key: string) => (seen.has(key) ? 1000 : 0) + (others.has(key) ? 1 : 0);
  let best = makePuzzle(kind, level, seed, penalty, who);
  if (!puzzleItems(kind, best.puzzle).length) return best;
  let least = Infinity;
  for (let k = 0; k < 80; k++) {
    const made = k === 0 ? best : makePuzzle(kind, level, (seed + k * 7919) >>> 0, penalty, who);
    const items = puzzleItems(kind, made.puzzle);
    const repeats = items.filter((i) => seen.has(i)).length * 1000 + items.filter((i) => others.has(i)).length;
    if (repeats < least) {
      least = repeats;
      best = made;
    }
    if (repeats === 0) break;
  }
  return best;
}

/**
 * How many of the answers are right, for a puzzle of questions (the grammar, the algebra, the flags, the logos, the
 * lost vowels): "3 of 4 are right" says where to look again without giving any away. Null for a board (a grid, a path).
 */
export function rightCount(kind: PuzzleKind, answer: unknown, solution: unknown): { right: number; of: number } | null {
  if (!Array.isArray(solution) || !Array.isArray(answer)) return null;
  const one = (a: unknown, s: unknown) =>
    kind === "vowels"
      ? checkVowels([s as string], [a as string])
      : kind === "flags"
        ? flagRight(s, a)
        : kind === "brands"
          ? brandRight(s, a)
          : kind === "acronyms"
            ? acronymRight(s, a)
          : kind === "teasers"
            ? teaserRight(s, a)
          : isTypedKind(kind)
            ? typedRight(s, a)
          : kind === "grammar" || kind === "algebra"
            ? Number(a) === s
            : null;
  if (one(answer[0], solution[0]) === null) return null;
  return { right: solution.filter((s, i) => one(answer[i], s)).length, of: solution.length };
}

/**
 * Is one question of a puzzle of questions right (owner, 21 Dec 2026: one question at a time, "it stays on the same
 * question till they get it")? Null when the kind isn't asked one at a time or the question isn't there.
 */
export function checkOne(kind: PuzzleKind, solution: unknown, index: number, answer: unknown): boolean | null {
  if (!Array.isArray(solution) || !Number.isInteger(index) || index < 0 || index >= solution.length || answer == null) return null;
  const s = solution[index];
  if (kind === "vowels") return typeof answer === "string" && checkVowels([s as string], [answer]);
  if (kind === "flags") return flagRight(s, answer);
  if (kind === "brands") return brandRight(s, answer);
  if (kind === "acronyms") return acronymRight(s, answer);
  if (kind === "teasers") return teaserRight(s, answer);
  if (isTypedKind(kind)) return typedRight(s, answer);
  if (kind === "grammar" || kind === "algebra") return String(answer).trim() !== "" && Number(answer) === s;
  return null;
}

/**
 * The name a typed picture puzzle wants, as an Owl Feather shows it: its first letter, then a gap for each letter
 * ("G _ _ _ _" for Ghana; spaces and marks kept). Null when it isn't one.
 */
export function answerHint(kind: PuzzleKind, solution: unknown): string | null {
  const typed = isTypedKind(kind) ? typedMain(solution) : null;
  // (Not for a number or a letter or two: the hint would be the answer)
  if (isTypedKind(kind) && (!typed || /\d/.test(typed) || typed.replace(/[^a-z]/gi, "").length < 3)) return null;
  if (typeof solution !== "string" && !typed) return null;
  if (kind === "acronyms" && typeof solution === "string") return acronymHint(solution);
  const name = typed ?? (kind === "flags" ? flagName(solution as string) : kind === "brands" ? brandName(solution as string) : null);
  if (!name) return null;
  let first = true;
  return [...name]
    .map((ch) => {
      if (!/\p{L}|\p{N}/u.test(ch)) return ch === " " ? "  " : ch;
      if (first) {
        first = false;
        return ch.toUpperCase();
      }
      return "_";
    })
    .join(" ")
    .replace(/ {3,}/g, "   ");
}

/**
 * Is this answer right, by the puzzle's rules? (Sentries: [row, col] pairs; Route: squares in order; Adire: the cloth.)
 * Lost Vowels is checked against its stored words (`solution`): the puzzle on the phone doesn't hold them.
 */
export function checkPuzzle(kind: PuzzleKind, puzzle: AnyPuzzle, answer: unknown, solution?: unknown): boolean {
  try {
    if (kind === "sudoku") return checkSudoku(puzzle as SudokuPuzzle, answer as number[]);
    if (kind === "threads") return checkThreads(puzzle as ThreadsPuzzle, answer as number[][]);
    if (kind === "plots") return checkPlots(puzzle as PlotsPuzzle, answer as PlotsAnswer);
    if (kind === "patchwork") return checkPatchwork(puzzle as PatchworkPuzzle, answer as PatchworkPlacement[]);
    if (kind === "vowels") return checkVowels(solution as VowelsAnswer, answer as string[]);
    if (kind === "grammar") return checkGrammar(solution as number[], answer as number[]);
    if (kind === "algebra") return checkAlgebra(solution as number[], answer as number[]);
    if (kind === "countries") return checkCountries(puzzle as CountriesPuzzle, answer as string[]);
    if (kind === "flags") return checkFlags(solution as string[], answer as unknown[]);
    if (kind === "brands") return checkBrands(solution as string[], answer as unknown[]);
    if (kind === "acronyms") return checkAcronyms(solution as AcronymsAnswer, answer as unknown[]);
    if (kind === "chain") return checkChain(puzzle as WordGamePuzzle, answer);
    if (kind === "ladder") return checkLadder(puzzle as WordGamePuzzle, answer);
    if (kind === "numbermatch") return checkNumberMatch(puzzle as NumberMatchPuzzle, answer);
    if (kind === "teasers") return checkTeasers(solution as TeasersAnswer, answer as unknown[]);
    if (isTypedKind(kind)) return checkTyped(solution as TypedAnswer, answer as unknown[]);
    if (kind === "wordsearch") return checkWordSearch(puzzle as WordSearchPuzzle, answer);
    if (kind === "nonogram") return checkNonogram(puzzle as NonogramPuzzle, answer);
    if (kind === "spotdiff") return checkSpotDiff(puzzle as SpotDiffPuzzle, answer);
    if (kind === "scales") return checkScales(puzzle as ScalesPuzzle, answer);
    if (kind === "floor") return checkFloor(puzzle as FloorPuzzle, answer);
    if (kind === "pairs") return checkPairs(puzzle as PairsPuzzle, answer);
    if (kind === "lanterns") return checkLanterns(puzzle as LanternsPuzzle, answer);
    if (kind === "slide") return checkSlide(puzzle as SlidePuzzle, answer);
    if (kind === "sentries") return checkSentries(puzzle as SentriesPuzzle, answer as number[][]);
    if (kind === "route") return checkRoute(puzzle as RoutePuzzle, answer as number[]);
    if (kind === "tornmap") return checkTornMap(puzzle as TornMapPuzzle, answer as TornMapAnswer);
    return checkAdire(puzzle as AdirePuzzle, answer as number[]);
  } catch {
    return false;
  }
}
