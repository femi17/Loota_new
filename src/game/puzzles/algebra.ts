/**
 * Maths (owner, 4 Nov 2026: "simple algebra"; 21 Dec 2026: "there can be word math, not only factorization, there can
 * be what come after in a fibonnaci series. It is not something to be hard, simply and yet trickish"): a mix of
 * equations (find x), number patterns (what comes next), word sums and small tricks. Every answer is a whole number,
 * typed in. A little harder at later keys. The answers stay on the game's server. The kind keeps its old name,
 * "algebra", in the database.
 */
import { seeded, type Rng } from "./rng.ts";

/** `ask`: what the answer box is labelled ("x =", "Next =", "Answer ="). Older puzzles have only the equation. */
export type AlgebraPuzzle = { items: { equation: string; ask?: string }[] };
export type AlgebraAnswer = number[];

type Item = { equation: string; ask: string; x: number };
const pick = <T>(rng: Rng, list: readonly T[]) => list[rng.int(list.length)];

/** Find x: 3x + 4 = 19 at first; then 5x − 7 = 18 or 4(x + 3) = 28; at the last keys x on both sides or a division. */
function equation(rng: Rng, level: number): Item {
  const x = 1 + rng.int(12);
  const a = 2 + rng.int(level >= 2 ? 8 : 4);
  const b = 1 + rng.int(level >= 2 ? 20 : 12);
  const kind = level <= 1 ? pick(rng, [0, 1]) : level === 2 ? pick(rng, [1, 2, 3]) : pick(rng, [2, 3, 4]);
  if (kind === 0) return { equation: `${a}x + ${b} = ${a * x + b}`, ask: "x =", x };
  if (kind === 1) return { equation: `${a}x − ${b} = ${a * x - b}`, ask: "x =", x };
  if (kind === 2) return { equation: `${a}(x + ${(b % 6) + 1}) = ${a * (x + (b % 6) + 1)}`, ask: "x =", x };
  if (kind === 3) {
    const c = 1 + rng.int(4);
    return { equation: `${a + c}x + ${b} = ${c === 1 ? "" : c}x + ${(a + c) * x + b - c * x}`, ask: "x =", x };
  }
  const m = 2 + rng.int(4);
  const q = 2 + rng.int(8);
  const add = 1 + rng.int(m * q - 1); // (x + add) ÷ m = q, with x = m·q − add
  return { equation: `(x + ${add}) ÷ ${m} = ${q}`, ask: "x =", x: m * q - add };
}

/** What comes next: Fibonacci, doubling, adding the same, squares, adding one more each time. */
function pattern(rng: Rng, level: number): Item {
  const shown = (terms: number[]) => `${terms.join(", ")}, ?`;
  const kinds = level <= 1 ? ["fib", "add", "double"] : level === 2 ? ["fib", "double", "squares", "steps"] : ["fib", "triple", "squares", "steps", "minus"];
  const kind = pick(rng, kinds);
  if (kind === "fib") {
    // Each number is the two before it added: 2, 3, 5, 8, 13, ?
    const t = [1 + rng.int(level >= 3 ? 6 : 3), 0];
    t[1] = t[0] + 1 + rng.int(3);
    while (t.length < 6) t.push(t[t.length - 1] + t[t.length - 2]);
    return { equation: shown(t.slice(0, 5)), ask: "Next =", x: t[5] };
  }
  if (kind === "add" || kind === "minus") {
    const step = 2 + rng.int(level >= 2 ? 9 : 5);
    const start = kind === "minus" ? 60 + rng.int(40) : 1 + rng.int(10);
    const t = Array.from({ length: 6 }, (_, i) => start + (kind === "minus" ? -1 : 1) * step * i);
    return { equation: shown(t.slice(0, 5)), ask: "Next =", x: t[5] };
  }
  if (kind === "double" || kind === "triple") {
    const by = kind === "double" ? 2 : 3;
    const start = 1 + rng.int(kind === "double" ? 5 : 3);
    const t = Array.from({ length: 5 }, (_, i) => start * by ** i);
    return { equation: shown(t.slice(0, 4)), ask: "Next =", x: t[4] };
  }
  if (kind === "squares") {
    const from = 1 + rng.int(4);
    const t = Array.from({ length: 6 }, (_, i) => (from + i) ** 2);
    return { equation: shown(t.slice(0, 5)), ask: "Next =", x: t[5] };
  }
  // One more each time: 3, 4, 6, 9, 13, ?
  const start = 1 + rng.int(9);
  const t = [start];
  for (let i = 1; i < 6; i++) t.push(t[i - 1] + i);
  return { equation: shown(t.slice(0, 5)), ask: "Next =", x: t[5] };
}

/** A word sum: plain, everyday, a step or two. */
function wordSum(rng: Rng, level: number): Item {
  const big = level >= 3 ? 2 : 1;
  const kind = rng.int(6);
  if (kind === 0) {
    const on = 12 + rng.int(12) * big;
    const off = 3 + rng.int(8);
    const join = 2 + rng.int(6);
    return { equation: `A bus has ${on} passengers. ${off} get off and ${join} get on. How many are on the bus now?`, ask: "Answer =", x: on - off + join };
  }
  if (kind === 1) {
    const n = 2 + rng.int(4);
    const each = 5 * (2 + rng.int(8));
    const paid = Math.ceil((n * each + 1) / 50) * 50 + (rng.int(2) ? 50 : 0);
    return { equation: `You buy ${n} pens at ${each} coins each and pay with ${paid} coins. How much change do you get?`, ask: "Answer =", x: paid - n * each };
  }
  if (kind === 2) {
    const ada = 6 + rng.int(10);
    const older = 2 + rng.int(6);
    const later = 2 + rng.int(5);
    return { equation: `Sam is ${older} years older than Ada. Ada is ${ada}. How old will Sam be in ${later} years?`, ask: "Answer =", x: ada + older + later };
  }
  if (kind === 3) {
    const boxes = 3 + rng.int(4);
    const each = pick(rng, [6, 10, 12]);
    const broke = 2 + rng.int(6);
    return { equation: `There are ${boxes} boxes of ${each} eggs. ${broke} eggs break. How many eggs are left?`, ask: "Answer =", x: boxes * each - broke };
  }
  if (kind === 4) {
    const spiders = 2 + rng.int(3);
    const dogs = 1 + rng.int(3);
    return { equation: `A spider has 8 legs and a dog has 4. How many legs do ${spiders} spiders and ${dogs} dogs have together?`, ask: "Answer =", x: spiders * 8 + dogs * 4 };
  }
  const hours = 1 + rng.int(3) * big;
  return { equation: `How many minutes are in ${hours} and a half hours?`, ask: "Answer =", x: hours * 60 + 30 };
}

/** A small trick: the quick reading is wrong, the careful one is right. Each has one answer only. */
function trick(rng: Rng): Item {
  const kind = rng.int(7);
  if (kind === 0) {
    const all = 12 + rng.int(9);
    const left = 4 + rng.int(6);
    return { equation: `A farmer has ${all} sheep. All but ${left} run away. How many sheep are left?`, ask: "Answer =", x: left };
  }
  if (kind === 1) {
    const all = 5 + rng.int(6);
    const take = 2 + rng.int(3);
    return { equation: `There are ${all} mangoes on a table. You take away ${take}. How many mangoes do YOU have?`, ask: "Answer =", x: take };
  }
  if (kind === 2) {
    const n = 3 + rng.int(4);
    return { equation: `${n} cats catch ${n} mice in ${n} minutes. How many minutes do ${n * 2} cats take to catch ${n * 2} mice?`, ask: "Answer =", x: n };
  }
  if (kind === 3) {
    const a = 2 + rng.int(8);
    const b = 2 + rng.int(5);
    const c = 2 + rng.int(5);
    return { equation: `${a} + ${b} × ${c} = ?`, ask: "Answer =", x: a + b * c };
  }
  if (kind === 4) {
    const n = 10 * (1 + rng.int(5));
    return { equation: `What is ${n} divided by a half?`, ask: "Answer =", x: n * 2 };
  }
  if (kind === 5) {
    const me = 3 + rng.int(12);
    const add = 2 + rng.int(8);
    return { equation: `I am a number. Double me, add ${add}, and you get ${me * 2 + add}. What number am I?`, ask: "Answer =", x: me };
  }
  return { equation: "How many months of the year have 28 days?", ask: "Answer =", x: 12 };
}

/**
 * A puzzle of `count` questions at a level (1 to 3): an equation, a pattern, a word sum and a trick, then more of the
 * same mix, in a shuffled order.
 */
export function makeAlgebra(seed: number, level = 1, count = 5): { puzzle: AlgebraPuzzle; answer: AlgebraAnswer } {
  const rng = seeded(seed);
  const makers = [() => equation(rng, level), () => pattern(rng, level), () => wordSum(rng, level), () => trick(rng)];
  const order = rng.shuffle(Array.from({ length: count }, (_, k) => k % makers.length));
  const items: Item[] = [];
  for (const m of order) {
    let item = makers[m]();
    // No two the same (the months trick has no numbers to change)
    for (let again = 0; again < 5 && items.some((i) => i.equation === item.equation); again++) item = makers[m]();
    items.push(item);
  }
  return { puzzle: { items: items.map(({ equation, ask }) => ({ equation, ask })) }, answer: items.map((i) => i.x) };
}

/** Every answer right. */
export function checkAlgebra(solution: AlgebraAnswer, answer: AlgebraAnswer) {
  return Array.isArray(answer) && answer.length === solution.length && answer.every((a, i) => Number(a) === solution[i]);
}
