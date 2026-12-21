import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { checkOne, puzzleLives, type PuzzleKind } from "@/game/puzzles";

/**
 * POST /api/trial/check { attempt, index, answer }: one question of the player's Key Trial puzzle of questions (owner,
 * 21 Dec 2026: one at a time; "if they miss, it stays on the same question… the timer does not stop"). Right or not,
 * nothing else changes: the last one right, the phone sends them all to /api/trial/solve for the key. Out of time:
 * `late` (the phone then lets /api/trial/solve end the trial). Grammar has hearts (owner, 21 Dec 2026), the trial's lives:
 * a wrong pick costs one (puzzle_result), and the last one fails the trial (`out`, with the result, as /api/trial/solve).
 */
export async function POST(request: Request) {
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getClaims();
  const uid = auth?.claims?.sub;
  if (!uid) return Response.json({ error: "Not signed in" }, { status: 401 });
  const body = (await request.json().catch(() => null)) as { attempt?: string; index?: number; answer?: unknown } | null;
  if (!body?.attempt) return Response.json({ ok: false, reason: "no_trial" }, { status: 400 });

  const admin = createAdminClient();
  const { data: t } = await admin.from("trial_attempts").select("kind, solution, deadline").eq("id", body.attempt).eq("user_id", uid).eq("status", "active").maybeSingle();
  if (!t || t.kind === "quiz" || !t.solution) return Response.json({ ok: false, reason: "no_trial" });
  if (!t.deadline || Date.now() > new Date(t.deadline as string).getTime() + 3000) return Response.json({ ok: false, reason: "late" });
  const right = checkOne(t.kind as PuzzleKind, t.solution, Number(body.index), body.answer);
  if (right === null) return Response.json({ ok: false, reason: "no_question" });
  if (!right && puzzleLives(t.kind as string, null)) {
    const { data } = await admin.rpc("puzzle_result", { p_attempt: body.attempt, p_right: false });
    const r = data as { ok?: boolean; result?: string; lives?: number } | null;
    if (r?.result === "wrong") return Response.json({ ok: true, right: false, livesLeft: r.lives ?? 0, out: false });
    if (r?.ok && r.result === "failed") return Response.json({ ok: true, right: false, livesLeft: 0, out: true, result: r });
    return Response.json({ ok: false, reason: "no_trial" });
  }
  return Response.json({ ok: true, right });
}
