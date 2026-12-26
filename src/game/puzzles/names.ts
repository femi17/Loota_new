/** The Key Trial puzzles' names and rules, for the phone (the puzzles themselves are made on the server). */
export type PuzzleKind = "sentries" | "route" | "adire" | "tornmap" | "sudoku" | "threads" | "plots" | "patchwork" | "vowels" | "grammar" | "algebra" | "countries" | "flags" | "brands" | "chain" | "ladder" | "acronyms" | "numbermatch" | "teasers" | TypedKind | BoardKind;

/** The tap-to-play boards (owner, 26 Dec 2026), Scales and the Cursed Floor from the Djinn's Wager among them (boards.ts). */
export const BOARD_KINDS = ["wordsearch", "nonogram", "spotdiff", "scales", "floor", "pairs", "lanterns", "slide"] as const;
export type BoardKind = (typeof BOARD_KINDS)[number];

/**
 * The "see it, type the answer" kinds (owner, 26 Dec 2026: "add every one of them so we have a strong question
 * database"): asked one at a time, the answer typed (typed.ts makes and checks them).
 */
export const TYPED_KINDS = ["anagrams", "capitals", "opposites", "decode", "sequence", "missing", "clock", "memory", "science", "rebus", "riddles", "whoami", "proverbs", "animals", "movies", "emoji", "landmarks", "nextup", "hidden", "traits", "sentences", "crossword", "logic"] as const;
export type TypedKind = (typeof TYPED_KINDS)[number];
export const isTypedKind = (k: string): k is TypedKind => (TYPED_KINDS as readonly string[]).includes(k);

/** Name the Characteristics: the same word twice? (cat and cats, jump and jumping are the same.) Here so the phone can
 * say so before asking the server. */
export function traitForms(word: string): string[] {
  const t = word.toLowerCase().replace(/[^a-z]/g, "");
  return [t, t.replace(/s$/, ""), t.replace(/es$/, ""), t.replace(/ies$/, "y"), t.replace(/ing$/, ""), t.replace(/ing$/, "e")].filter((x) => x.length >= 2);
}
export const traitSame = (a: string, b: string) => traitForms(a).some((x) => traitForms(b).includes(x));

/** One question of a typed puzzle, as the phone sees it (never its answer). */
export type TypedItem = {
  clue: string;
  /** Shown big above the question (the letters, the code, the sequence, the emoji, the word picture). */
  big?: string;
  mono?: boolean;
  /** Read the Clock: the hands, [hour, minute]. */
  clock?: [number, number];
  /** Missing Number: the blocks, the gap as null; a pyramid (top row first) or a grid of rows. */
  rows?: (number | null)[][];
  shape?: "pyramid" | "grid";
  /** Memory Test: shown for `peek` seconds, then hidden, then the question. */
  memo?: string[];
  peek?: number;
  /** Scrambled Sentences: the words to tap, in their mixed-up order. */
  chips?: string[];
  /** Mini Crossword: the grid's words (where each starts, across or down, how long, its number) and which is asked now. */
  cross?: { w: number; h: number; words: { r: number; c: number; down: boolean; len: number; n: number }[]; at: number };
  /** The keyboard: numbers only, or (the default) the full one. */
  keys?: "digits" | "text";
  /** An Owl Feather: the answer's first letter and its gaps. */
  hint?: string;
};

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
  anagrams: { name: "Anagrams", rule: "The letters of a word, all mixed up. Unscramble them and type the word: any real word that uses every letter counts." },
  capitals: { name: "Capital Cities", rule: "Type the capital city of each country. Watch out: the biggest city isn't always the capital." },
  opposites: { name: "Opposites", rule: "Type the opposite of each word: hot → cold. Any proper opposite counts." },
  decode: { name: "Decode the Message", rule: "A secret message in a simple code. The clue tells you how it was written: work it back and type what it says." },
  sequence: { name: "Number Sequence", rule: "Find the pattern and type the number that comes next." },
  missing: { name: "Missing Number", rule: "A pyramid or a grid of numbers with one gone. Follow its rule and type the missing number." },
  clock: { name: "Read the Clock", rule: "Read the clock's hands and type the time as numbers: 435 for 4:35. At the hardest keys, work out the time a little later." },
  memory: { name: "Memory Test", rule: "Some things flash up for a few seconds, then hide. Remember them: the question comes after." },
  science: { name: "Science Lab", rule: "Science questions with short answers: elements, planets, the body, nature. Type the answer." },
  rebus: { name: "Rebus", rule: "A word picture: where the words sit is the clue (MAN above BOARD = man overboard). Type the phrase." },
  riddles: { name: "Riddles", rule: "Classic riddles. Think sideways and type your answer." },
  whoami: { name: "Who Am I?", rule: "Famous people from around the world describe themselves. Type who they are: a surname is enough." },
  proverbs: { name: "Complete the Proverb", rule: "Sayings from Africa and around the world, with a word or two missing. Type what goes in the gap." },
  animals: { name: "Animal Kingdom", rule: "Questions about animals: babies, groups, record-breakers. Type the answer." },
  movies: { name: "Guess the Movie", rule: "A film described in a line. Type its title." },
  emoji: { name: "Emoji Decoder", rule: "A film, a saying or a thing spelled in emoji. Type what they spell." },
  landmarks: { name: "Famous Landmarks", rule: "Famous places described. Type the landmark's name." },
  nextup: { name: "What Comes Next", rule: "Letter patterns. Find the rule and type what comes next." },
  traits: { name: "Name the Characteristics", rule: "A word, like CAT. Type things about it, one word at a time: what it does, has, eats or sounds like (meow, milk, kitten…). Each one different." },
  sentences: { name: "Scrambled Sentences", rule: "The words of a well-known saying, all mixed up. Tap them in the right order (or type it)." },
  crossword: { name: "Mini Crossword", rule: "A small crossword. Type each word from its clue; the letters it shares fill in the others." },
  logic: { name: "Logic Grid", rule: "Three people, two things each, and a few clues. Work out who has what, then answer the questions." },
  hidden: { name: "Hidden Words", rule: "A word is hidden in each sentence, its letters in a row across the words (camel in \"came late\"). Type it." },
  wordsearch: { name: "Word Search", rule: "Find every word in the grid: tap its first letter, then its last. Words run across or down (and diagonally or backwards at the hardest keys)." },
  nonogram: { name: "Nonogram", rule: "Fill squares to draw a hidden picture. The numbers by each row and column are its runs of filled squares, in order: 3 1 means three filled, a gap, then one." },
  spotdiff: { name: "Spot the Difference", rule: "Two pictures, almost the same. Tap every square that's different." },
  scales: { name: "The Scales", rule: "Tap stones onto the pan until it weighs exactly what the idol does." },
  pairs: { name: "Pairs", rule: "Turn two cards at a time. A pair that matches stays up; two that don't turn back over. Find every pair." },
  lanterns: { name: "The Lanterns", rule: "Light every lantern. Tapping one switches it and the lanterns above, below and beside it: on goes off, off goes on." },
  slide: { name: "Sliding Tiles", rule: "Slide the tiles into order, 1 to 8, with the gap at the bottom right. Tap a tile next to the gap to slide it in." },
  floor: { name: "The Cursed Floor", rule: "Cross from the bottom row to the top, one tile at a time (up, left or right), stepping only on numbers the given number divides evenly. A wrong tile cracks: back to the start." },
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
  anagrams: [3, 3, 4],
  capitals: [4, 4, 5],
  opposites: [4, 5, 5],
  decode: [2, 2, 2],
  sequence: [3, 3, 4],
  missing: [3, 3, 3],
  clock: [3, 3, 3],
  memory: [3, 3, 3],
  science: [4, 4, 4],
  rebus: [3, 3, 3],
  riddles: [3, 3, 3],
  whoami: [3, 3, 3],
  proverbs: [4, 4, 4],
  animals: [4, 4, 4],
  movies: [3, 3, 3],
  emoji: [3, 3, 3],
  landmarks: [3, 3, 3],
  nextup: [3, 3, 4],
  hidden: [3, 3, 3],
  traits: [4, 5, 6],
  sentences: [2, 2, 2],
  crossword: [3, 3, 4],
  logic: [3, 3, 3],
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
export const STEPPED_KINDS: PuzzleKind[] = ["grammar", "algebra", "flags", "brands", "vowels", "acronyms", "teasers", ...TYPED_KINDS];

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
    wordsearch: "Find every word in the grid.",
    nonogram: "Fill the squares the numbers ask for.",
    spotdiff: "Tap every difference.",
    scales: "Balance the scales.",
    floor: "Cross the cursed floor.",
    pairs: "Find every pair.",
    lanterns: "Light every lantern.",
    slide: "Slide the tiles into order.",
  };
  return tasks[kind] ?? "Solve the puzzle.";
}
