/**
 * The "see it, type the answer" puzzles (owner, 26 Dec 2026: "add every one of them so we have a strong question
 * database"): Anagrams, Capital Cities, Opposites, Decode the Message, Number Sequence, Missing Number, Read the Clock,
 * Memory Test, Science Lab, Rebus, Riddles, Who Am I?, Complete the Proverb, Animal Kingdom, Guess the Movie, Emoji
 * Decoder, Famous Landmarks, What Comes Next and Hidden Words. Each is a few questions asked one at a time (like the Brain
 * Teasers), the answer typed and checked on the game's server: a few ways of saying it count, a small slip in a long word
 * is forgiven. Some are made fresh each time (the generated ones here), the rest drawn from hand-written banks
 * (typed-banks.ts), never one a player has had before.
 */
import { seeded, type Rng } from "./rng.ts";
import { CHAIN_STARTS } from "./words-data.ts";
import { isWord } from "./wordgames.ts";
import { nearly, tidyTeaser } from "./teasers.ts";
import { BANKS, type BankEntry } from "./typed-banks.ts";
import { makeCrossword, makeLogic, makeSentence, makeTraits, traitRight } from "./typed-more.ts";
import { traitSame, type TypedItem, type TypedKind } from "./names.ts";

export type TypedPuzzle = { items: TypedItem[] };
/** For each question, the answers that count ("#anagram" and "!exact" are markers: see typedRight). */
export type TypedAnswer = string[][];

type Q = { item: TypedItem; answers: string[] };

/** A short, stable key for a question, so a player never has it twice (puzzleItems). */
export function typedKey(kind: string, item: TypedItem): string {
  const { hint: _hint, ...rest } = item as TypedItem & { hint?: string };
  let n = 2166136261;
  for (const ch of JSON.stringify(rest)) n = Math.imul(n ^ (ch.codePointAt(0) ?? 0), 16777619) >>> 0;
  return `${kind}:${n.toString(36)}`;
}

const pick = <T,>(rng: Rng, list: readonly T[]) => list[rng.int(list.length)];
const between = (rng: Rng, lo: number, hi: number) => lo + rng.int(hi - lo + 1);

// ——— Anagrams ———
let anagramWords: [string[], string[]] | null = null;
function anagramPool(level: number) {
  anagramWords ??= (() => {
    const plain = CHAIN_STARTS.filter((w) => /^[a-z]+$/.test(w) && !/(s|ed|ing|ly)$/.test(w));
    return [plain.filter((w) => w.length >= 5 && w.length <= 6), plain.filter((w) => w.length >= 7 && w.length <= 8)];
  })();
  return anagramWords[level >= 3 ? 1 : 0];
}
function anagram(rng: Rng, level: number): Q {
  const word = pick(rng, anagramPool(level));
  let mixed = word;
  for (let k = 0; k < 30 && (mixed === word || isWord(mixed)); k++) mixed = rng.shuffle([...word]).join("");
  return {
    item: { clue: "Unscramble the letters to make a word.", big: mixed.toUpperCase().split("").join(" "), mono: true },
    answers: ["#anagram", [...word].sort().join(""), word],
  };
}

// ——— Decode the Message ———
const MESSAGES = [
  "FIND THE KEY", "GOLD IS NEAR", "LOOK UP", "DIG HERE", "THE MAP LIES", "TRUST NO ONE", "GO NORTH", "RUN FAST", "OPEN THE BOX",
  "THE CHEST IS RED", "MEET AT NOON", "HIDE THE COINS", "FOLLOW THE RIVER", "KEEP SMILING", "TIME IS SHORT", "WATCH YOUR BACK",
  "THE DOOR IS OPEN", "CROSS THE BRIDGE", "COUNT TO TEN", "NEVER GIVE UP", "THE KING IS COMING", "BRING A TORCH", "SILENCE IS GOLDEN",
  "TURN LEFT", "WAIT FOR ME", "THE OWL KNOWS", "BEWARE THE DOG", "TAKE THE TRAIN", "CLIMB THE TOWER", "FORTUNE FAVOURS THE BOLD",
  "LUCK IS NEAR", "SAVE YOUR ENERGY", "THE SUN RISES", "KNOWLEDGE IS POWER", "BE QUICK", "SHARE THE PRIZE", "HOLD THE LINE",
  "UNDER THE TREE", "BEHIND THE WALL", "ASK THE GUARD", "PLAY FAIR", "WIN THE RACE", "THE CLOCK IS WRONG", "READ THE SIGNS",
  "MIND THE GAP", "STAY CALM", "THE TREASURE MOVED", "HAPPY HUNTING", "GOOD MORNING", "WELL DONE",
];
const shiftText = (s: string, by: number) => s.replace(/[A-Z]/g, (c) => String.fromCharCode(((c.charCodeAt(0) - 65 + by + 26 * 4) % 26) + 65));
const atbash = (s: string) => s.replace(/[A-Z]/g, (c) => String.fromCharCode(90 - (c.charCodeAt(0) - 65)));
function decode(rng: Rng, level: number): Q {
  const msg = pick(rng, MESSAGES);
  const ways =
    level >= 3
      ? [
          () => ({ big: shiftText(msg, 2), clue: `Each letter was moved two along the alphabet (CAT was written ${shiftText("CAT", 2)}). What does it say?` }),
          () => ({ big: shiftText(msg, -1), clue: `Each letter was moved one back (CAT was written ${shiftText("CAT", -1)}). What does it say?` }),
          () => ({ big: atbash(msg), clue: "A↔Z, B↔Y, C↔X… the alphabet turned back to front (CAT was written XZG). What does it say?" }),
          () => ({ big: msg.split(" ").map((w) => [...w].reverse().join("")).join(" "), clue: "Each word was written backwards. What does it say?" }),
        ]
      : [
          () => ({ big: shiftText(msg, 1), clue: `Each letter was moved one along the alphabet (CAT was written ${shiftText("CAT", 1)}). What does it say?` }),
          () => ({ big: [...msg].reverse().join(""), clue: "The whole message was written backwards. What does it say?" }),
          () => ({ big: msg.split(" ").map((w) => [...w].map((c) => c.charCodeAt(0) - 64).join("-")).join("  /  "), clue: "A=1, B=2, C=3… each word between the / marks. What does it say?" }),
        ];
  const made = pick(rng, ways)();
  return { item: { clue: made.clue, big: made.big, mono: true }, answers: [msg.toLowerCase()] };
}

// ——— Number Sequence ———
function sequence(rng: Rng, level: number): Q {
  const kinds: (() => number[])[] =
    level >= 3
      ? [
          () => { let a = between(rng, 1, 6), b = between(rng, 2, 8); const s = [a, b]; while (s.length < 7) { [a, b] = [b, a + b]; s.push(b); } return s; },
          () => { const k = between(rng, 2, 6); return Array.from({ length: 6 }, (_, i) => (i + k) ** 2 + 1); },
          () => { const k = between(rng, 1, 4); return Array.from({ length: 6 }, (_, i) => ((i + k) * (i + k + 1)) / 2); },
          () => { let x = between(rng, 1, 5); const s = [x]; while (s.length < 6) s.push((x = x * 2 + 1)); return s; },
          () => { const a = between(rng, 1, 9), d1 = between(rng, 2, 5), b = between(rng, 20, 40), d2 = between(rng, 2, 4); return Array.from({ length: 7 }, (_, i) => (i % 2 ? b - d2 * ((i - 1) / 2) : a + d1 * (i / 2))); },
          () => { const p = [2, 3, 5, 7, 11, 13, 17, 19, 23, 29, 31, 37, 41, 43]; const k = between(rng, 0, 6); return p.slice(k, k + 6); },
          () => { const k = between(rng, 1, 3); return Array.from({ length: 5 }, (_, i) => (i + k) ** 3); },
          () => { let x = between(rng, 2, 9); const s = [x]; let add = between(rng, 1, 3); while (s.length < 6) { x += add; add *= 2; s.push(x); } return s; },
        ]
      : [
          () => { const a = between(rng, 2, 20), d = between(rng, 3, 12); return Array.from({ length: 6 }, (_, i) => a + d * i); },
          () => { const a = between(rng, 60, 120), d = between(rng, 3, 9); return Array.from({ length: 6 }, (_, i) => a - d * i); },
          () => { const a = between(rng, 1, 5), r = pick(rng, [2, 3]); return Array.from({ length: r === 2 ? 6 : 5 }, (_, i) => a * r ** i); },
          () => { const k = between(rng, 1, 5); return Array.from({ length: 6 }, (_, i) => (i + k) ** 2); },
          () => { let x = between(rng, 1, 10); const s = [x]; let add = between(rng, 1, 3); while (s.length < 6) { x += add++; s.push(x); } return s; },
          () => { const a = between(rng, 10, 30), up = between(rng, 5, 9), down = between(rng, 2, 4); const s = [a]; while (s.length < 7) s.push(s[s.length - 1] + (s.length % 2 ? up : -down)); return s; },
        ];
  const s = pick(rng, kinds)();
  const shown = s.slice(0, -1);
  return { item: { clue: "What number comes next?", big: `${shown.join(", ")}, ?`, mono: true, keys: "digits" }, answers: [String(s[s.length - 1])] };
}

// ——— Missing Number ———
function missing(rng: Rng, level: number): Q {
  if (rng.int(2) === 0) {
    // A pyramid: each block is the two under it added
    const base = Array.from({ length: level >= 3 ? 4 : 3 }, () => between(rng, 1, level >= 3 ? 12 : 9));
    const rows: number[][] = [base];
    while (rows[0].length > 1) rows.unshift(rows[0].slice(1).map((v, i) => v + rows[0][i]));
    // Hide one: above the base at the easier keys, in the base (worked back from above) at the hardest
    const r = level >= 3 ? rows.length - 1 : rng.int(rows.length - 1);
    const c = rng.int(rows[r].length);
    const answer = rows[r][c];
    const shown: (number | null)[][] = rows.map((row, ri) => row.map((v, ci) => (ri === r && ci === c ? null : v)));
    return { item: { clue: "Each block is the two blocks under it added together. What is the missing number?", rows: shown, shape: "pyramid", keys: "digits" }, answers: [String(answer)] };
  }
  // A grid: in each row, the third number is made from the first two
  const op = level >= 3 ? pick(rng, ["×", "×+", "-"] as const) : pick(rng, ["+", "-"] as const);
  const rule = { "+": "the first two added", "-": "the first take away the second", "×": "the first two multiplied", "×+": "the first two multiplied, then 1 added" }[op];
  const make = () => {
    const a = between(rng, op === "-" ? 10 : 2, op.startsWith("×") ? 12 : 40), b = between(rng, 2, op.startsWith("×") ? 9 : op === "-" ? a - 1 : 30);
    return [a, b, op === "+" ? a + b : op === "-" ? a - b : op === "×" ? a * b : a * b + 1];
  };
  const rows = [make(), make(), make()];
  const c = level >= 3 ? rng.int(3) : 2;
  const answer = rows[2][c];
  return {
    item: { clue: `In each row, the third number is ${rule}. What is the missing number?`, rows: rows.map((row, ri) => row.map((v, ci) => (ri === 2 && ci === c ? null : v))), shape: "grid", keys: "digits" },
    answers: [String(answer)],
  };
}

// ——— Read the Clock ———
const HOUR_WORDS = ["twelve", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve"];
function timeAnswers(h: number, m: number): string[] {
  const mm = String(m).padStart(2, "0");
  const out = [`${h}:${mm}`, `${h + 12 === 24 ? 0 : h + 12}:${mm}`, `${String(h).padStart(2, "0")}:${mm}`];
  if (h === 12) out.push(`00:${mm}`, `0:${mm}`);
  const next = (h % 12) + 1;
  if (m === 0) out.push(`${h}`, `${h} oclock`, `${HOUR_WORDS[h]} oclock`);
  if (m === 15) out.push(`quarter past ${h}`);
  if (m === 30) out.push(`half past ${h}`, `half ${h}`);
  if (m === 45) out.push(`quarter to ${next}`);
  return out;
}
function clock(rng: Rng, level: number): Q {
  const h = between(rng, 1, 12), m = level >= 3 ? rng.int(12) * 5 : rng.int(12) * 5;
  if (level >= 3) {
    const later = pick(rng, [15, 20, 25, 35, 40, 45, 50, 55, 70, 85, 95]);
    const total = (h % 12) * 60 + m + later;
    const h2 = Math.floor(total / 60) % 12 || 12, m2 = total % 60;
    return { item: { clue: `What time will it be ${later} minutes after the time on this clock? Type it as numbers: 435 for 4:35.`, clock: [h, m], keys: "digits" }, answers: timeAnswers(h2, m2) };
  }
  return { item: { clue: "What time does the clock show? Type it as numbers: 435 for 4:35.", clock: [h, m], keys: "digits" }, answers: timeAnswers(h, m) };
}

// ——— Memory Test ———
const THINGS: [string, string, string][] = [
  ["🍎", "apple", "fruit"], ["🍌", "banana", "fruit"], ["🍇", "grapes", "fruit"], ["🍊", "orange", "fruit"], ["🍍", "pineapple", "fruit"], ["🥭", "mango", "fruit"], ["🍉", "watermelon", "fruit"], ["🍓", "strawberry", "fruit"],
  ["🐶", "dog", "animal"], ["🐱", "cat", "animal"], ["🐘", "elephant", "animal"], ["🦁", "lion", "animal"], ["🐒", "monkey", "animal"], ["🐢", "tortoise", "animal"], ["🐐", "goat", "animal"], ["🦒", "giraffe", "animal"], ["🐔", "chicken", "animal"],
  ["🚗", "car", "thing"], ["⚽", "ball", "thing"], ["🔑", "key", "thing"], ["📱", "phone", "thing"], ["👟", "shoe", "thing"], ["⌚", "watch", "thing"], ["🎒", "bag", "thing"], ["📚", "books", "thing"], ["☂️", "umbrella", "thing"], ["🔦", "torch", "thing"], ["🪑", "chair", "thing"], ["🥁", "drum", "thing"],
];
const ORDINAL = ["first", "second", "third", "fourth", "fifth", "sixth", "seventh"];
function memory(rng: Rng, level: number): Q {
  const n = level >= 3 ? 7 : 5;
  const shown = rng.shuffle(THINGS).slice(0, n);
  const memo = shown.map(([e, w]) => `${e} ${w}`);
  const peek = level >= 3 ? 9 : 7;
  const ways = [
    () => { const k = rng.int(n); return { clue: `Which one was ${ORDINAL[k]}?`, answers: [shown[k][1]] }; },
    () => { const k = rng.int(n - 1); return { clue: `Which one came straight after the ${shown[k][1]}?`, answers: [shown[k + 1][1]] }; },
    () => { const kind = pick(rng, ["fruit", "animal", "thing"] as const); const name = { fruit: "fruits", animal: "animals", thing: "things that are neither fruit nor animal" }[kind]; return { clue: `How many ${name} did you see?`, answers: [String(shown.filter((s) => s[2] === kind).length)] }; },
    () => { const k = rng.int(n - 1) + 1; return { clue: `Which one came just before the ${shown[k][1]}?`, answers: [shown[k - 1][1]] }; },
  ];
  const q = pick(rng, ways)();
  return { item: { clue: q.clue, memo, peek }, answers: q.answers };
}

// ——— What Comes Next ———
const L = (i: number) => String.fromCharCode(65 + (((i % 26) + 26) % 26));
function nextUp(rng: Rng, level: number): Q {
  const ways: (() => string[])[] =
    level >= 3
      ? [
          () => { let x = rng.int(6); const s = [L(x)]; let add = 1; while (s.length < 6) { x += add++; s.push(L(x)); } return s; },
          () => { const a = rng.int(8); return Array.from({ length: 6 }, (_, i) => `${L(a + i)}${L(25 - a - i)}`); },
          () => { const a = rng.int(6), step = between(rng, 2, 3); return Array.from({ length: 6 }, (_, i) => `${L(a + i * step)}${a + i * step + 1}`); },
          () => { const a = between(rng, 0, 10); return Array.from({ length: 7 }, (_, i) => (i % 2 ? L(25 - a - (i - 1) / 2) : L(a + i / 2))); },
          () => { const a = rng.int(6), step = between(rng, 3, 4); return Array.from({ length: 6 }, (_, i) => L(a + i * step)); }, // (never past Z)
        ]
      : [
          () => { const a = rng.int(12), step = 2; return Array.from({ length: 6 }, (_, i) => L(a + i * step)); },
          () => { const a = between(rng, 15, 25); return Array.from({ length: 6 }, (_, i) => L(a - i)); },
          () => { const a = rng.int(10); return Array.from({ length: 5 }, (_, i) => `${L(a + 2 * i)}${L(a + 2 * i + 1)}`); },
          () => { const a = rng.int(12); return Array.from({ length: 6 }, (_, i) => `${L(a + i)}${i + 1}`); },
          () => { const a = rng.int(10), step = 3; return Array.from({ length: 6 }, (_, i) => L(a + i * step)); },
        ];
  const s = pick(rng, ways)();
  return { item: { clue: "What comes next?", big: `${s.slice(0, -1).join("  ")}  ?`, mono: true }, answers: ["!exact", s[s.length - 1].toLowerCase()] };
}

const MAKERS: Partial<Record<TypedKind, (rng: Rng, level: number) => Q>> = { anagrams: anagram, decode, sequence, missing, clock, memory, nextup: nextUp, sentences: makeSentence };

/** A bank entry as a question: [question, answers] with an optional big line shown above it. */
const fromBank = (e: BankEntry): Q => ({ item: { clue: e[0], ...(e[2] ? { big: e[2], mono: !!e[3] } : {}) }, answers: e[1] });

/** The puzzle: `count` questions of the kind at this level, unseen ones first (`penalty`: puzzleItems keys). */
export function makeTyped(kind: TypedKind, seed: number, count: number, level: number, penalty?: (key: string) => number): { puzzle: TypedPuzzle; answer: TypedAnswer } {
  const rng = seeded(seed);
  // The ones made whole (their questions belong together): one subject's words, one crossword, one logic grid
  if (kind === "traits" || kind === "crossword" || kind === "logic") {
    const qs = kind === "traits" ? makeTraits(rng, count, level, penalty ? (item) => penalty(typedKey(kind, item)) : undefined) : kind === "crossword" ? makeCrossword(rng, level) : makeLogic(rng, level);
    return { puzzle: { items: qs.map((q) => q.item) }, answer: qs.map((q) => q.answers) };
  }
  let qs: Q[];
  const maker = MAKERS[kind];
  if (maker) {
    // Made fresh: a few more than needed, no two alike, the ones not seen before first
    const made = new Map<string, Q>();
    for (let k = 0; k < count * 8 && made.size < count * 4; k++) {
      const q = maker(rng, level);
      made.set(typedKey(kind, q.item), q);
    }
    qs = [...made.entries()].sort((a, b) => (penalty ? penalty(a[0]) - penalty(b[0]) : 0)).map(([, q]) => q);
  } else {
    const bank = BANKS[kind];
    if (!bank) throw new Error(`No questions for ${kind}`);
    const pool = rng.shuffle(level >= 3 && bank.hard?.length ? bank.hard : bank.mid).map(fromBank);
    qs = penalty ? [...pool].sort((a, b) => penalty(typedKey(kind, a.item)) - penalty(typedKey(kind, b.item))) : pool;
  }
  const picked = qs.slice(0, count);
  return { puzzle: { items: picked.map((q) => q.item) }, answer: picked.map((q) => q.answers) };
}

/** Is this typed answer one that counts? */
export function typedRight(answers: unknown, typed: unknown): boolean {
  if (!Array.isArray(answers) || typeof typed !== "string") return false;
  if (answers[0] === "#set") return traitRight(answers.slice(1), typed);
  if (answers[0] === "#anagram") {
    // Any real word of exactly those letters (LISTEN or SILENT)
    const t = typed.toLowerCase().replace(/[^a-z]/g, "");
    return [...t].sort().join("") === answers[1] && (t === answers[2] || isWord(t));
  }
  const exact = answers.includes("!exact");
  const t = tidyTeaser(typed);
  if (!t) return false;
  return answers.some((raw) => {
    if (typeof raw !== "string" || raw === "!exact") return false;
    if (raw.startsWith("~")) {
      const want = tidyTeaser(raw.slice(1));
      return ` ${t} `.includes(` ${want} `) || t.replace(/ /g, "").includes(want.replace(/ /g, ""));
    }
    const a = tidyTeaser(raw);
    if (t === a || t.replace(/ /g, "") === a.replace(/ /g, "")) return true;
    return !exact && a.replace(/ /g, "").length >= 6 && !/\d/.test(a) && nearly(t.replace(/ /g, ""), a.replace(/ /g, ""));
  });
}

export function checkTyped(solution: TypedAnswer, answer: unknown[]): boolean {
  if (!(Array.isArray(answer) && Array.isArray(solution) && answer.length === solution.length && solution.every((s, i) => typedRight(s, answer[i])))) return false;
  // Name the Characteristics: each word different
  if (solution[0]?.[0] === "#set") {
    return answer.every((a, i) => answer.every((b, j) => i === j || !traitSame(String(a), String(b))));
  }
  return true;
}

/** The answer an Owl Feather hints at: the first one that's a plain answer. */
export function typedMain(answers: unknown): string | null {
  if (!Array.isArray(answers)) return null;
  if (answers[0] === "#anagram") return String(answers[2]);
  if (answers[0] === "#set") return String(answers[1]);
  const a = answers.find((x) => typeof x === "string" && !x.startsWith("~") && !x.startsWith("!") && !x.startsWith("#"));
  return typeof a === "string" ? a : null;
}

/** For the checks. */
export const TYPED_MAKERS = MAKERS;
