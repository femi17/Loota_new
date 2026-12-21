import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { checkOne, type PuzzleKind } from "@/game/puzzles";

/**
 * POST /api/djinn/room/check { room, index, answer }: one question of a lock's puzzle of questions in the Djinn's world,
 * as /api/house/room/check (owner, 21 Dec 2026: one at a time, staying on a question till it's right).
 */
export async function POST(request: Request) {
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getClaims();
  const uid = auth?.claims?.sub;
  if (!uid) return Response.json({ error: "Not signed in" }, { status: 401 });
  const body = (await request.json().catch(() => null)) as { room?: number; index?: number; answer?: unknown } | null;
  const room = Number(body?.room);
  if (!Number.isInteger(room)) return Response.json({ ok: false, reason: "no_room" }, { status: 400 });

  const admin = createAdminClient();
  const { data: got } = await admin.rpc("djinn_world_room_get", { p_user: uid, p_room: room });
  const p = got as { ok: boolean; reason?: string; kind?: string; solution?: unknown; open?: boolean; late?: boolean } | null;
  if (!p?.ok) return Response.json({ ok: false, reason: p?.reason ?? "no_puzzle" });
  if (p.late) return Response.json({ ok: false, reason: "late" });
  const right = p.open ? true : checkOne(p.kind as PuzzleKind, p.solution, Number(body?.index), body?.answer);
  if (right === null) return Response.json({ ok: false, reason: "no_question" });
  return Response.json({ ok: true, right });
}
