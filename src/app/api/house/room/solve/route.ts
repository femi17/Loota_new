import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { checkPuzzle, puzzleLives, rightCount, type AnyPuzzle, type PuzzleKind } from "@/game/puzzles";

/**
 * POST /api/house/room/solve { hunt, room, answer }: the hunter's answer to a room's puzzle, checked here by the
 * puzzle's rules. Right: the room opens and what's in it happens (house_room_open: coins, the next chapter, the key,
 * a decoy or a trap). Wrong: try again while the clock runs. Too late: thrown about 2 km away.
 */
export async function POST(request: Request) {
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getClaims();
  const uid = auth?.claims?.sub;
  if (!uid) return Response.json({ error: "Not signed in" }, { status: 401 });
  const body = (await request.json().catch(() => null)) as { hunt?: string; room?: number; answer?: unknown } | null;
  const room = Number(body?.room);
  if (!body?.hunt || !Number.isInteger(room)) return Response.json({ ok: false, reason: "no_room" }, { status: 400 });

  const admin = createAdminClient();
  const { data: got } = await admin.rpc("house_room_get", { p_user: uid, p_hunt: body.hunt, p_room: room });
  const p = got as { ok: boolean; reason?: string; kind?: string; puzzle?: unknown; solution?: unknown; open?: boolean; late?: boolean } | null;
  if (!p?.ok) return Response.json({ ok: false, reason: p?.reason ?? "no_puzzle" });
  if (p.late) {
    // Past its time: thrown about 2 km away (owner, 20 Dec 2026), once for this try (house_room_try records it)
    const { data: thrown } = await admin.rpc("house_room_try", { p_user: uid, p_hunt: body.hunt, p_room: room });
    return Response.json({ ...((thrown as object | null) ?? { ok: false }), late: true });
  }
  if (!p.open && !(body.answer != null && checkPuzzle(p.kind as PuzzleKind, p.puzzle as AnyPuzzle, body.answer, p.solution))) {
    // Grammar's hearts (owner, 21 Dec 2026): a wrong answer costs one here too (only a phone skipping the checks sends one)
    const lives = puzzleLives(p.kind ?? "", p.puzzle);
    if (lives) await admin.rpc("house_room_miss", { p_user: uid, p_hunt: body.hunt, p_room: room, p_lives: lives });
    // How many are right, for a puzzle of questions ("3 of 4 are right")
    return Response.json({ ok: true, right: false, rightOf: rightCount(p.kind as PuzzleKind, body.answer, p.solution) });
  }
  const { data, error } = await admin.rpc("house_room_open", { p_user: uid, p_hunt: body.hunt, p_room: room });
  if (error) return Response.json({ error: "Couldn't open the room" }, { status: 500 });
  return Response.json({ right: true, ...(data as object) });
}
