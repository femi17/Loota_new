// Every puzzle at a key's place (and the Key Trial) has an answer the game accepts (owner, 9 Nov 2026: "verify the
// questions in the key location actually have an asnwer. I solved one and it said all the answers are wrong, same
// happened with the english too yesterday"). For each kind and level, 300 puzzles: the answer the puzzle was made
// with, sent as the hunter's board sends it, must be accepted; a question with a choice must have its right answer
// once and only once among different options; an equation must hold for its x and no other whole number.
//   node --import ./scripts/tests/ts-ext.mjs scripts/tests/puzzle-answers-check.mts
import { PICKED_KINDS, checkOne, checkPuzzle, makePuzzle, type AnyPuzzle, type PuzzleKind } from "../../src/game/puzzles/index.ts";
import { flagName } from "../../src/game/puzzles/flags.ts";
import { brandName } from "../../src/game/puzzles/brands.ts";

let fails = 0;
const problems = new Map<string, string[]>();
const note = (what: string, example: string) => {
  fails++;
  const list = problems.get(what) ?? [];
  if (list.length < 3) list.push(example);
  problems.set(what, list);
};

/** The answer as the hunter's board sends it (the boards hand over what they hold: typed numbers as text). */
function asSent(kind: PuzzleKind, answer: unknown): unknown {
  if (kind === "algebra") return (answer as number[]).map(String);
  // Flags and logos are typed (owner, 21 Dec 2026): the name a player would type
  if (kind === "flags") return (answer as string[]).map(flagName);
  if (kind === "brands") return (answer as string[]).map(brandName);
  return answer;
}

/** Does `x` make the equation as shown true? ("3x + 4 = 19", "5x − 7 = 18", "4(x + 3) = 28", "8x + 20 = 2x + 50", "(x + 5) ÷ 3 = 4") */
function holds(equation: string, x: number) {
  const js = (side: string) =>
    side
      .replace(/−/g, "-")
      .replace(/÷/g, "/")
      .replace(/(\d)x/g, "$1*x")
      .replace(/(\d)\(/g, "$1*(")
      .replace(/x/g, `(${x})`);
  const [l, r] = equation.split("=");
  return Math.abs(Function(`return ${js(l)}`)() - Function(`return ${js(r)}`)()) < 1e-9;
}

/**
 * Maths (owner, 21 Dec 2026: equations, "what come after in a fibonnaci series", word sums, small tricks): each
 * question's answer worked out again from its own words, apart from the game's maker.
 */
function solves(it: { equation: string; ask?: string }, answer: number): boolean {
  const q = it.equation;
  if (!it.ask || it.ask === "x =") return holds(q, answer);
  if (it.ask === "Next =") {
    const t = q.split(",").map((v) => Number(v.trim())).filter((v) => Number.isFinite(v));
    const rules: ((k: number) => number)[] = [
      (k) => t[k - 1] + t[k - 2], // Fibonacci
      (k) => t[k - 1] + (t[1] - t[0]), // the same added
      (k) => (t[0] ? t[k - 1] * (t[1] / t[0]) : NaN), // times the same
      (k) => (Math.sqrt(t[k - 1]) + 1) ** 2, // squares
      (k) => t[k - 1] + (t[k - 1] - t[k - 2]) + 1, // one more each time
    ];
    return rules.some((rule) => t.slice(2).every((v, j) => rule(j + 2) === v) && rule(t.length) === answer);
  }
  const n = (re: RegExp) => {
    const m = q.match(re);
    return m ? m.slice(1).map(Number) : null;
  };
  const tries: [RegExp, (v: number[]) => number][] = [
    [/has (\d+) passengers\. (\d+) get off and (\d+) get on/, ([a, b, c]) => a - b + c],
    [/buy (\d+) pens at (\d+) coins each and pay with (\d+) coins/, ([k, e, p]) => p - k * e],
    [/(\d+) years older than Ada\. Ada is (\d+)\. How old will Sam be in (\d+) years/, ([o, a, l]) => a + o + l],
    [/There are (\d+) boxes of (\d+) eggs\. (\d+) eggs break/, ([b, e, k]) => b * e - k],
    [/How many legs do (\d+) spiders and (\d+) dogs/, ([sp, d]) => sp * 8 + d * 4],
    [/minutes are in (\d+) and a half hours/, ([h]) => h * 60 + 30],
    [/All but (\d+) run away/, ([l]) => l],
    [/You take away (\d+)\. How many mangoes do YOU have/, ([k]) => k],
    [/^(\d+) cats catch \1 mice in \1 minutes\. How many minutes do (\d+) cats take to catch \2 mice/, ([c]) => c],
    [/^(\d+) \+ (\d+) × (\d+) = \?$/, ([a, b, c]) => a + b * c],
    [/What is (\d+) divided by a half/, ([v]) => v * 2],
    [/Double me, add (\d+), and you get (\d+)/, ([a, g]) => (g - a) / 2],
    [/How many months of the year have 28 days/, () => 12],
  ];
  for (const [re, f] of tries) {
    const v = n(re);
    if (v) return f(v) === answer && Number.isInteger(answer) && answer >= 0;
  }
  return false;
}

for (const kind of PICKED_KINDS) {
  let made = 0;
  for (const level of [1, 2, 3]) {
    for (let seed = 1; seed <= 300; seed++) {
      let m: { puzzle: AnyPuzzle; answer: unknown };
      try {
        m = makePuzzle(kind, level, seed * 7919 + level);
      } catch (e) {
        note(`${kind}: couldn't be made`, `level ${level}, seed ${seed}: ${(e as Error).message}`);
        continue;
      }
      made++;
      const id = `level ${level}, seed ${seed}`;
      if (!checkPuzzle(kind, m.puzzle, asSent(kind, m.answer), m.answer)) note(`${kind}: its own answer is refused`, `${id}: ${JSON.stringify(m.answer).slice(0, 100)}`);
      if (kind === "flags" || kind === "brands") {
        const sent = asSent(kind, m.answer) as string[];
        sent.forEach((name, i) => {
          // Typed answers: lower case and a slip are fine; another item's name is not
          if (!checkOne(kind, m.answer, i, name.toLowerCase())) note(`${kind}: its name in lower case is refused`, `${id}: ${name}`);
          const other = sent[(i + 1) % sent.length];
          if (sent.length > 1 && checkOne(kind, m.answer, i, other)) note(`${kind}: another one's name is taken`, `${id}: ${other} for ${name}`);
          if ((m.puzzle as { items: { options?: unknown }[] }).items[i].options) note(`${kind}: still has options`, id);
        });
      }
      const items = (m.puzzle as { items?: { options?: string[]; equation?: string; sentence?: string; clue?: string }[] }).items;
      if (items && Array.isArray(m.answer)) {
        items.forEach((it, i) => {
          const right = (m.answer as number[])[i];
          if (it.options) {
            if (new Set(it.options.map((o) => o.trim().toLowerCase())).size !== it.options.length) note(`${kind}: the same option twice`, `${id}: ${JSON.stringify(it.options)}`);
            if (!(right >= 0 && right < it.options.length)) note(`${kind}: the right answer isn't among the options`, `${id}: ${JSON.stringify(it)} → ${right}`);
          }
          if (it.equation) {
            if (!solves(it as { equation: string; ask?: string }, right)) note(`maths: the answer doesn't fit its question`, `${id}: ${it.equation}, answer ${right}`);
            const others = [];
            const eq = !(it as { ask?: string }).ask || (it as { ask?: string }).ask === "x =";
            for (let x = -50; x <= 200 && eq; x++) if (x !== right && holds(it.equation, x)) others.push(x);
            if (others.length) note(`algebra: another x also works`, `${id}: ${it.equation}, x = ${right}, also ${others.slice(0, 3)}`);
          }
        });
      }
    }
  }
  console.log(`${kind}: ${made} made`);
}
for (const [what, examples] of problems) console.log(`FAIL  ${what}\n        ${examples.join("\n        ")}`);
console.log(fails ? `${fails} problems` : "all accepted");
process.exit(fails ? 1 : 0);
