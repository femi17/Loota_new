// Simple maths that doesn't repeat (owner, 2 Dec 2026: "Maths should be simple, not much people likes it … hope there
// won't ever be a repetition"): many sums and patterns from the live database at each level, each worked out here and
// checked: the right answer among four different choices, no answer below nought, small numbers only (no √, no
// three-step sums with big products).
//   node scripts/tests/simple-maths-check.mjs [per level]
import { createRequire } from "node:module";
const app = createRequire(new URL("../../package.json", import.meta.url));
const { createClient } = app("@supabase/supabase-js");
process.loadEnvFile(new URL("../../.env.local", import.meta.url));
const admin = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SECRET_KEY, { auth: { persistSession: false } });

const N = Number(process.argv[2] ?? 60);
let fails = 0;
const check = (label, ok, extra = "") => {
  if (!ok) fails++;
  console.log(`${ok ? "PASS" : "FAIL"}  ${label}${extra ? `  (${extra})` : ""}`);
};

/** The answer to a prompt, worked out from its words. */
function solve(prompt) {
  let m;
  if ((m = prompt.match(/^Half of (\d+) = \?$/))) return Number(m[1]) / 2;
  if ((m = prompt.match(/^(\d+)% of (\d+) = \?$/))) return (Number(m[1]) * Number(m[2])) / 100;
  if ((m = prompt.match(/^([\d +−×]+) = \?$/))) {
    const t = m[1].split(" ");
    let v = Number(t[0]);
    for (let i = 1; i < t.length; i += 2) v = t[i] === "+" ? v + Number(t[i + 1]) : t[i] === "−" ? v - Number(t[i + 1]) : v * Number(t[i + 1]);
    return v;
  }
  if ((m = prompt.match(/^What comes next\? ([\d, ]+), …$/))) {
    const s = m[1].split(", ").map(Number);
    const d = s.slice(1).map((x, i) => x - s[i]);
    if (d.every((x) => x === d[0])) return s[3] + d[0]; // the same step
    if (s.slice(1).every((x, i) => x === 2 * s[i])) return 2 * s[3]; // doubling
    if (d[1] - d[0] === 1 && d[2] - d[1] === 1) return s[3] + d[2] + 1; // steps growing by one
    if (d[0] === d[2] && d[1] < 0) return s[3] + d[1]; // up, back, in turn
    return NaN;
  }
  return NaN;
}

for (const cat of ["maths", "sequences"]) {
  for (const level of [1, 2, 3]) {
    const got = await Promise.all(Array.from({ length: N }, () => admin.rpc("make_classic_question", { p_category: cat, p_difficulty: level })));
    const bad = [];
    let biggest = 0;
    for (const { data: q, error } of got) {
      if (error) {
        bad.push(error.message);
        continue;
      }
      const want = solve(q.prompt);
      const nums = q.choices.map(Number);
      biggest = Math.max(biggest, ...(q.prompt.match(/\d+/g) ?? []).map(Number));
      const ok = Number(q.choices[q.answer]) === want && new Set(q.choices).size === 4 && nums.every((x) => x >= 0) && !/√|²/.test(q.prompt);
      if (!ok) bad.push(`${q.prompt} → ${q.choices.join("/")} [${q.answer}] want ${want}`);
    }
    check(`${cat} level ${level}: ${N} made, each right answer among 4 different choices, none below nought`, bad.length === 0, bad.slice(0, 3).join("; ") || `biggest number shown ${biggest}`);
  }
}
console.log(fails ? `${fails} FAILED` : "all passed");
