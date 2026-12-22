import type { SupabaseClient } from "@supabase/supabase-js";
import type { PuzzleFor } from "@/game/puzzles";
import { inNigeria } from "@/game/journey";

/**
 * Who a fresh puzzle is for, where it matters: Acronyms takes Nigeria's own (CBN, NAFDAC, JAMB…) only for a player who
 * is in Nigeria on the map (Loota plays as the country you're in). Other kinds don't ask, so no lookup.
 */
export async function puzzleFor(admin: SupabaseClient, uid: string, kind: string): Promise<PuzzleFor> {
  if (kind !== "acronyms") return {};
  const { data: pos } = await admin.from("player_positions").select("lng, lat").eq("user_id", uid).maybeSingle();
  return { nigeria: !!pos && inNigeria({ lng: Number(pos.lng), lat: Number(pos.lat) }) };
}
