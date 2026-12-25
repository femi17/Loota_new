import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { makeFreshPuzzle, puzzleCount, puzzleSeconds, puzzleTask } from "@/game/puzzles";
import { pickRoomKind, roomLevel, roomSeed } from "@/lib/house-rooms";
import { puzzleFor } from "@/lib/puzzle-for";
import { rememberPuzzle, seenInBoxes } from "@/lib/seen-puzzles";
import { withAids } from "@/lib/aids";

/**
 * POST /api/house/room { hunt, room }: the signed-in hunter's puzzle for a room of the treasure building (they must be
 * at the key's place, inside the building they found). Made the first time and kept with its answer in the database;
 * the answer is never sent. Its own time to solve it (owner, 8 Nov 2026); out of time, the hunter is thrown about 2 km
 * away (owner, 20 Dec 2026) and a new puzzle waits when they come back. A room already opened says what it held.
 */
export async function POST(request: Request) {
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getClaims();
  const uid = auth?.claims?.sub;
  if (!uid) return Response.json({ error: "Not signed in" }, { status: 401 });
  const body = (await request.json().catch(() => null)) as { hunt?: string; room?: number; peek?: boolean } | null;
  const room = Number(body?.room);
  if (!body?.hunt || !Number.isInteger(room) || room < 1 || room > 7) return Response.json({ ok: false, reason: "no_room" }, { status: 400 });

  const admin = createAdminClient();
  const { data: at } = await admin.rpc("house_room_try", { p_user: uid, p_hunt: body.hunt, p_room: room });
  const step = at as { ok: boolean; reason?: string; try?: number; open?: boolean; outcome?: string; seconds?: number; fresh?: boolean } | null;
  if (!step?.ok || step.open) return Response.json(step ?? { ok: false, reason: "error" });
  // The key the hunter is at (house_room_try has checked they're inside its building): a puzzle of its own.
  const { data: hp } = await admin.from("hunt_players").select("house_key, keys_held").eq("hunt_id", body.hunt).eq("user_id", uid).single();
  const key = hp?.house_key ?? (hp?.keys_held ?? 0) + 1;
  const kind = await pickRoomKind(admin, uid, body.hunt, key, room); // one they haven't had yet in this hunt
  const level = roomLevel(key);
  // `peek`: what the box holds, before its clock starts (owner, 21 Dec 2026: the category and the time, "with a push
  // start button"). Only for a new puzzle: one already under way (a reload) opens straight back into it.
  if (body.peek && step.fresh) return Response.json({ ok: true, peek: true, kind, level, seconds: puzzleSeconds(kind, level), count: puzzleCount(kind, level), task: puzzleTask(kind, level) });
  // Never what they had before, in any box or try (a new letter, flags, start word…), and where it can, not what the
  // other hunters at this hunt have now
  const seen = await seenInBoxes(admin, uid, kind, body.hunt);
  const made = makeFreshPuzzle(kind, level, roomSeed(uid, body.hunt, key, room, step.try ?? 0), seen.mine, seen.others, await puzzleFor(admin, uid, kind));
  // A new puzzle takes the player's readied aids (Sands of Time, an Owl Feather); a reload of one under way doesn't
  const aided = step.fresh ? await withAids(admin, uid, kind, made.puzzle, made.answer, puzzleSeconds(kind, level)) : { puzzle: made.puzzle, seconds: puzzleSeconds(kind, level) };
  const { data, error } = await admin.rpc("house_room_ready", {
    p_user: uid,
    p_hunt: body.hunt,
    p_room: room,
    p_kind: kind,
    p_puzzle: aided.puzzle,
    p_solution: made.answer,
    p_try: step.try ?? 0,
    p_seconds: aided.seconds, // its own time (owner, 8 Nov 2026), not 60 for all
  });
  if (error) return Response.json({ error: "Couldn't open the room" }, { status: 500 });
  // Only a puzzle made now was shown (25 Dec 2026: a reopen keeps the stored one and drops `made`, yet it was remembered,
  // so seen lists filled with sentences no one saw and real repeats slipped through)
  if (step.fresh && (data as { ok?: boolean } | null)?.ok !== false) await rememberPuzzle(admin, uid, kind, made.puzzle);
  return Response.json(data);
}
