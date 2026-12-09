// The broadcast's auto camera (owner, 9 Nov 2026: "When i put it on auto view… it shows a users, then back to the map to
// shows all users, then it went straight back to the same user it has shown before. I think the logic is broken"):
// three hunters each have a turn, leaders first, then the whole field, then a new round (never with whoever was on
// screen just before the field); one hunter: the camera stays on them; someone doing something goes next, never the one on screen.
//   node --import ./scripts/tests/ts-ext.mjs scripts/tests/autocam-check.mts
import { newAutoCam, nextAutoView, SPOTLIGHT_EVERY, TOP_HUNTERS } from "../../src/game/autocam.ts";

let fails = 0;
const check = (label: string, ok: boolean, extra = "") => {
  if (!ok) fails++;
  console.log(`${ok ? "PASS" : "FAIL"}  ${label}${extra ? `  (${extra})` : ""}`);
};
/** Turns the camera takes from `start`, with `here` on the map. */
function turns(here: string[], start: string, n: number, wantAt: Record<number, string> = {}, random: () => number = Math.random) {
  const cam = newAutoCam();
  let cur = start;
  const out: string[] = [];
  for (let i = 0; i < n; i++) {
    cur = nextAutoView(here, cur, cam, wantAt[i] ?? null, random);
    out.push(cur);
  }
  return out;
}

const three = turns(["ada", "bayo", "chi"], "field", 9);
check("three hunters: each in turn, leaders first, then the field, then a new round", three.join(" ") === "ada bayo chi field ada bayo chi field ada", three.join(" → "));
const afterField = (list: string[]) => list.every((v, i) => !(i >= 2 && list[i - 1] === "field" && v === list[i - 2]));
check("…never straight back to the one shown just before the field", afterField(three));
check("…never the same hunter twice in a row", three.every((v, i) => i === 0 || v === "field" || v !== three[i - 1]));
const one = turns(["ada"], "field", 4);
check("one hunter: the camera stays on them (no back and forth to the field)", one.every((v) => v === "ada"), one.join(" → "));
const two = turns(["ada", "bayo"], "field", 6);
check("two hunters: each in turn, the field between rounds, never straight back to the one before the field", two.join(" ") === "ada bayo field ada bayo field" && afterField(two), two.join(" → "));
const wanted = turns(["ada", "bayo", "chi"], "field", 4, { 1: "chi" });
check("someone doing something goes next", wanted[1] === "chi" && wanted[2] === "bayo", wanted.join(" → "));
const self = turns(["ada", "bayo", "chi"], "field", 2, { 1: "ada" });
check("…but never the one already on screen", self[1] !== "ada", self.join(" → "));
check("nobody on the map: the field", turns([], "ada", 1)[0] === "field");

// ---- Big hunts (owner, 9 Dec 2026: "So might never cycle back to a user if the numbers grow… Yes, do that")
const hundred = Array.from({ length: 100 }, (_, i) => `h${i + 1}`);
const top = new Set(hundred.slice(0, TOP_HUNTERS));
const run = turns(hundred, "field", 600);
const hunters = run.filter((v) => v !== "field");
const spots = hunters.filter((v) => !top.has(v));
check(`100 hunters: most turns go to the top ${TOP_HUNTERS}`, hunters.length - spots.length > spots.length * 2, `${hunters.length - spots.length} leaders, ${spots.length} others`);
check(`…every ${SPOTLIGHT_EVERY}th turn a spotlight on someone else`, run.slice(0, 20).join(" ").startsWith("h1 h2 h3 h") && !top.has(run[3]) && top.has(run[4]), run.slice(0, 8).join(" → "));
const firstRound = run.slice(0, run.indexOf("field"));
check(`…a round: each leader once, the field after`, [...top].every((id) => firstRound.filter((v) => v === id).length === 1), `${firstRound.length} turns before the field`);
const gap: number[] = [];
let seenAt = -1;
run.forEach((v, i) => { if (v === "h1") { if (seenAt >= 0) gap.push(i - seenAt); seenAt = i; } });
check("…the leader is back within a quarter of an hour (minutes, a turn each)", gap.length > 5 && Math.max(...gap) <= 15, `every ${Math.min(...gap)}–${Math.max(...gap)} turns`);
const spotSet = new Set(spots.slice(0, 90));
check("…the spotlights: each of the other 90 once before anyone twice", spotSet.size === 90 && spots.length >= 90, `${spotSet.size} different in the first 90`);
const never = turns(hundred, "field", 400).every((v, i, a) => i === 0 || v === "field" || v !== a[i - 1]);
check("…never the same hunter twice in a row", never);
const wantedRest = turns(hundred, "field", 3, { 1: "h57" });
check("…someone doing something cuts in, whoever they are", wantedRest[1] === "h57" && wantedRest[2] === "h2", wantedRest.join(" → "));
const thousand = Array.from({ length: 1000 }, (_, i) => `p${i}`);
const big = turns(thousand, "field", 60);
check("1,000 hunters: still the leaders mostly, and the field each round", big.filter((v) => v === "field").length >= 3 && big.filter((v) => v !== "field" && Number(v.slice(1)) < TOP_HUNTERS).length >= 40, big.slice(0, 16).join(" → "));
console.log(fails ? `${fails} FAILED` : "all passed");
process.exit(fails ? 1 : 0);
