// No repeats in the boxes (owner, 18 Dec 2026: "if a player missed a question and come back, they do not get the same
// question again", and not the same as other players): a player who misses try after try never gets an item back while
// there are fresh ones, and two players side by side get different ones where the kind has enough.
//   node scripts/tests/fresh-puzzle-check.mts
import { makeFreshPuzzle, puzzleItems, type PuzzleKind } from "../../src/game/puzzles/index.ts";

const KINDS: PuzzleKind[] = ["countries", "vowels", "grammar", "flags", "brands", "chain", "ladder"];
let fails = 0;

for (const kind of KINDS) {
  // One player, 6 misses in a row, each try a new seed (as roomSeed does); 6 stays inside the smallest list (39
  // grammar sentences, 5 a puzzle at level 2): past that a repeat is unavoidable
  const seen = new Set<string>();
  let repeats = 0;
  for (let t = 0; t < 6; t++) {
    const made = makeFreshPuzzle(kind, 2, 1000 + t * 31, seen);
    for (const i of puzzleItems(kind, made.puzzle)) {
      if (seen.has(i)) repeats++;
      seen.add(i);
    }
  }
  // Two players at the same hunt: B's first puzzle, given what A has now
  const a = makeFreshPuzzle(kind, 2, 77, new Set());
  const held = new Set(puzzleItems(kind, a.puzzle));
  const b = makeFreshPuzzle(kind, 2, 77, new Set(), held);
  const shared = puzzleItems(kind, b.puzzle).filter((i) => held.has(i)).length;
  const ok = repeats === 0 && shared === 0;
  if (!ok) fails++;
  console.log(`${ok ? "PASS" : "FAIL"} ${kind}: 6 misses → ${repeats} repeated; two players → ${shared} shared`);
}
console.log(fails ? `${fails} FAILED` : "all passed");
process.exit(fails ? 1 : 0);
