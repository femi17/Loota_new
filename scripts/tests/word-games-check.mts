// Word Chain and Word Ladder's rules (owner, 2 Dec 2026), as the server checks them: a good answer wins; a word that
// breaks a rule, a word twice, a made-up word, or too few words, doesn't.
//   node --import ./scripts/tests/ts-ext.mjs scripts/tests/word-games-check.mts
import { checkPuzzle, makePuzzle, puzzleItems } from "../../src/game/puzzles/index.ts";
import { chainFault, ladderFault } from "../../src/game/puzzles/words.ts";
import { isWord } from "../../src/game/puzzles/wordgames.ts";

let fails = 0;
const check = (label: string, ok: boolean) => {
  if (!ok) fails++;
  console.log(`${ok ? "PASS" : "FAIL"}  ${label}`);
};

const chain = { start: "mango", count: 4 };
check("chain: a good chain wins", checkPuzzle("chain", chain, ["orange", "egg", "goat", "table"]));
check("chain: capitals and spaces are fine", checkPuzzle("chain", chain, [" Orange", "EGG", "goat ", "Table"]));
check("chain: too few words", !checkPuzzle("chain", chain, ["orange", "egg", "goat"]));
check("chain: wrong first letter", !checkPuzzle("chain", chain, ["orange", "egg", "boat", "table"]));
check("chain: a word twice", !checkPuzzle("chain", chain, ["orange", "egg", "goat", "tent", "tent"]));
check("chain: the start word again", !checkPuzzle("chain", { start: "tent", count: 2 }, ["tent", "tent"]));
check("chain: a made-up word", !checkPuzzle("chain", chain, ["orange", "egg", "gxqz", "zebra"]));
check("chain: two letters is too short", chainFault("mango", "ox", ["mango"], isWord) !== null);
check("chain: not an answer", !checkPuzzle("chain", chain, "orange egg goat table") && !checkPuzzle("chain", chain, null));
check("chain: African words count (jollof, fufu, okada)", isWord("jollof") && isWord("fufu") && isWord("okada"));

const ladder = { start: "card", count: 4 };
check("ladder: a good ladder wins", checkPuzzle("ladder", ladder, ["care", "core", "more", "mare"]));
check("ladder: two letters changed", !checkPuzzle("ladder", ladder, ["care", "core", "mire", "mare"]));
check("ladder: back to an earlier word", !checkPuzzle("ladder", ladder, ["care", "core", "care", "dare"]));
check("ladder: back to the start word", !checkPuzzle("ladder", ladder, ["care", "card", "cord", "word"]));
check("ladder: not a word", ladderFault("card", "cxrd", ["card"], isWord) === "Not a word we know");
check("ladder: five letters", ladderFault("card", "cards", ["card"], isWord) !== null);
check("ladder: too few", !checkPuzzle("ladder", ladder, ["care", "core", "more"]));

// The puzzles the game makes: the kept answer wins, a different seed gives another start, and the start is what's
// remembered so a player doesn't get it again
for (const kind of ["chain", "ladder"] as const) {
  const starts = new Set<string>();
  for (let seed = 1; seed <= 200; seed++) {
    const { puzzle, answer } = makePuzzle(kind, 1 + (seed % 3), seed * 104729);
    if (!checkPuzzle(kind, puzzle, answer)) check(`${kind} seed ${seed}: the kept answer wins`, false);
    starts.add((puzzle as { start: string }).start);
  }
  check(`${kind}: 200 puzzles, all solvable, ${starts.size} different start words`, starts.size > 100);
  const { puzzle } = makePuzzle(kind, 1, 7);
  check(`${kind}: the start word is remembered (${puzzleItems(kind, puzzle)})`, puzzleItems(kind, puzzle)[0] === `${kind}:${(puzzle as { start: string }).start}`);
}
const t0 = performance.now();
for (let seed = 1; seed <= 50; seed++) makePuzzle("ladder", 3, seed * 31337);
check(`ladder: quick to make (${Math.round((performance.now() - t0) / 50)} ms each)`, (performance.now() - t0) / 50 < 50);
console.log(fails ? `${fails} FAILED` : "all passed");
