import type { createAdminClient } from "@/lib/supabase/admin";
import { puzzleItems } from "@/game/puzzles";

/**
 * What a player has had already in the boxes and locks (the key's chest, the town's houses, the Djinn's world), for
 * makeFreshPuzzle (owner, 8 Dec 2026: "they missed, when they came back it was still the same question"). This includes
 * the box's own puzzle they just ran out of time on: it's still in its row until the new try replaces it.
 */
export async function seenInBoxes(admin: ReturnType<typeof createAdminClient>, uid: string, kind: string) {
  const [house, djinn] = await Promise.all([
    admin.from("house_room_puzzles").select("puzzle").eq("user_id", uid).eq("kind", kind).order("started_at", { ascending: false }).limit(40),
    admin.from("djinn_world_puzzles").select("puzzle").eq("user_id", uid).eq("kind", kind).order("started_at", { ascending: false }).limit(20),
  ]);
  return new Set([...(house.data ?? []), ...(djinn.data ?? [])].flatMap((r) => puzzleItems(kind, r.puzzle)));
}
