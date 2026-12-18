import type { createAdminClient } from "@/lib/supabase/admin";
import { puzzleItems } from "@/game/puzzles";

type Admin = ReturnType<typeof createAdminClient>;

/**
 * What a player has had already in the boxes and locks (the key's chest, the town's houses, the Djinn's world), for
 * makeFreshPuzzle (owner, 8 Dec 2026: "they missed, when they came back it was still the same question"), and what the
 * other hunters have had (owner, 18 Dec 2026: "make sure no question is repeated to other players").
 *
 * `mine`: every item they've ever had (puzzles_seen, kept for good) and what's in their box rows now (the one they just
 * ran out of time on is still there until the new try replaces it). `others`: what other hunters at the same hunt
 * (or, in the Djinn's world, anyone lately) have in their boxes, to give each a different one where possible.
 */
export async function seenInBoxes(admin: Admin, uid: string, kind: string, hunt?: string) {
  const [kept, house, djinn, theirs] = await Promise.all([
    admin.from("puzzles_seen").select("item").eq("user_id", uid).eq("kind", kind).limit(1000),
    admin.from("house_room_puzzles").select("puzzle").eq("user_id", uid).eq("kind", kind).order("started_at", { ascending: false }).limit(40),
    admin.from("djinn_world_puzzles").select("puzzle").eq("user_id", uid).eq("kind", kind).order("started_at", { ascending: false }).limit(20),
    hunt
      ? admin.from("house_room_puzzles").select("puzzle").eq("hunt_id", hunt).eq("kind", kind).neq("user_id", uid).order("started_at", { ascending: false }).limit(300)
      : admin.from("djinn_world_puzzles").select("puzzle").eq("kind", kind).neq("user_id", uid).order("started_at", { ascending: false }).limit(200),
  ]);
  const mine = new Set([
    ...(kept.data ?? []).map((r) => r.item as string),
    ...[...(house.data ?? []), ...(djinn.data ?? [])].flatMap((r) => puzzleItems(kind, r.puzzle)),
  ]);
  const others = new Set((theirs.data ?? []).flatMap((r) => puzzleItems(kind, r.puzzle)));
  return { mine, others };
}

/** Keep for good what this player was just given, so no later try (in any box) gives it again. */
export async function rememberPuzzle(admin: Admin, uid: string, kind: string, puzzle: unknown) {
  const items = puzzleItems(kind, puzzle);
  if (!items.length) return;
  await admin.from("puzzles_seen").upsert(
    items.map((item) => ({ user_id: uid, kind, item, seen_at: new Date().toISOString() })),
    { onConflict: "user_id,item" },
  );
}
