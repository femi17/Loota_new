import { createAdminClient } from "@/lib/supabase/admin";
import { prizeAmount } from "@/game/share-card";

export { cardPath, ordinalOf, prizeAmount } from "@/game/share-card";

/**
 * A hunter's share card for a hunt (owner, 4 Dec 2026: "the share card when a user collects all keys… add what they
 * won… share the card on their socials"). Only what's already public in the game: the hunter name, the hunt, their
 * place on the leaderboard, their time and, for a winner, the hunt's prize. Server only.
 */
export type HuntCard = {
  hunt: string;
  title: string;
  name: string;
  place: number | null;
  hunters: number;
  keys: number;
  keysHeld: number;
  minutes: number | null;
  winner: boolean;
  /** What a winner won, e.g. "₦20,000" (from the hunt's prize line), or null. */
  won: string | null;
};

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const NAME = /^[A-Za-z0-9_]{3,20}$/;

export async function huntCard(huntId: string, name: string): Promise<HuntCard | null> {
  if (!UUID.test(huntId) || !NAME.test(name)) return null;
  const db = createAdminClient();
  const [{ data: hunt }, { data: profile }] = await Promise.all([
    db.from("hunts").select("id, title, prize, winners, published").eq("id", huntId).maybeSingle(),
    db.from("profiles").select("id, username").eq("username", name).maybeSingle(),
  ]);
  if (!hunt?.published || !profile) return null;
  const [{ data: me }, { count: hunters }, { count: keys }] = await Promise.all([
    db.from("hunt_players").select("joined_at, finished_at, place, keys_held").eq("hunt_id", huntId).eq("user_id", profile.id).maybeSingle(),
    db.from("hunt_players").select("user_id", { count: "exact", head: true }).eq("hunt_id", huntId),
    db.from("hunt_keys").select("n", { count: "exact", head: true }).eq("hunt_id", huntId),
  ]);
  if (!me) return null;
  const winner = me.place != null && me.place <= hunt.winners && !/no prize/i.test(hunt.prize);
  return {
    hunt: hunt.id,
    title: hunt.title,
    name: profile.username,
    place: me.place,
    hunters: hunters ?? 0,
    keys: keys ?? 0,
    keysHeld: me.keys_held ?? 0,
    minutes: me.finished_at ? Math.max(1, Math.round((Date.parse(me.finished_at) - Date.parse(me.joined_at)) / 60000)) : null,
    winner,
    won: winner ? prizeAmount(hunt.prize) : null,
  };
}
