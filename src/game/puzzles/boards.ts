/**
 * The tap-to-play boards (owner, 26 Dec 2026: "add every one of them"): Word Search, Nonogram, Spot the Difference, and
 * from the Djinn's Wager (owner, 24 Dec 2026: "add them to the list of things to be done after the reset") the Scales
 * (tap stones until the pan weighs what the idol does) and the Cursed Floor (cross from the bottom row to the top,
 * stepping only on numbers one number divides evenly). Each made from a seed and checked by its rules: any right answer
 * wins, not only the one kept.
 */
import { seeded, type Rng } from "./rng.ts";

const lvl = (l: number) => Math.max(1, Math.min(3, Math.round(l || 1)));

// ——— Word Search ———
const THEMES: [string, string[]][] = [
  ["Fruits", ["MANGO", "APPLE", "LEMON", "GRAPE", "PEAR", "PLUM", "LIME", "MELON", "KIWI", "DATE", "FIG", "BANANA", "ORANGE", "CHERRY", "GUAVA", "PAPAYA"]],
  ["Animals", ["LION", "TIGER", "ZEBRA", "HORSE", "CAMEL", "GOAT", "SHEEP", "MOUSE", "SNAKE", "EAGLE", "HIPPO", "RHINO", "PANDA", "OTTER", "SLOTH", "BEAR"]],
  ["Colours", ["RED", "BLUE", "GREEN", "PINK", "BLACK", "WHITE", "BROWN", "GREY", "GOLD", "PURPLE", "ORANGE", "YELLOW", "SILVER", "CREAM", "NAVY"]],
  ["In the kitchen", ["POT", "PAN", "OVEN", "SPOON", "FORK", "KNIFE", "PLATE", "BOWL", "CUP", "KETTLE", "STOVE", "SINK", "TRAY", "WHISK", "LADLE", "GRATER"]],
  ["Football", ["GOAL", "BALL", "KICK", "PITCH", "COACH", "SCORE", "CORNER", "MATCH", "TEAM", "KEEPER", "PASS", "SHOOT", "CARD", "FOUL", "CUP", "LEAGUE"]],
  ["Weather", ["RAIN", "SNOW", "WIND", "STORM", "CLOUD", "SUNNY", "FOG", "HAIL", "MIST", "FROST", "THUNDER", "HEAT", "COLD", "BREEZE", "DROUGHT"]],
  ["The body", ["HEAD", "HAND", "FOOT", "KNEE", "NOSE", "EAR", "EYE", "MOUTH", "HEART", "LUNG", "BRAIN", "LIVER", "ELBOW", "ANKLE", "CHIN", "TOOTH", "THUMB"]],
  ["Music", ["DRUM", "SONG", "BAND", "PIANO", "GUITAR", "FLUTE", "NOTE", "BEAT", "TUNE", "CHOIR", "SINGER", "BASS", "RAP", "JAZZ", "VIOLIN", "LYRICS"]],
  ["Space", ["STAR", "MOON", "SUN", "MARS", "VENUS", "ORBIT", "COMET", "ROCKET", "PLANET", "EARTH", "SATURN", "GALAXY", "METEOR", "ALIEN", "NOVA"]],
  ["Ocean life", ["FISH", "SHARK", "WHALE", "CRAB", "SQUID", "CORAL", "SEAL", "EEL", "OCTOPUS", "SHRIMP", "TURTLE", "STARFISH", "OYSTER", "DOLPHIN", "TUNA"]],
  ["School", ["DESK", "BOOK", "PEN", "CHALK", "CLASS", "EXAM", "TEST", "RULER", "PAPER", "LESSON", "PUPIL", "TEACHER", "BELL", "MATHS", "GRADE", "BOARD"]],
  ["Clothes", ["SHIRT", "SKIRT", "DRESS", "SOCKS", "SHOES", "HAT", "CAP", "SCARF", "COAT", "JEANS", "BOOTS", "TIE", "BELT", "GLOVES", "JACKET", "GOWN"]],
  ["Travel", ["BUS", "TRAIN", "PLANE", "TAXI", "SHIP", "BOAT", "ROAD", "MAP", "TICKET", "BAG", "HOTEL", "VISA", "TRIP", "PORT", "BIKE", "CAR"]],
  ["Jobs", ["DOCTOR", "NURSE", "PILOT", "CHEF", "FARMER", "TEACHER", "DRIVER", "BAKER", "JUDGE", "TAILOR", "LAWYER", "SINGER", "ACTOR", "POLICE", "SOLDIER", "BANKER"]],
  ["Birds", ["OWL", "HAWK", "DOVE", "CROW", "DUCK", "SWAN", "EAGLE", "ROBIN", "PARROT", "PIGEON", "HERON", "STORK", "FINCH", "RAVEN", "HEN", "GOOSE"]],
  ["Trees and plants", ["OAK", "PALM", "PINE", "ROSE", "LILY", "FERN", "MOSS", "TULIP", "CACTUS", "BAMBOO", "IROKO", "BAOBAB", "MAPLE", "DAISY", "IVY", "REED"]],
  ["Countries", ["CHAD", "MALI", "PERU", "IRAN", "CUBA", "OMAN", "INDIA", "CHINA", "GHANA", "KENYA", "EGYPT", "JAPAN", "SPAIN", "ITALY", "BRAZIL", "FRANCE"]],
  ["Food", ["RICE", "BREAD", "BEANS", "YAM", "SOUP", "STEW", "PASTA", "PIZZA", "EGG", "CAKE", "MEAT", "FISH", "SALAD", "HONEY", "TEA", "PIE"]],
  ["Shapes", ["CIRCLE", "SQUARE", "OVAL", "CUBE", "CONE", "STAR", "HEART", "ARROW", "CROSS", "RING", "SPHERE", "PRISM", "LINE", "DOT", "KITE", "ARC"]],
  ["Games", ["CHESS", "LUDO", "CARDS", "DICE", "TAG", "QUIZ", "DARTS", "POKER", "TENNIS", "GOLF", "POOL", "BINGO", "MAZE", "PUZZLE", "RUGBY", "TOP"]],
];
export type WordSearchPuzzle = { n: number; grid: string; words: string[]; theme: string };
/** For each word, its first square and its last (either way round). */
export type WordSearchAnswer = [number, number][];
const DIRS_ALL: [number, number][] = [[0, 1], [1, 0], [1, 1], [-1, 1], [0, -1], [-1, 0], [-1, -1], [1, -1]];

function occurrences(grid: string, n: number, word: string) {
  let k = 0;
  for (let r = 0; r < n; r++)
    for (let c = 0; c < n; c++)
      for (const [dr, dc] of DIRS_ALL) {
        let ok = true;
        for (let i = 0; i < word.length && ok; i++) {
          const rr = r + dr * i, cc = c + dc * i;
          ok = rr >= 0 && cc >= 0 && rr < n && cc < n && grid[rr * n + cc] === word[i];
        }
        if (ok) k++;
      }
  return k;
}

export function makeWordSearch(seed: number, level = 1): { puzzle: WordSearchPuzzle; answer: WordSearchAnswer } {
  const rng = seeded(seed);
  const l = lvl(level);
  const n = l >= 3 ? 7 : 6, count = l >= 3 ? 5 : 4;
  const dirs: [number, number][] = l >= 3 ? [[0, 1], [1, 0], [1, 1], [0, -1], [-1, 0]] : [[0, 1], [1, 0]];
  for (let attempt = 0; ; attempt++) {
    const [theme, all] = THEMES[rng.int(THEMES.length)];
    const words = rng.shuffle(all.filter((w) => w.length <= n)).slice(0, count);
    const cells: (string | null)[] = Array(n * n).fill(null);
    const answer: WordSearchAnswer = [];
    let placed = true;
    for (const w of words) {
      let done = false;
      for (let t = 0; t < 200 && !done; t++) {
        const [dr, dc] = dirs[rng.int(dirs.length)];
        const r = rng.int(n), c = rng.int(n);
        const er = r + dr * (w.length - 1), ec = c + dc * (w.length - 1);
        if (er < 0 || ec < 0 || er >= n || ec >= n) continue;
        let fits = true;
        for (let i = 0; i < w.length && fits; i++) {
          const at = cells[(r + dr * i) * n + c + dc * i];
          fits = at === null || at === w[i];
        }
        if (!fits) continue;
        for (let i = 0; i < w.length; i++) cells[(r + dr * i) * n + c + dc * i] = w[i];
        answer.push([r * n + c, er * n + ec]);
        done = true;
      }
      if (!done) placed = false;
    }
    if (!placed && attempt < 500) continue;
    const letters = "ABCDEFGHIJKLMNOPRSTUWY";
    const grid = cells.map((ch) => ch ?? letters[rng.int(letters.length)]).join("");
    // Each word once and only once (no second copy, no copy of a word made by the filler)
    if (attempt < 500 && !words.every((w) => occurrences(grid, n, w) + (w === [...w].reverse().join("") ? -1 : 0) === 1)) continue;
    return { puzzle: { n, grid, words, theme }, answer };
  }
}

/** The squares from one to the other in a straight line (across, down or diagonal), or null. */
export function lineCells(n: number, a: number, b: number): number[] | null {
  const r1 = Math.floor(a / n), c1 = a % n, r2 = Math.floor(b / n), c2 = b % n;
  const dr = Math.sign(r2 - r1), dc = Math.sign(c2 - c1);
  const len = Math.max(Math.abs(r2 - r1), Math.abs(c2 - c1));
  if (r1 !== r2 && c1 !== c2 && Math.abs(r2 - r1) !== Math.abs(c2 - c1)) return null;
  return Array.from({ length: len + 1 }, (_, i) => (r1 + dr * i) * n + c1 + dc * i);
}
/** Which word (its number) a line from `a` to `b` spells, either way; -1 for none. */
export function wordAt(p: WordSearchPuzzle, a: number, b: number): number {
  const cells = lineCells(p.n, a, b);
  if (!cells || a === b) return -1;
  const s = cells.map((i) => p.grid[i]).join("");
  return p.words.findIndex((w) => w === s || w === [...s].reverse().join(""));
}
export function checkWordSearch(p: WordSearchPuzzle, answer: unknown): boolean {
  if (!Array.isArray(answer) || answer.length !== p.words.length) return false;
  return answer.every((pair, k) => Array.isArray(pair) && pair.length === 2 && pair.every((x) => Number.isInteger(x) && x >= 0 && x < p.n * p.n) && wordAt(p, pair[0], pair[1]) === k);
}

// ——— Nonogram ———
export type NonogramPuzzle = { n: number; rows: number[][]; cols: number[][] };
export type NonogramAnswer = number[];
export const lineClue = (line: number[]) => {
  const out: number[] = [];
  let run = 0;
  for (const v of line) {
    if (v) run++;
    else if (run) {
      out.push(run);
      run = 0;
    }
  }
  if (run) out.push(run);
  return out.length ? out : [0];
};
export const nonogramClues = (n: number, cells: number[]) => ({
  rows: Array.from({ length: n }, (_, r) => lineClue(cells.slice(r * n, r * n + n))),
  cols: Array.from({ length: n }, (_, c) => lineClue(Array.from({ length: n }, (_, r) => cells[r * n + c]))),
});
/** Solved by line logic alone (no guessing): then it has one answer, and a fair one. */
function lineSolves(n: number, rows: number[][], cols: number[][]): boolean {
  const known: (number | null)[] = Array(n * n).fill(null);
  const fits = (clue: number[], mask: number, idx: number[]) => {
    const line = idx.map((_, i) => (mask >> i) & 1);
    if (lineClue(line).join() !== clue.join()) return false;
    return idx.every((cell, i) => known[cell] === null || known[cell] === line[i]);
  };
  let changed = true;
  while (changed) {
    changed = false;
    for (let t = 0; t < 2 * n; t++) {
      const idx = t < n ? Array.from({ length: n }, (_, i) => t * n + i) : Array.from({ length: n }, (_, i) => i * n + (t - n));
      const clue = t < n ? rows[t] : cols[t - n];
      const ok: number[] = [];
      for (let m = 0; m < 1 << n; m++) if (fits(clue, m, idx)) ok.push(m);
      if (!ok.length) return false;
      idx.forEach((cell, i) => {
        if (known[cell] !== null) return;
        const bits = new Set(ok.map((m) => (m >> i) & 1));
        if (bits.size === 1) {
          known[cell] = [...bits][0];
          changed = true;
        }
      });
    }
  }
  return known.every((v) => v !== null);
}
export function makeNonogram(seed: number, level = 1): { puzzle: NonogramPuzzle; answer: NonogramAnswer } {
  const rng = seeded(seed);
  const n = lvl(level) >= 3 ? 6 : 5;
  for (let attempt = 0; ; attempt++) {
    const cells: number[] = Array.from({ length: n * n }, () => (rng.next() < 0.58 ? 1 : 0));
    const filled = cells.reduce((a, b) => a + b, 0);
    if (filled < n * n * 0.4 || filled > n * n * 0.75) continue;
    const { rows, cols } = nonogramClues(n, cells);
    if (lineSolves(n, rows, cols) || attempt > 400) return { puzzle: { n, rows, cols }, answer: cells };
  }
}
export function checkNonogram(p: NonogramPuzzle, answer: unknown): boolean {
  if (!Array.isArray(answer) || answer.length !== p.n * p.n || !answer.every((v) => v === 0 || v === 1)) return false;
  const { rows, cols } = nonogramClues(p.n, answer as number[]);
  return JSON.stringify(rows) === JSON.stringify(p.rows) && JSON.stringify(cols) === JSON.stringify(p.cols);
}

// ——— Spot the Difference ———
const PICS = ["🍎", "🍌", "🍇", "⭐", "🌙", "☀️", "⚽", "🎈", "🐟", "🐢", "🌵", "🌸", "🔑", "🎲", "🍄", "🐞", "🚗", "🎁"];
export type SpotDiffPuzzle = { n: number; left: string[]; right: string[] };
/** The squares that differ, in any order. */
export type SpotDiffAnswer = number[];
export function makeSpotDiff(seed: number, level = 1): { puzzle: SpotDiffPuzzle; answer: SpotDiffAnswer } {
  const rng = seeded(seed);
  const l = lvl(level);
  const n = l >= 3 ? 6 : 5, count = l >= 3 ? 5 : 3;
  const pics = rng.shuffle(PICS).slice(0, l >= 3 ? 9 : 7);
  const left = Array.from({ length: n * n }, () => pics[rng.int(pics.length)]);
  const right = [...left];
  const spots = rng.shuffle(Array.from({ length: n * n }, (_, i) => i)).slice(0, count).sort((a, b) => a - b);
  for (const i of spots) {
    const others = pics.filter((x) => x !== left[i]);
    right[i] = others[rng.int(others.length)];
  }
  return { puzzle: { n, left, right }, answer: spots };
}
export const spotDiffs = (p: SpotDiffPuzzle) => p.left.map((x, i) => (x !== p.right[i] ? i : -1)).filter((i) => i >= 0);
export function checkSpotDiff(p: SpotDiffPuzzle, answer: unknown): boolean {
  if (!Array.isArray(answer)) return false;
  const want = spotDiffs(p);
  const got = [...new Set(answer.map(Number))].sort((a, b) => a - b);
  return got.length === want.length && got.every((v, i) => v === want[i]);
}

// ——— The Scales ———
export type ScalesPuzzle = { stones: number[]; target: number };
/** The stones put on the pan. */
export type ScalesAnswer = number[];
export function makeScales(seed: number, level = 1): { puzzle: ScalesPuzzle; answer: ScalesAnswer } {
  const rng = seeded(seed);
  const l = lvl(level);
  const count = l >= 3 ? 8 : 6, hi = l >= 3 ? 40 : 20, take = l >= 3 ? 4 : 3;
  const pool = rng.shuffle(Array.from({ length: hi - 1 }, (_, k) => k + 2));
  const stones = pool.slice(0, count);
  const answer = rng.shuffle(stones.map((_, i) => i)).slice(0, take).sort((a, b) => a - b);
  const target = answer.reduce((s, i) => s + stones[i], 0);
  return { puzzle: { stones, target }, answer };
}
export function checkScales(p: ScalesPuzzle, answer: unknown): boolean {
  if (!Array.isArray(answer) || !answer.length) return false;
  const picked = [...new Set(answer.map(Number))];
  if (picked.length !== answer.length || picked.some((i) => !Number.isInteger(i) || i < 0 || i >= p.stones.length)) return false;
  return picked.reduce((s, i) => s + p.stones[i], 0) === p.target;
}

// ——— The Cursed Floor ———
export type FloorPuzzle = { n: number; cells: number[]; k: number };
/** The tiles stepped on, from the bottom row to the top. */
export type FloorAnswer = number[];
function walk(rng: Rng, n: number): number[] {
  // Up, left or right, never back on itself, from the bottom row to the top
  let r = n - 1, c = rng.int(n);
  const path = [r * n + c];
  let side = 0;
  while (r > 0) {
    const options: [number, number][] = [[-1, 0]];
    if (side <= 0 && c > 0 && !path.includes(r * n + c - 1)) options.push([0, -1]);
    if (side >= 0 && c < n - 1 && !path.includes(r * n + c + 1)) options.push([0, 1]);
    const [dr, dc] = options[rng.int(options.length)];
    if (dr) side = 0;
    else side = dc;
    r += dr;
    c += dc;
    path.push(r * n + c);
  }
  return path;
}
export function makeFloor(seed: number, level = 1): { puzzle: FloorPuzzle; answer: FloorAnswer } {
  const rng = seeded(seed);
  const l = lvl(level);
  const n = l >= 3 ? 6 : 5;
  const k = l >= 3 ? [3, 4, 6, 7][rng.int(4)] : [3, 4][rng.int(2)];
  let path = walk(rng, n);
  for (let t = 0; t < 20 && path.length < n + 2; t++) path = walk(rng, n);
  const multiple = () => k * (2 + rng.int(Math.floor(99 / k) - 1));
  const other = () => {
    for (;;) {
      const v = 10 + rng.int(90);
      if (v % k) return v;
    }
  };
  const cells = Array.from({ length: n * n }, (_, i) => (path.includes(i) ? multiple() : other()));
  // A few false trails: safe tiles off the path that lead nowhere
  const decoys = rng.shuffle(cells.map((_, i) => i).filter((i) => !path.includes(i))).slice(0, l >= 3 ? 5 : 3);
  for (const i of decoys) cells[i] = multiple();
  return { puzzle: { n, cells, k }, answer: path };
}
export function checkFloor(p: FloorPuzzle, answer: unknown): boolean {
  if (!Array.isArray(answer) || answer.length < p.n) return false;
  const path = answer.map(Number);
  if (new Set(path).size !== path.length || path.some((i) => !Number.isInteger(i) || i < 0 || i >= p.n * p.n)) return false;
  if (Math.floor(path[0] / p.n) !== p.n - 1 || Math.floor(path[path.length - 1] / p.n) !== 0) return false;
  return path.every((i, s) => {
    if (p.cells[i] % p.k) return false;
    if (s === 0) return true;
    const a = path[s - 1];
    const dr = Math.abs(Math.floor(a / p.n) - Math.floor(i / p.n)), dc = Math.abs((a % p.n) - (i % p.n));
    return dr + dc === 1;
  });
}

// ——— Pairs (owner, 26 Dec 2026: "the flip card can be made a category too, we could have many card tiles since we play
// puzzles on full screen") ———
const FACES = ["🍎", "🍌", "🍇", "🍉", "🍍", "🥥", "🌶️", "🥕", "🌽", "🍄", "🐘", "🦁", "🐢", "🐟", "🦜", "🐝", "🦋", "🐌", "⚽", "🏀", "🎲", "🎈", "🎁", "🔑", "⏰", "🚲", "🚗", "⛵", "✈️", "🚀", "⭐", "🌙", "☀️", "⚡", "❄️", "🔥", "🌵", "🌻", "🎸", "🥁", "👑", "💎", "🧲", "📯", "🪁", "🛶", "🏺", "🧭"];
export type PairsPuzzle = { cols: number; cards: string[] };
/** The cards turned over, in order: two at a time. */
export type PairsAnswer = number[];
export function makePairs(seed: number, level = 1): { puzzle: PairsPuzzle; answer: PairsAnswer } {
  const rng = seeded(seed);
  const l = lvl(level);
  // 4×4, 5×4 and 6×4: wide boards for a phone held sideways (the game plays full screen)
  const cols = [4, 5, 6][l - 1], pairs = cols * 2;
  const faces = rng.shuffle(FACES).slice(0, pairs);
  const cards = rng.shuffle([...faces, ...faces]);
  const answer = faces.flatMap((f) => cards.flatMap((c, i) => (c === f ? [i] : [])));
  return { puzzle: { cols, cards }, answer };
}
/** The board after these turns: the cards matched, the ones face up now, and how many pairs didn't match. */
export function pairsState(cards: string[], flips: number[]) {
  const matched = new Set<number>();
  let open: number[] = [], misses = 0, bad = false;
  for (let k = 0; k < flips.length; k += 2) {
    const a = flips[k], b = flips[k + 1];
    if (!Number.isInteger(a) || a < 0 || a >= cards.length || matched.has(a)) bad = true;
    if (b === undefined) {
      open = [a];
      break;
    }
    if (!Number.isInteger(b) || b < 0 || b >= cards.length || matched.has(b) || a === b) bad = true;
    if (cards[a] === cards[b] && a !== b) {
      matched.add(a).add(b);
      open = [];
    } else {
      misses++;
      open = [a, b];
    }
  }
  return { matched, open, misses, bad, mismatch: open.length === 2 };
}
export function checkPairs(p: PairsPuzzle, answer: unknown): boolean {
  if (!Array.isArray(answer) || answer.length > 2000) return false;
  const s = pairsState(p.cards, answer.map(Number));
  return !s.bad && s.matched.size === p.cards.length;
}

// ——— The Lanterns: tap one and it and its four neighbours switch, on to off or off to on. Light them all. ———
export type LanternsPuzzle = { n: number; lit: number[] };
/** The lanterns tapped an odd number of times (taps undo each other, and the order doesn't matter). */
export type LanternsAnswer = number[];
export const lanternReach = (n: number, i: number) => {
  const r = Math.floor(i / n), c = i % n;
  return [i, ...(r > 0 ? [i - n] : []), ...(r < n - 1 ? [i + n] : []), ...(c > 0 ? [i - 1] : []), ...(c < n - 1 ? [i + 1] : [])];
};
/** The lanterns lit after these taps. */
export function lanternsAfter(p: LanternsPuzzle, taps: number[]) {
  const on = new Set(p.lit);
  for (const t of taps) for (const j of lanternReach(p.n, t)) if (!on.delete(j)) on.add(j);
  return on;
}
export function makeLanterns(seed: number, level = 1): { puzzle: LanternsPuzzle; answer: LanternsAnswer } {
  const rng = seeded(seed);
  const l = lvl(level);
  const n = l === 1 ? 4 : 5, presses = [3, 4, 5][l - 1];
  for (;;) {
    const answer = rng.shuffle(Array.from({ length: n * n }, (_, i) => i)).slice(0, presses).sort((a, b) => a - b);
    // From all lit, the taps put some out; the same taps light them again (each tap undoes itself)
    const lit = [...lanternsAfter({ n, lit: Array.from({ length: n * n }, (_, i) => i) }, answer)].sort((x, y) => x - y);
    // Enough dark to be a puzzle, and never already lit
    if (n * n - lit.length >= presses + 2) return { puzzle: { n, lit }, answer };
  }
}
export function checkLanterns(p: LanternsPuzzle, answer: unknown): boolean {
  if (!Array.isArray(answer) || answer.length > p.n * p.n * 4) return false;
  const taps = answer.map(Number);
  if (taps.some((t) => !Number.isInteger(t) || t < 0 || t >= p.n * p.n)) return false;
  return lanternsAfter(p, taps).size === p.n * p.n;
}

// ——— The Sliding Tiles: slide the numbered tiles into order, 1 at the top left, the gap at the bottom right ———
export type SlidePuzzle = { n: number; tiles: number[] };
/** The tiles moved, in order (each one next to the gap when it moved). */
export type SlideAnswer = number[];
/** The board after sliding this tile into the gap, or null if it isn't next to the gap. */
export function slideTile(n: number, tiles: number[], tile: number): number[] | null {
  const at = tiles.indexOf(tile), gap = tiles.indexOf(0);
  if (tile === 0 || at < 0) return null;
  const dr = Math.abs(Math.floor(at / n) - Math.floor(gap / n)), dc = Math.abs((at % n) - (gap % n));
  if (dr + dc !== 1) return null;
  const next = [...tiles];
  [next[at], next[gap]] = [next[gap], next[at]];
  return next;
}
export const slideSolved = (tiles: number[]) => tiles.every((t, i) => t === (i === tiles.length - 1 ? 0 : i + 1));
export function makeSlide(seed: number, level = 1): { puzzle: SlidePuzzle; answer: SlideAnswer } {
  const rng = seeded(seed);
  const l = lvl(level);
  const n = 3, moves = [12, 18, 26][l - 1];
  for (;;) {
    let tiles = Array.from({ length: n * n }, (_, i) => (i === n * n - 1 ? 0 : i + 1));
    const path: number[] = [];
    let last = -1;
    while (path.length < moves) {
      const gap = tiles.indexOf(0);
      const near = lanternReach(n, gap).slice(1).map((j) => tiles[j]).filter((t) => t !== last);
      const t = near[rng.int(near.length)];
      tiles = slideTile(n, tiles, t)!;
      path.push(t);
      last = t;
    }
    // Played back, the same tiles in reverse put it right
    if (!slideSolved(tiles) && tiles.filter((t, i) => t === i + 1).length <= 3) return { puzzle: { n, tiles }, answer: path.reverse() };
  }
}
export function checkSlide(p: SlidePuzzle, answer: unknown): boolean {
  if (!Array.isArray(answer) || !answer.length || answer.length > 2000) return false;
  let tiles = p.tiles;
  for (const t of answer.map(Number)) {
    const next = slideTile(p.n, tiles, t);
    if (!next) return false;
    tiles = next;
  }
  return slideSolved(tiles);
}
