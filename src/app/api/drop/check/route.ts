import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { checkOne, puzzleLives, type PuzzleKind } from "@/game/puzzles";

/**
 * POST /api/drop/check { drop, index, answer }: one question of a supply drop's puzzle of questions (owner, 21 Dec 2026:
 * the drop in the 3D world's full page, "not all question should be displayed at the same time"). Nothing else changes:
 * the last one right, the phone sends them all to /api/drop/solve. Grammar has hearts: a wrong pick costs one
 * (drop_miss), and the last one gone puts the clock out (`out`: the phone asks again and is thrown, as at nought).
 */
export async function POST(request: Request) {
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getClaims();
  const uid = auth?.claims?.sub;
  if (!uid) return Response.json({ error: "Not signed in" }, { status: 401 });
  const body = (await request.json().catch(() => null)) as { drop?: number; index?: number; answer?: unknown } | null;
  const drop = Number(body?.drop);
  if (!Number.isInteger(drop) || drop < 1) return Response.json({ ok: false, reason: "no_drop" }, { status: 400 });

  const admin = createAdminClient();
  const { data: got } = await admin.rpc("drop_get", { p_user: uid, p_drop: drop });
  const p = got as { ok: boolean; reason?: string; kind?: string; puzzle?: unknown; solution?: unknown; late?: boolean } | null;
  if (!p?.ok) return Response.json({ ok: false, reason: p?.reason ?? "no_puzzle" });
  if (p.late) return Response.json({ ok: false, reason: "late" });
  const right = checkOne(p.kind as PuzzleKind, p.solution, Number(body?.index), body?.answer);
  if (right === null) return Response.json({ ok: false, reason: "no_question" });
  const lives = puzzleLives(p.kind ?? "", p.puzzle);
  if (!right && lives) {
    const { data: miss } = await admin.rpc("drop_miss", { p_user: uid, p_drop: drop, p_lives: lives });
    const m = miss as { ok: boolean; reason?: string; livesLeft?: number; out?: boolean } | null;
    if (!m?.ok) return Response.json({ ok: false, reason: m?.reason ?? "late" });
    return Response.json({ ok: true, right: false, livesLeft: m.livesLeft, out: !!m.out });
  }
  return Response.json({ ok: true, right });
}
