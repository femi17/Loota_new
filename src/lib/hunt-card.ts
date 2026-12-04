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
  /** The whole hunt, joined to last key (minutes), or null while still hunting. */
  minutes: number | null;
  winner: boolean;
  /** What a winner won, e.g. "₦20,000" (from the hunt's prize line), or null. */
  won: string | null;
  /** Each key's time since the one before, and the tries at it (hunt_recap). */
  perKey: { key: number; minutes: number; tries: number }[];
  medals: { kind: "first" | "golden" | "showdown"; key: number }[];
  bonusCoins: number;
  roadEvents: number;
};

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const NAME = /^[A-Za-z0-9_]{3,20}$/;

type Recap = {
  title: string;
  prize: string;
  winners: number;
  place: number | null;
  keys: number;
  keysHeld: number;
  joinedAt: string;
  finishedAt: string | null;
  hunters: number;
  perKey: { key: number; minutes: number; tries: number }[];
  medals: { kind: "first" | "golden" | "showdown"; key: number }[];
  bonusCoins: number;
  roadEvents: number;
};

/** The same card the hunter sees at the end of the hunt (hunt_recap, for them), for anyone to see and share. */
export async function huntCard(huntId: string, name: string): Promise<HuntCard | null> {
  if (!UUID.test(huntId) || !NAME.test(name)) return null;
  const db = createAdminClient();
  const { data: profile } = await db.from("profiles").select("id, username").eq("username", name).maybeSingle();
  if (!profile) return null;
  const { data } = await db.rpc("hunt_recap_for", { p_hunt: huntId, p_user: profile.id });
  const r = data as Recap | null;
  if (!r) return null;
  const winner = r.place != null && r.place <= r.winners && !/no prize/i.test(r.prize);
  return {
    hunt: huntId,
    title: r.title,
    name: profile.username,
    place: r.place,
    hunters: r.hunters,
    keys: r.keys,
    keysHeld: r.keysHeld,
    minutes: r.finishedAt ? Math.max(1, Math.round((Date.parse(r.finishedAt) - Date.parse(r.joinedAt)) / 60000)) : null,
    winner,
    won: winner ? prizeAmount(r.prize) : null,
    perKey: r.perKey ?? [],
    medals: r.medals ?? [],
    bonusCoins: r.bonusCoins ?? 0,
    roadEvents: r.roadEvents ?? 0,
  };
}
