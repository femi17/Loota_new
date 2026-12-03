// Logic and word puzzles (owner, 3 Dec 2026: "if mary is taller than john and john is taller than peter who is
// shorter"): 200 made at each level by the live database (logic_make), each solved here on its own from the wording
// alone; the game's answer must be the one worked out, among four different choices, no number below nought, short
// enough for a phone. And 150 made at random are nearly all different.
//   node scripts/tests/logic-puzzles-check.mjs
import { createRequire } from "node:module";
const app = createRequire(new URL("../../package.json", import.meta.url));
const { createClient } = app("@supabase/supabase-js");
process.loadEnvFile(new URL("../../.env.local", import.meta.url));
const db = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SECRET_KEY, { auth: { persistSession: false } });

let fails = 0;
const check = (label, ok, extra = "") => {
  if (!ok) fails++;
  console.log(`${ok ? "PASS" : "FAIL"}  ${label}${extra ? `  (${extra})` : ""}`);
};

const COMP = { taller: "tallest", older: "oldest", faster: "fastest", heavier: "heaviest" };
const REV = { shorter: "taller", younger: "older", slower: "faster", lighter: "heavier" };
const DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
const DIRS = ["north", "east", "south", "west"];

/** The answer worked out from the wording alone, or null if the wording isn't one we know. */
function solve(p) {
  let m;
  if ((m = p.match(/^(.*)\. Who is the (second )?(\w+)\?$/)) && / is \w+ than /.test(m[1])) {
    const above = []; // [higher, lower]
    for (const f of m[1].split(". ")) {
      const [, x, word, y] = f.match(/^(\w+) is (\w+) than (\w+)$/) ?? [];
      if (!x) return null;
      if (COMP[word]) above.push([x, y]);
      else if (REV[word]) above.push([y, x]);
      else return null;
    }
    const people = [...new Set(above.flat())];
    const highest = people.filter((x) => !above.some(([, lo]) => lo === x));
    const lowest = people.filter((x) => !above.some(([hi]) => hi === x));
    const wantTop = Object.values(COMP).includes(m[3]);
    if (m[2]) {
      // second from the top: only if the order is a full line
      if (highest.length !== 1) return "Can't tell";
      const next = people.filter((x) => above.some(([hi, lo]) => hi === highest[0] && lo === x));
      const second = next.filter((x) => !above.some(([hi, lo]) => lo === x && hi !== highest[0]));
      return second.length === 1 ? second[0] : "Can't tell";
    }
    const pick = wantTop ? highest : lowest;
    return pick.length === 1 ? pick[0] : "Can't tell";
  }
  if ((m = p.match(/^If today is (\w+), what day will it be in (\d+) days\?$/))) return DAYS[(DAYS.indexOf(m[1]) + Number(m[2])) % 7];
  if ((m = p.match(/^If yesterday was (\w+), what day is tomorrow\?$/))) return DAYS[(DAYS.indexOf(m[1]) + 2) % 7];
  if ((m = p.match(/^If the day after tomorrow is (\w+), what day was yesterday\?$/))) return DAYS[(DAYS.indexOf(m[1]) + 7 - 3) % 7];
  if ((m = p.match(/^You face (\w+) and turn (.*)\. Which way do you face now\?$/))) {
    let d = DIRS.indexOf(m[1]);
    for (const t of m[2].split(", then ")) d = (d + (t === "right" ? 1 : 3)) % 4;
    return DIRS[d][0].toUpperCase() + DIRS[d].slice(1);
  }
  if ((m = p.match(/^(\w+) is (\d+) years older than (\w+)\. \3 is (\d+)\. How old is \1\?$/))) return String(Number(m[2]) + Number(m[4]));
  if ((m = p.match(/^(\w+) is twice as old as (\w+)\. \2 is (\d+)\. How old was \1 (\d+) years ago\?$/))) return String(2 * Number(m[3]) - Number(m[4]));
  if ((m = p.match(/^\w+ has ₦(\d+) and buys (\d+) \w+ at ₦(\d+) each\. How much is left\?$/))) return `₦${Number(m[1]) - Number(m[2]) * Number(m[3])}`;
  if ((m = p.match(/^All of (\w+)'s (\w+) live in ([\w ]+)\. (\w+) is one of \1's \2\. Where does \4 live\?$/))) return m[3];
  if ((m = p.match(/^In a queue, \w+ is (\d+)\w\w from the front and (\d+)\w\w from the back\. How many people are in the queue\?$/))) return String(Number(m[1]) + Number(m[2]) - 1);
  return null;
}

for (const level of [1, 2, 3]) {
  const kinds = new Set();
  let wrong = [];
  for (let i = 0; i < 200; i++) {
    const { data, error } = await db.rpc("logic_make", { p_difficulty: level });
    if (error) throw error;
    const q = Array.isArray(data) ? data[0] : data;
    const choices = [q.correct, ...q.wrongs];
    const mine = solve(q.prompt);
    kinds.add(q.prompt.replace(/[A-Z]\w+|\d+|₦/g, "").slice(0, 18));
    const ok =
      mine === q.correct &&
      new Set(choices).size === 4 &&
      choices.every((c) => !/^₦?-/.test(c)) &&
      q.prompt.length <= 140;
    if (!ok) wrong.push(`${q.prompt} → game: ${q.correct}, worked out: ${mine} [${choices.join(" / ")}]`);
  }
  check(`level ${level}: 200 puzzles, each answer worked out from the wording, 4 different choices, none below nought, ≤ 140 letters (${kinds.size} shapes)`, wrong.length === 0, wrong.slice(0, 3).join(" | "));
}

// Made at random, how varied they are (logic_question's memory then stops any repeat for a player)
const prompts = [];
for (let i = 0; i < 150; i++) {
  const { data } = await db.rpc("logic_make", { p_difficulty: 2 + (i % 2) });
  prompts.push((Array.isArray(data) ? data[0] : data).prompt);
}
// (the day puzzles have 7 wordings a level, so a few random repeats are expected; a player never gets one twice)
check(`150 made at random: ${new Set(prompts).size} different`, new Set(prompts).size >= 120);
console.log(fails ? `${fails} FAILED` : "all passed");
process.exit(fails ? 1 : 0);
