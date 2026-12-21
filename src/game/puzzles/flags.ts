/**
 * Guess the flag (owner, 4 Nov 2026: "guess the flag"): well-known flags from all over the world, one at a time. The
 * player types the country (owner, 21 Dec 2026: "for guess the flag, and guess the brand, there should be no option…
 * users should enter the answer themselves"): any of its usual names, and one slip of the keyboard is forgiven
 * (countries.ts). Their pictures' file names don't say the country (scripts/make-flags.mjs), and the answers stay on
 * the game's server.
 */
import { seeded } from "./rng.ts";
import { COUNTRIES, namesCountry } from "./countries.ts";
import { FLAG_FILES } from "./flag-files.ts";

/** `options`: only on a puzzle dealt before 21 Dec 2026 (a choice of four). `hint`: an Owl Feather's first letter. */
export type FlagsPuzzle = { items: { image: string; options?: string[]; hint?: string }[] };
/** Each flag's country code (a puzzle dealt before 21 Dec 2026: the right option's number). */
export type FlagsAnswer = (string | number)[];

/** Flags many people know, from every continent. */
const KNOWN = [
  "ng", "gh", "ke", "za", "eg", "ma", "et", "sn", "cm", "ci", "tz", "ug", "dz", "tn", "jm", "br", "ar", "mx", "ca", "us",
  "co", "cl", "pe", "cu", "gb", "fr", "de", "it", "es", "pt", "nl", "be", "ch", "se", "no", "dk", "fi", "ie", "gr", "pl",
  "ua", "ru", "tr", "cn", "jp", "kr", "in", "pk", "bd", "id", "ph", "vn", "th", "my", "sg", "sa", "ae", "il", "ir", "au",
  "nz", "ve", "uy", "at", "hu", "cz", "ro", "is", "lb", "np",
];

/** A country's own name, by its code. */
export const flagName = (code: string) => COUNTRIES.find((c) => c.code === code)?.name ?? code;

/** A puzzle of `count` flags. `penalty` (by item key, as puzzleItems gives it): lower first, so a player gets flags they haven't had. */
export function makeFlags(seed: number, count = 3, penalty?: (key: string) => number): { puzzle: FlagsPuzzle; answer: FlagsAnswer } {
  const rng = seeded(seed);
  const shuffled = rng.shuffle(KNOWN);
  const key = (c: string) => `flags:/flags/${FLAG_FILES[c]}`;
  const picked = (penalty ? [...shuffled].sort((a, b) => penalty(key(a)) - penalty(key(b))) : shuffled).slice(0, count);
  return { puzzle: { items: picked.map((code) => ({ image: `/flags/${FLAG_FILES[code]}` })) }, answer: picked };
}

/** One flag named right: the country typed (or, on an older puzzle, the right option tapped). */
export function flagRight(solution: unknown, typed: unknown) {
  if (typeof solution === "number") return String(typed).trim() !== "" && Number(typed) === solution;
  return typeof solution === "string" && typeof typed === "string" && namesCountry(typed, solution);
}

/** Every flag named right. */
export function checkFlags(solution: FlagsAnswer, answer: unknown[]) {
  return Array.isArray(answer) && answer.length === solution.length && answer.every((a, i) => flagRight(solution[i], a));
}
