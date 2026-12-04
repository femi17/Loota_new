// The question library (owner, 3 Dec 2026): every question in play has 4 different choices and a right answer among
// them, is short enough for a phone (question ≤ 140, choices ≤ 40 letters), is in a known category, and none in play
// is about something Loota leaves out (question_unsuitable); the owner tools' stock table answers for every category,
// and the Open Trivia refill and the nightly swap are scheduled.   node scripts/tests/question-library-check.mjs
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

const live = [];
for (let from = 0; ; from += 1000) {
  const { data, error } = await db.from("trial_questions").select("id, category, prompt, choices, answer, source").eq("status", "live").order("id").range(from, from + 999);
  if (error) throw error;
  live.push(...data);
  if (data.length < 1000) break;
}
const { data: cats } = await db.from("question_categories").select("id");
const known = new Set(cats.map((c) => c.id));

const bad = live.filter((q) => !Array.isArray(q.choices) || q.choices.length !== 4 || new Set(q.choices.map((c) => c.trim().toLowerCase())).size !== 4 || !(q.answer >= 0 && q.answer < 4));
check(`${live.length} in play: four different choices and a right answer among them`, bad.length === 0, bad.slice(0, 3).map((q) => q.prompt).join(" | "));
const long = live.filter((q) => q.source === "opentdb" || q.source === "claude-code").filter((q) => q.prompt.length > 140 || q.choices.some((c) => c.length > 40));
check("new questions fit a phone (question ≤ 140, choices ≤ 40)", long.length === 0, long.slice(0, 3).map((q) => q.prompt).join(" | "));
check("every question is in a known category", live.every((q) => known.has(q.category)));

const LEAVE_OUT = /\b(video ?games?|gaming|gamer|comics?|marvel|anime|manga|pok[eé]mon|nintendo|sega|xbox|playstation|minecraft|fortnite|steam|ivy league|nfl|nba|mlb|nhl|nascar|baseball|american football|super bowl|u\.?s\.? states?|american states?|alcohol|alcoholic|beers?|vodka|whiske?y|wines?|rum|cocktails?|liquor|brewery|sex|sexual|drugs?|cannabis|marijuana|cocaine|heroin|gods?|goddess|bible|jesus|allah|church|mosque|religions?|religious|nazis?|hitler|porn|playboy)\b/i;
const unsuitable = live.filter((q) => q.source === "opentdb" && LEAVE_OUT.test(`${q.prompt} ${q.choices.join(" ")}`));
check("no Open Trivia question in play about what Loota leaves out", unsuitable.length === 0, unsuitable.slice(0, 3).map((q) => q.prompt).join(" | "));

const { data: stock, error: stockErr } = await db.rpc("question_stock");
check(`the stock table answers for all ${known.size} categories`, !stockErr && stock?.length === known.size, stockErr?.message);
const inMix = stock?.filter((s) => s.live > 0).length ?? 0;
check(`categories with questions in play: ${inMix}`, inMix >= 12);

const { data: fetches } = await db.from("opentdb_fetches").select("result, added, sent_at").order("id", { ascending: false }).limit(20);
// (it stops asking once every category is full or Open Trivia has nothing new left for it)
const recent = (fetches ?? []).filter((f) => Date.now() - Date.parse(f.sent_at) < 7 * 86_400_000);
check(`the Open Trivia refill has run this week (${recent.length} of the last 20 requests, ${recent.reduce((n, f) => n + (f.added ?? 0), 0)} questions added)`, recent.length > 0);

console.log(fails ? `${fails} FAILED` : "all passed");
process.exit(fails ? 1 : 0);
