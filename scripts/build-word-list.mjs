// Builds src/game/puzzles/words-data.ts, the dictionary for Word Chain and Word Ladder (owner, 2 Dec 2026), from SCOWL
// (Kevin Atkinson's word lists, as packed in the npm package wordlist-english, MIT; SCOWL's own notice is copied into
// the file it writes). Run once, offline, with the package unpacked somewhere (it isn't a dependency of the game):
//   npm pack wordlist-english@1.2.1 && tar xzf wordlist-english-1.2.1.tgz
//   node scripts/build-word-list.mjs path/to/package
// What it keeps: every all-letter word of 3+ letters up to SCOWL size 50 (common to rare-ish, ~63,000) in British,
// American and shared spellings, and a few African words players will type (jollof, okada, cedi…). The start words are
// common ones (SCOWL size 10), and only those with room to play: a ladder start has 10+ one-letter neighbours and a
// ladder of 24 words from it was found here; a chain start ends in a letter many words start with.
import fs from "node:fs";
import path from "node:path";

const dir = process.argv[2];
if (!dir) throw new Error("Give the unpacked wordlist-english package folder");
const load = (name) => JSON.parse(fs.readFileSync(path.join(dir, `${name}.json`), "utf8"));
const SIZES = [10, 20, 35, 40, 50];
const grab = (max) => {
  const s = new Set();
  for (const v of ["english", "british", "american"]) for (const n of SIZES.filter((x) => x <= max)) for (const w of load(`${v}-words-${n}`)) if (/^[a-z]{3,}$/.test(w)) s.add(w);
  return s;
};
const all = grab(50);
const common = grab(10);
// Food, money and things across Africa that a player may well type; harmless for anyone else.
const AFRICAN = "jollof suya okada danfo keke agbada ankara garri eba amala fufu egusi ogbono akara moimoi wahala naira kobo cedi cedis pesewa kente banku kenkey ugali matatu shilling rand dashiki kaftan plantain dodo puff chapman zobo kunu tuwo nkwobi asun isiewu boli";
for (const w of AFRICAN.split(" ")) all.add(w);

// Never a start word (players may type what they like; we don't hand these out).
const NOT_LIST = new Set("dead died dies hell damn rape nazi drug drugs bomb guns sex sexy porn fuck shit piss cock dick slut whore crap suck nude butt arse poop puke vomit blood death naked hate".split(" "));
const NOT = { has: (w) => NOT_LIST.has(w) || /^(cum|kill|weapon|murder|suicid|abort|corpse|assault)/.test(w) };

const four = [...all].filter((w) => w.length === 4);
const fourSet = new Set(four);
const ABC = "abcdefghijklmnopqrstuvwxyz";
const near = (w) => {
  const out = [];
  for (let i = 0; i < 4; i++) for (const c of ABC) if (c !== w[i]) {
    const v = w.slice(0, i) + c + w.slice(i + 1);
    if (fourSet.has(v)) out.push(v);
  }
  return out;
};
/** A ladder of `n` new words from w, if there is one (depth-first, the most connected next first). */
function ladder(w, n) {
  const used = new Set([w]);
  const path = [];
  let steps = 0;
  const go = (at) => {
    if (path.length === n) return true;
    if (++steps > 20000) return false;
    for (const v of near(at).filter((x) => !used.has(x)).sort((a, b) => near(b).length - near(a).length)) {
      used.add(v);
      path.push(v);
      if (go(v)) return true;
      path.pop();
      used.delete(v);
    }
    return false;
  };
  return go(w) ? path : null;
}
const ladderStarts = [...common].filter((w) => w.length === 4 && !NOT.has(w) && near(w).length >= 10 && ladder(w, 24)).sort();

// Letters many words start with (no x, q, z, j, k, v, y, u, i, o at the end of a start word).
const GOOD_END = new Set([..."abcdefghlmnprstw"]);
const chainStarts = [...common].filter((w) => w.length >= 5 && w.length <= 7 && !NOT.has(w) && GOOD_END.has(w.at(-1))).sort();

const notice = fs.readFileSync(path.join(dir, "Copyright"), "utf8").split("\n").slice(0, 14).map((l) => ` * ${l}`.trimEnd()).join("\n");
const out = `/**
 * The dictionary for Word Chain and Word Ladder (owner, 2 Dec 2026), made by scripts/build-word-list.mjs: don't edit by
 * hand. ${all.size} words of 3+ letters (SCOWL up to size 50, British and American spellings, and a few African words),
 * ${ladderStarts.length} ladder starts and ${chainStarts.length} chain starts. Loaded by the game's server, and by the
 * phone only when one of these puzzles is on screen (its own chunk).
 *
 * From SCOWL (http://wordlist.aspell.net/), via the npm package wordlist-english (MIT):
${notice}
 */
export const WORDS = ${JSON.stringify([...all].sort().join(" "))};
export const LADDER_STARTS = ${JSON.stringify(ladderStarts)};
export const CHAIN_STARTS = ${JSON.stringify(chainStarts)};
`;
fs.writeFileSync(new URL("../src/game/puzzles/words-data.ts", import.meta.url), out);
console.log(`${all.size} words, ${four.length} four-letter, ${ladderStarts.length} ladder starts, ${chainStarts.length} chain starts, ${Math.round(out.length / 1024)} KB`);
