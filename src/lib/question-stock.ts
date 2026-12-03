import { createAdminClient } from "@/lib/supabase/admin";

/**
 * The question library's stock, for the owner tools (owner, 3 Dec 2026: 'a stock warning in your owner tools, for
 * example "Stock: 18 days left"'; "write a logic that checks and refills it"). Server only.
 */
export type StockRow = {
  id: string;
  name: string;
  auto_refill: boolean;
  live: number;
  stock: number;
  retired: number;
  live_target: number;
  stock_target: number;
  served_7d: number;
  worn_per_day: number;
  days_left: number | null;
};

export type StockState = { row: StockRow; label: string; low: boolean };

/** Below this many questions (in play and in stock), a category written in Claude Code needs more. */
const HAND_LOW = 60;

/**
 * Each category's state: filling itself, fine (and for how long), or low (ask Claude Code to write more). A category
 * refilled from the Open Trivia Database is low only when the refill has stopped short (it has nothing left to give).
 */
export async function questionStock(): Promise<StockState[]> {
  const db = createAdminClient();
  const weekAgo = new Date(Date.now() - 7 * 86_400_000).toISOString();
  const [{ data: rows }, { data: cats }, { data: fetches }] = await Promise.all([
    db.rpc("question_stock"),
    db.from("question_categories").select("id, opentdb"),
    db.from("opentdb_fetches").select("opentdb, result, amount, added").gte("sent_at", weekAgo),
  ]);
  // An Open Trivia category has run dry as the refill sees it (opentdb_step): a fetch in the last 7 days that added
  // fewer than 5 new questions, or had too few left even for 10. Until all of a category's sources are dry, it fills.
  const dry = new Set<number>();
  for (const f of (fetches ?? []) as { opentdb: number; result: string | null; amount: number; added: number | null }[]) {
    if ((f.result === "0" && (f.added ?? 0) < 5) || (f.result === "1" && f.amount <= 10)) dry.add(f.opentdb);
  }
  const sources = new Map(((cats ?? []) as { id: string; opentdb: number[] }[]).map((c) => [c.id, c.opentdb]));
  return ((rows ?? []) as StockRow[]).map((row) => {
    const have = row.live + row.stock;
    const short = have < row.live_target + row.stock_target;
    const lasts = row.days_left === null ? "Plenty: none worn out yet" : `Stock: ${row.days_left} days left`;
    if (row.days_left !== null && row.days_left < 14) return { row, label: `Stock: ${row.days_left} days left`, low: true };
    if (row.auto_refill && short) {
      const filling = (sources.get(row.id) ?? []).some((o) => !dry.has(o));
      if (filling) return { row, label: "Filling itself (Open Trivia)", low: false };
      if (have < HAND_LOW) return { row, label: `Open Trivia has run out, only ${have}: ask Claude Code for more`, low: true };
      return { row, label: lasts, low: false };
    }
    if (!row.auto_refill && have < HAND_LOW) return { row, label: `Only ${have}: ask Claude Code for more`, low: true };
    return { row, label: lasts, low: false };
  });
}

/** What to send Claude Code for the low categories. */
export function refillRequest(low: StockState[]) {
  return `Write 200 more questions for: ${low.map((s) => `${s.row.name} (${s.row.id})`).join(", ")}`;
}
