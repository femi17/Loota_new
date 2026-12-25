/**
 * Number Match (owner, 25 Dec 2026: "like word puzzle, but user find 2 number to add or minus to form a whole number
 * that must have been given"): a grid of numbers and a target. Tap two numbers that make the target, added together or
 * one taken from the other; then the next target. Any two numbers that make it are right, and a number can be used
 * again for another target (so an early pick never blocks a later one).
 */
import { seeded } from "./rng.ts";

/** What the player sees: the grid (row by row, `n` wide) and the targets, in order. */
export type NumberMatchPuzzle = { n: number; numbers: number[]; targets: number[] };
/** The answer: for each target, the two squares picked. */
export type NumberMatchAnswer = [number, number][];

/** Grid width, smallest and largest number, and how many targets, by level (1–3). */
const LEVELS: { n: number; lo: number; hi: number; count: number }[] = [
  { n: 4, lo: 1, hi: 30, count: 3 },
  { n: 4, lo: 2, hi: 60, count: 4 },
  { n: 5, lo: 5, hi: 99, count: 4 },
];

/** Do these two numbers make the target, either way? */
export const makes = (a: number, b: number, target: number) => a + b === target || Math.abs(a - b) === target;

/** How many pairs in the grid make the target. */
function ways(numbers: number[], target: number) {
  let w = 0;
  for (let i = 0; i < numbers.length; i++) for (let j = i + 1; j < numbers.length; j++) if (makes(numbers[i], numbers[j], target)) w++;
  return w;
}

export function makeNumberMatch(seed: number, level = 1): { puzzle: NumberMatchPuzzle; answer: NumberMatchAnswer } {
  const rng = seeded(seed);
  const { n, lo, hi, count } = LEVELS[Math.max(1, Math.min(3, Math.round(level || 1))) - 1];
  // Different numbers, so no square is a copy of another
  const pool = rng.shuffle(Array.from({ length: hi - lo + 1 }, (_, k) => lo + k));
  const numbers = pool.slice(0, n * n);
  const targets: number[] = [];
  const answer: NumberMatchAnswer = [];
  for (let t = 0; t < count; t++) {
    // Sums and differences take turns; of a few tries, the target fewest pairs make (one or two: a real search)
    const sum = t % 2 === 0;
    let best: { target: number; pair: [number, number]; w: number } | null = null;
    for (let tries = 0; tries < 40; tries++) {
      const i = rng.int(numbers.length);
      let j = rng.int(numbers.length - 1);
      if (j >= i) j++;
      const target = sum ? numbers[i] + numbers[j] : Math.abs(numbers[i] - numbers[j]);
      if (target < 3 || targets.includes(target) || numbers.includes(target)) continue; // never a number already on the grid
      const w = ways(numbers, target);
      if (!best || w < best.w) best = { target, pair: [i, j], w };
      if (w === 1) break;
    }
    if (!best) {
      // (never in practice) any pair at all
      best = { target: numbers[0] + numbers[1], pair: [0, 1], w: 1 };
    }
    targets.push(best.target);
    answer.push(best.pair);
  }
  return { puzzle: { n, numbers, targets }, answer };
}

/** Right when, for every target in turn, two different squares make it. */
export function checkNumberMatch(p: NumberMatchPuzzle, answer: unknown): boolean {
  if (!Array.isArray(answer) || answer.length !== p.targets.length) return false;
  return answer.every((pair, k) => {
    if (!Array.isArray(pair) || pair.length !== 2) return false;
    const [i, j] = pair.map(Number);
    if (!Number.isInteger(i) || !Number.isInteger(j) || i === j) return false;
    if (i < 0 || j < 0 || i >= p.numbers.length || j >= p.numbers.length) return false;
    return makes(p.numbers[i], p.numbers[j], p.targets[k]);
  });
}
