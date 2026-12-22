/** Acronyms: every entry is fair, and the checking forgives what it should and nothing more. Run: node scripts/tests/acronyms-check.mts */
import { ACRONYMS, acronymHint, acronymRight, makeAcronyms, plainMeaning } from "../../src/game/puzzles/acronyms.ts";
import { checkOne, makePuzzle, puzzleItems } from "../../src/game/puzzles/index.ts";

let bad = 0;
const ok = (c: boolean, msg: string) => { if (!c) { bad++; console.log("✗", msg); } };

// Unique letters; each meaning right for itself and its alternatives
const seen = new Set<string>();
for (const e of ACRONYMS) {
  ok(!seen.has(e.a.toUpperCase()), `duplicate ${e.a}`);
  seen.add(e.a.toUpperCase());
  ok(acronymRight(e.a, e.m), `${e.a} own meaning`);
  ok(acronymRight(e.a, e.m.toLowerCase()), `${e.a} lower case`);
  for (const m of e.also ?? []) ok(acronymRight(e.a, m), `${e.a} also ${m}`);
  ok(!acronymRight(e.a, e.a), `${e.a} the letters themselves`);
  ok(!!acronymHint(e.a), `${e.a} hint`);
}
// Forgiving
ok(acronymRight("CBN", "central bank nigeria"), "small words dropped");
ok(acronymRight("CBN", "Centrall Bank of Nigeria"), "one slip");
ok(acronymRight("NAFDAC", "National Agency for Food and Drugs Administration and Control"), "plural slip in a long one");
ok(acronymRight("HQ", "Head quarters"), "split word");
ok(acronymRight("WHO", "World Health Organisation"), "British spelling");
ok(acronymRight("IDK", "I dont know"), "apostrophe");
ok(acronymRight("ATM", "automatic teller machine"), "alternative");
// Not too forgiving
ok(!acronymRight("CBN", "Central Bank"), "half the meaning");
ok(!acronymRight("USB", "Universal Bus"), "a word missing");
ok(!acronymRight("CEO", "Chief Executive"), "a word missing 2");
ok(!acronymRight("PIN", "Personal Number"), "short wrong");
ok(!acronymRight("DJ", "Disc"), "short wrong 2");
ok(!acronymRight("CBN", ""), "empty");
ok(!acronymRight("XYZ", "anything"), "unknown letters");

// Country: Nigeria's own only for Nigeria
const ngOwn = new Set(ACRONYMS.filter((e) => e.ng).map((e) => e.a));
for (let s = 1; s < 400; s++) for (const l of [1, 2, 3]) {
  const w = makeAcronyms(s, 5, l, false);
  ok(w.answer.every((a) => !ngOwn.has(a)), `world puzzle has a Nigerian one (seed ${s})`);
  ok(new Set(w.answer).size === w.answer.length, `repeat in a puzzle (seed ${s})`);
}
let anyNg = false;
for (let s = 1; s < 50; s++) anyNg ||= makeAcronyms(s, 5, 2, true).answer.some((a) => ngOwn.has(a));
ok(anyNg, "Nigeria never gets its own");
// Through makePuzzle: the phone gets letters only, and checkOne checks
const made = makePuzzle("acronyms", 2, 7, undefined, { nigeria: true });
ok(!JSON.stringify(made.puzzle).includes(" "), "puzzle carries no meanings");
ok(puzzleItems("acronyms", made.puzzle).length === 3, "items for no-repeat");
const first = (made.answer as string[])[0];
ok(checkOne("acronyms", made.answer, 0, ACRONYMS.find((e) => e.a === first)!.m) === true, "checkOne right");
ok(checkOne("acronyms", made.answer, 0, "nonsense words here") === false, "checkOne wrong");
console.log(`${ACRONYMS.length} acronyms (${ngOwn.size} Nigeria's own); level pools:`, [1, 2, 3].map((l) => ACRONYMS.filter((e) => e.level === l).length).join("/"), plainMeaning("Ear, Nose & Throat"));
console.log(bad ? `${bad} FAILED` : "PASS");
process.exit(bad ? 1 : 0);
