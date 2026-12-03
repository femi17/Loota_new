/**
 * Loads questions written in Claude Code into the bank (owner, 3 Dec 2026: "build lean": no paid API; "When it runs
 * low… write 200 more… check every answer and load them in").
 *
 *   npm run questions:import -- scripts/data/questions/2026-12-03-batch1.json [--dry]
 *
 * A batch file: { "written": "2026-12-03", "questions": { "<category>": [["question", "right answer", ["wrong", "wrong",
 * "wrong"], level], …] } }. Every question is checked (four different choices, short enough for a phone and the clock,
 * a known category, level 1–3); any already in the bank (same wording) is skipped. New questions go into stock, then
 * the nightly swap is run once so categories short of questions in play get them at once.
 * Reads NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SECRET_KEY from .env.local.
 */
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";

process.loadEnvFile(".env.local");
const app = createRequire(new URL("../package.json", import.meta.url));
const { createClient } = app("@supabase/supabase-js");
const db = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SECRET_KEY, { auth: { persistSession: false } });

const file = process.argv[2];
const dry = process.argv.includes("--dry");
if (!file) throw new Error("Usage: npm run questions:import -- <batch.json> [--dry]");
type Row = [string, string, string[], number];
const batch = JSON.parse(readFileSync(file, "utf8")) as { written: string; questions: Record<string, Row[]> };

/** What's wrong with a question, or null. */
export function fault([q, right, wrongs, level]: Row): string | null {
  if (typeof q !== "string" || q.trim().length < 8) return "question too short";
  if (q.length > 140) return `question too long (${q.length} > 140)`;
  if (!Array.isArray(wrongs) || wrongs.length !== 3) return "needs three wrong answers";
  const choices = [right, ...wrongs].map((c) => String(c).trim());
  if (choices.some((c) => !c)) return "an empty choice";
  if (choices.some((c) => c.length > 40)) return "a choice longer than 40 letters";
  if (new Set(choices.map((c) => c.toLowerCase())).size !== 4) return "two choices the same";
  if (![1, 2, 3].includes(level)) return "level must be 1, 2 or 3";
  return null;
}

const { data: cats, error: catErr } = await db.from("question_categories").select("id");
if (catErr) throw catErr;
const known = new Set((cats as { id: string }[]).map((c) => c.id));

const rows: { category: string; difficulty: number; prompt: string; choices: string[]; answer: number; source: string; status: string }[] = [];
let bad = 0;
for (const [category, list] of Object.entries(batch.questions)) {
  if (!known.has(category)) {
    console.log(`SKIP  unknown category "${category}" (${list.length} questions)`);
    bad += list.length;
    continue;
  }
  for (const row of list) {
    const why = fault(row);
    if (why) {
      console.log(`FAULT ${category}: ${why}: ${row[0]}`);
      bad++;
      continue;
    }
    const [q, right, wrongs, level] = row;
    const at = Math.floor(Math.random() * 4); // where the right answer sits (shuffled again when served)
    const choices = wrongs.map((w) => w.trim());
    choices.splice(at, 0, right.trim());
    rows.push({ category, difficulty: level, prompt: q.trim(), choices, answer: at, source: "claude-code", status: "stock" });
  }
}

// Not twice: the same wording (any case) is already in the bank, in any category (read 1,000 at a time)
const have = new Set<string>();
for (let from = 0; ; from += 1000) {
  const { data: page, error } = await db.from("trial_questions").select("prompt").order("id").range(from, from + 999);
  if (error) throw error;
  for (const e of page as { prompt: string }[]) have.add(e.prompt.toLowerCase());
  if (page.length < 1000) break;
}
const seen = new Set<string>();
const fresh = rows.filter((r) => {
  const k = r.prompt.toLowerCase();
  if (have.has(k) || seen.has(k)) return false;
  seen.add(k);
  return true;
});
const byCat: Record<string, number> = {};
for (const r of fresh) byCat[r.category] = (byCat[r.category] ?? 0) + 1;
console.log(`\n${fresh.length} new (${rows.length - fresh.length} already in the bank, ${bad} with faults)`);
for (const [c, n] of Object.entries(byCat)) console.log(`  ${c}: ${n}`);
if (dry || !fresh.length) process.exit(bad ? 1 : 0);

for (let i = 0; i < fresh.length; i += 200) {
  const { error } = await db.from("trial_questions").insert(fresh.slice(i, i + 200));
  if (error) throw error;
}
const { data: swap, error: swapErr } = await db.rpc("rotate_questions");
if (swapErr) throw swapErr;
const moved = Object.entries(swap as Record<string, { released: number }>).filter(([, v]) => v.released > 0);
console.log(`Loaded into stock. Put in play now: ${moved.map(([c, v]) => `${c} ${v.released}`).join(", ") || "none (the pools are full)"}`);
process.exit(bad ? 1 : 0);
