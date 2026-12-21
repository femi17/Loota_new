import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { checkOne, type PuzzleKind } from "@/game/puzzles";

/**
 * POST /api/trial/check { attempt, index, answer }: one question of the player's Key Trial puzzle of questions (owner,
 * 21 Dec 2026: one at a time; "if they miss, it stays on the same question… the timer does not stop"). Right or not,
 * nothing else changes: the last one right, the phone sends them all to /api/trial/solve for the key. Out of time:
 * `late` (the phone then lets /api/trial/solve end the trial).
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
  return Response.json({ ok: true, right });
}
