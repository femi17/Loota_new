import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { makeFreshPuzzle, puzzleCount, puzzleSeconds, puzzleTask } from "@/game/puzzles";
import { roomKind, roomLevel, roomSeed } from "@/lib/house-rooms";
import { puzzleFor } from "@/lib/puzzle-for";
import { rememberPuzzle, seenInBoxes } from "@/lib/seen-puzzles";
import { withAids } from "@/lib/aids";

/** The Djinn's puzzles are as hard as a hunt's last keys. */
const DJINN_LEVEL_KEY = 3;

/**
 * POST /api/djinn/room { room }: the signed-in player's puzzle for a lock or box in the Djinn's world (they must be within
 * 300 m of the place they chose from the seals, with the Wager open). As /api/house/room: made the first time and kept
 * with its answer in the database (never sent); out of time, the lock jams for 30 s, then a new puzzle. The chain's three
 * locks (rooms 1, 6, 7) each of another kind.
 */
export async function POST(request: Request) {
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getClaims();
  const uid = auth?.claims?.sub;
  if (!uid) return Response.json({ error: "Not signed in" }, { status: 401 });
  const body = (await request.json().catch(() => null)) as { room?: number; peek?: boolean } | null;
  const room = Number(body?.room);
  if (!Number.isInteger(room) || room < 1 || room > 7) return Response.json({ ok: false, reason: "no_room" }, { status: 400 });

  const admin = createAdminClient();
  const { data: at } = await admin.rpc("djinn_world_room_try", { p_user: uid, p_room: room });
  const step = at as { ok: boolean; reason?: string; try?: number; open?: boolean; wager?: string; fresh?: boolean } | null;
  if (!step?.ok || step.open || !step.wager) return Response.json(step ?? { ok: false, reason: "error" });
  const kind = roomKind(uid, step.wager, DJINN_LEVEL_KEY, room);
  const level = roomLevel(DJINN_LEVEL_KEY);
  // `peek`: what the lock holds, before its clock starts (owner, 21 Dec 2026: "push start button"); a puzzle already
  // under way opens straight back into it.
  if (body?.peek && step.fresh) return Response.json({ ok: true, peek: true, kind, level, seconds: puzzleSeconds(kind, level), count: puzzleCount(kind, level), task: puzzleTask(kind, level) });
  // Never what they had before, in any box or try (a new letter, flags, start word…), and where it can, not what other
  // players have had lately
  const seen = await seenInBoxes(admin, uid, kind);
  const made = makeFreshPuzzle(kind, level, roomSeed(uid, step.wager, DJINN_LEVEL_KEY, room, step.try ?? 0), seen.mine, seen.others, await puzzleFor(admin, uid, kind));
  // A new puzzle takes the player's readied aids (Sands of Time, an Owl Feather); a reload of one under way doesn't
  const aided = step.fresh ? await withAids(admin, uid, kind, made.puzzle, made.answer, puzzleSeconds(kind, level)) : { puzzle: made.puzzle, seconds: puzzleSeconds(kind, level) };
  const { data, error } = await admin.rpc("djinn_world_room_ready", {
    p_user: uid,
    p_room: room,
    p_kind: kind,
    p_puzzle: aided.puzzle,
    p_solution: made.answer,
    p_try: step.try ?? 0,
    p_seconds: aided.seconds,
  });
  if (error) return Response.json({ error: "Couldn't open the lock" }, { status: 500 });
  // Only a puzzle made now was shown (25 Dec 2026: a reopen keeps the stored one and drops `made`, yet it was remembered,
  // so seen lists filled with sentences no one saw and real repeats slipped through)
  if (step.fresh && (data as { ok?: boolean } | null)?.ok !== false) await rememberPuzzle(admin, uid, kind, made.puzzle);
  return Response.json(data);
}
