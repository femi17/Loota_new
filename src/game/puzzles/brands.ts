/**
 * Guess the logo (owner, 4 Nov 2026: "guess the Logo or guess the brand"; "The guess the logo should be an image not
 * a word description"): logos of brands known the world over, one at a time. The player types the brand (owner, 21 Dec
 * 2026: "there should be no option… users should enter the answer themselves"): its name or another one people use
 * ("VW", "Chevy"), and one slip of the keyboard is forgiven. The logos come from Simple Icons (scripts/make-logos.mjs:
 * their names taken out, their file names don't say whose); they stay their companies' marks. The answers stay on the
 * game's server.
 */
import { seeded } from "./rng.ts";
import { LOGO_FILES } from "./logo-files.ts";
import { nearNamed, plainName } from "./countries.ts";

/** `options`: only on a puzzle dealt before 21 Dec 2026 (a choice of four). `hint`: an Owl Feather's first letter. */
export type BrandsPuzzle = { items: { image: string; options?: string[]; hint?: string }[] };
/** Each logo's brand (its slug; a puzzle dealt before 21 Dec 2026: the right option's number). */
export type BrandsAnswer = (string | number)[];

const SLUGS = Object.keys(LOGO_FILES);

/** Other names people type for a brand (its own name, any case or spacing, always counts). */
const ALSO: Record<string, string[]> = {
  mcdonalds: ["McDonalds", "McDonald"],
  volkswagen: ["VW"],
  facebook: ["FB", "Meta"],
  instagram: ["Insta", "IG"],
  playstation: ["PS", "Sony PlayStation", "Sony"],
  chevrolet: ["Chevy"],
  lamborghini: ["Lambo"],
  snapchat: ["Snap"],
  android: ["Google Android"],
  tesla: ["Tesla Motors"],
  starbucks: ["Starbucks Coffee"],
  x: ["X", "Twitter"],
  redbull: ["Red Bull"],
  whatsapp: ["Whats App"],
  youtube: ["You Tube"],
  tiktok: ["Tik Tok"],
};

/** Each plain name → its brand's slug. */
const BY_NAME = new Map<string, string>();
for (const slug of SLUGS) for (const n of [LOGO_FILES[slug].name, ...(ALSO[slug] ?? [])]) BY_NAME.set(plainName(n), slug);

/** A brand's own name, by its slug. */
export const brandName = (slug: string) => LOGO_FILES[slug]?.name.replace(/\s*\(.*\)$/, "") ?? slug;

/** Whether a typed name can mean this brand: its name (or another it goes by), or one slip from one. */
export function namesBrand(typed: string, slug: string) {
  return nearNamed(typed, BY_NAME).has(slug);
}

/** A puzzle of `count` logos. `penalty` (by item key, as puzzleItems gives it): lower first, so a player gets logos they haven't had. */
export function makeBrands(seed: number, count = 3, penalty?: (key: string) => number): { puzzle: BrandsPuzzle; answer: BrandsAnswer } {
  const rng = seeded(seed);
  const shuffled = rng.shuffle(SLUGS);
  const key = (s: string) => `brands:/logos/${LOGO_FILES[s].file}`;
  const picked = (penalty ? [...shuffled].sort((a, b) => penalty(key(a)) - penalty(key(b))) : shuffled).slice(0, count);
  return { puzzle: { items: picked.map((slug) => ({ image: `/logos/${LOGO_FILES[slug].file}` })) }, answer: picked };
}

/** One logo named right: the brand typed (or, on an older puzzle, the right option tapped). */
export function brandRight(solution: unknown, typed: unknown) {
  if (typeof solution === "number") return String(typed).trim() !== "" && Number(typed) === solution;
  return typeof solution === "string" && typeof typed === "string" && namesBrand(typed, solution);
}

/** Every logo named right. */
export function checkBrands(solution: BrandsAnswer, answer: unknown[]) {
  return Array.isArray(answer) && answer.length === solution.length && answer.every((a, i) => brandRight(solution[i], a));
}
