/** The Key Trial puzzles' names and rules, for the phone (the puzzles themselves are made on the server). */
export type PuzzleKind = "sentries" | "route" | "adire" | "tornmap" | "sudoku" | "threads" | "plots" | "patchwork" | "vowels" | "grammar" | "algebra" | "countries" | "flags" | "brands" | "chain" | "ladder" | "acronyms" | "numbermatch" | "teasers";

export const PUZZLE_NAMES: Record<PuzzleKind, { name: string; rule: string }> = {
  sentries: {
    name: "Sentries",
    rule: "Post one sentry in every row, every column and every coloured district. No two sentries may touch, not even at a corner.",
  },
  route: {
    name: "Route",
    rule: "Draw one route through every square, passing the numbers in order from 1. Move up, down, left or right; never through a wall.",
  },
  tornmap: {
    name: "Torn Map",
    rule: "The map of these very streets was torn to pieces. Tap a piece, then another, to swap them; at the hardest keys tap a chosen piece again to turn it. Put the map back together.",
  },
  sudoku: {
    name: "Sudoku",
    rule: "Half of it is done. Fill in the rest: every row, every column and every 3×3 box holds 1 to 9, each once.",
  },
  threads: {
    name: "Threads",
    rule: "Join each pair of matching beads with one thread. Threads never cross or share a square, and together they fill every square.",
  },
  plots: {
    name: "Plots",
    rule: "Divide the land into rectangular plots. Each plot holds exactly one number: how many squares it covers. Drag from corner to corner to mark a plot.",
  },
  patchwork: {
    name: "Patchwork",
    rule: "Fill the outline with every patch: no gaps, no overlaps. Pick a patch, turn it if you need to, then tap where its marked square goes.",
  },
  grammar: {
    name: "Grammar",
    rule: "Each sentence has a gap. Pick the word that fills it correctly. Two wrong picks and the round is lost.",
  },
  // Maths, not only algebra (owner, 21 Dec 2026: "word math, not only factorization… what come after in a fibonnaci
  // series… simply and yet trickish"): the kind keeps its old name, "algebra", in the database.
  algebra: {
    name: "Maths",
    rule: "Equations, number patterns and word sums. Every answer is a whole number: type it in.",
  },
  countries: {
    name: "Name the countries",
    rule: "Type countries that start (or end, when it says so) with the letter. Any will do, as long as each is a real country and none twice.",
  },
  flags: {
    name: "Guess the flag",
    rule: "Whose flag is it? Type the country for each one.",
  },
  brands: {
    name: "Guess the logo",
    rule: "Whose logo is it? Type the brand for each one.",
  },
  chain: {
    name: "Word Chain",
    rule: "Each word starts with the last letter of the word before: mango, onion, nail… Any real word of 3 letters or more, none twice. Make them all before the time runs out.",
  },
  ladder: {
    name: "Word Ladder",
    rule: "Change one letter to make a new four-letter word: card, care, core, more… Tap a letter, then the new one. No word twice. Make them all before the time runs out.",
  },
  vowels: {
    name: "Lost Vowels",
    rule: "The vowels have fallen out of these words. Read the theme and the clue, and type the missing letters into the gaps. Three wrong words and the round is lost.",
  },
  acronyms: {
    name: "Acronyms",
    rule: "What do the letters stand for? Type the full meaning: capitals and little words like \"of\" don't matter, and a small slip is forgiven.",
  },
  numbermatch: {
    name: "Number Match",
    rule: "A target number and a grid of numbers. Tap two numbers that make the target: added together, or one taken from the other. Then the next target.",
  },
  teasers: {
    name: "Brain Teaser",
    rule: "Trick questions: read carefully, the obvious answer is usually wrong. Type your answer (a word or a number).",
  },
  adire: {
    name: "Adire",
    rule: "Dye every square indigo or white. Each row and column has as many of each; never three alike side by side. = means the same, × means different.",
  },
};

/**
 * How many questions a puzzle of questions has, by level (1–3): the same numbers makePuzzle uses (index.ts reads them
 * from here), so the start card can say "solve 5 questions" before the puzzle is made.
 */
export const PUZZLE_COUNTS: Partial<Record<PuzzleKind, [number, number, number]>> = {
  grammar: [4, 5, 6],
  algebra: [5, 5, 5],
  flags: [3, 4, 5],
  brands: [3, 4, 5],
  vowels: [3, 4, 5],
  acronyms: [3, 3, 4],
  teasers: [3, 3, 3],
};

/**
 * The puzzles asked one question at a time, full screen (owner, 21 Dec 2026: "instead of showing all the 5 questions at
 * once… when they submit the answer, the next question comes… it stays on the same question till they get it").
 */
/**
 * Hearts for a puzzle of questions: grammar has 2, Lost Vowels 3 (owner, 22 Dec 2026: the gaps already give clues, "the
 * life option should be deployed in this category too"); an Owl Feather adds one, kept in the puzzle as `lives`. Others,
 * none (no limit).
 */
export const GRAMMAR_LIVES = 2;
export const VOWELS_LIVES = 3;
export const HEART_LIVES: Partial<Record<string, number>> = { grammar: GRAMMAR_LIVES, vowels: VOWELS_LIVES };
export function puzzleLives(kind: string, puzzle: unknown): number {
  const base = HEART_LIVES[kind];
  if (!base) return 0;
  const l = Number((puzzle as { lives?: unknown } | null)?.lives);
  return Number.isInteger(l) && l > 0 ? l : base;
}
export const STEPPED_KINDS: PuzzleKind[] = ["grammar", "algebra", "flags", "brands", "vowels", "acronyms", "teasers"];

const lvl = (level: number) => Math.max(1, Math.min(3, Math.round(level || 1))) - 1;
export const puzzleCount = (kind: PuzzleKind, level: number) => PUZZLE_COUNTS[kind]?.[lvl(level)] ?? null;

/** The start card's line (owner, 21 Dec 2026: "Category - Sudoku, solve the missing cell, timer 70sec"). */
export function puzzleTask(kind: PuzzleKind, level: number): string {
  const n = puzzleCount(kind, level);
  // Grammar has two hearts (owner, 21 Dec 2026: a pick of two or three words can be guessed, "if 2 misses before the end
  // of all the questions. It is counted as all fails")
  if (n && kind === "grammar") return `Solve ${n} questions to pass this round. Miss twice and you fail.`;
  if (n && kind === "vowels") return `Fill the gaps in ${n} words to pass this round. Three wrong words and you fail.`;
  if (n) return `Solve ${n} questions to pass this round. All must be right.`;
  const tasks: Partial<Record<PuzzleKind, string>> = {
    sudoku: "Fill in the missing cells.",
    route: "Draw one route through every square.",
    threads: "Join every pair of matching beads.",
    plots: "Divide the land into plots.",
    patchwork: "Fill the outline with every patch.",
    adire: "Dye every square indigo or white.",
    sentries: "Post a sentry in every row and column.",
    tornmap: "Put the torn map back together.",
    countries: "Name 5 countries that start or end with the letter.",
    chain: "Make the word chain before the time runs out.",
    ladder: "Climb the word ladder before the time runs out.",
    numbermatch: "Find two numbers that make each target.",
  };
  return tasks[kind] ?? "Solve the puzzle.";
}
