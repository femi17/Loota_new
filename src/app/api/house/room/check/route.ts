import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { checkOne, puzzleLives, type PuzzleKind } from "@/game/puzzles";

/**
 * POST /api/house/room/check { hunt, room, index, answer }: one question of a box's puzzle of questions (owner, 21 Dec
 * 2026: one at a time; "it stays on the same question till they get it… the timer does not stop"). Nothing else
 * changes: the last one right, the phone sends them all to /api/house/room/solve, which opens the box. Grammar has hearts
 * (owner, 21 Dec 2026): a wrong pick costs one (house_room_miss), and the last one gone puts the clock out, so the round
 * fails as a time-out does (`out`: the phone then throws them, as at nought).
 */
export async function POST(request: Request) {
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getClaims();
  const uid = auth?.claims?.sub;
  if (!uid) return Response.json({ error: "Not signed in" }, { status: 401 });
  const body = (await request.json().catch(() => null)) as { hunt?: string; room?: number; index?: number; answer?: unknown } | null;
  const room = Number(body?.room);
  if (!body?.hunt || !Number.isInteger(room)) return Response.json({ ok: false, reason: "no_room" }, { status: 400 });

  const admin = createAdminClient();
  const { data: got } = await admin.rpc("house_room_get", { p_user: uid, p_hunt: body.hunt, p_room: room });
  const p = got as { ok: boolean; reason?: string; kind?: string; puzzle?: unknown; solution?: unknown; open?: boolean; late?: boolean } | null;
  if (!p?.ok) return Response.json({ ok: false, reason: p?.reason ?? "no_puzzle" });
  if (p.late) return Response.json({ ok: false, reason: "late" });
  const right = p.open ? true : checkOne(p.kind as PuzzleKind, p.solution, Number(body.index), body.answer);
  if (right === null) return Response.json({ ok: false, reason: "no_question" });
  const lives = puzzleLives(p.kind ?? "", p.puzzle);
  if (!right && lives) {
    const { data: miss } = await admin.rpc("house_room_miss", { p_user: uid, p_hunt: body.hunt, p_room: room, p_lives: lives });
    const m = miss as { ok: boolean; reason?: string; livesLeft?: number; out?: boolean } | null;
    if (!m?.ok) return Response.json({ ok: false, reason: m?.reason ?? "late" });
    return Response.json({ ok: true, right: false, livesLeft: m.livesLeft, out: !!m.out });
  }
  return Response.json({ ok: true, right });
}
