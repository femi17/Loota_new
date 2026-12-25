import { RELICS, RELIC_ICON, type RelicId } from "./items";

/**
 * The Djinn's Wonders (design doc 7.7): relics so strong every player wishes
 * they held one. One of each in the world; held in secret; usable any time in
 * a live hunt (the Carpet any time). Must match the list in drop_make() and use_wonder() in the database: since 20 Dec 2026
 * they only fall from supply drops in a hunt (the Seer's Seal, a Djinn's Wager helper, no longer falls anywhere).
 */
export type WonderId =
  | "cataclysm_orb"
  | "djinn_coin"
  | "orb_of_oblivion"
  | "orb_of_return"
  | "eye_of_the_djinn"
  | "hourglass_of_ages"
  | "master_key"
  | "phantom_cloak"
  | "carpet_of_kings"
  | "thiefs_hand"
  | "djinns_bargain"
  | "sandstorm_crown"
  | "mirror_of_many"
  | "seers_seal"
  | "drought_orb";

export const WONDERS: Record<WonderId, { name: string; icon: string; effect: string; boast: string }> = {
  cataclysm_orb: {
    name: "the Cataclysm Orb",
    icon: "💥",
    effect: "During a live hunt, wipes out every hunter: all keys gone, everyone (you too) sent home.",
    boast: "an orb that can end every hunt in one white flash",
  },
  djinn_coin: {
    name: "the Djinn's Coin",
    icon: "🪙",
    effect: "An extra life, once: a wipe passes you by, or a trial or the whirlwind can't throw you.",
    boast: "a coin that buys back your life when all others fall",
  },
  orb_of_oblivion: {
    name: "the Orb of Oblivion",
    icon: "🌑",
    effect: "Every other hunter loses all their keys in the current hunt.",
    boast: "an orb that makes every rival forget every key they found",
  },
  orb_of_return: {
    name: "the Orb of Return",
    icon: "🌀",
    effect: "Every hunter, you too, is sent home. Keys stay.",
    boast: "an orb that pulls every hunter back to where they began",
  },
  eye_of_the_djinn: {
    name: "the Eye of the Djinn",
    icon: "👁",
    effect: "For 10 minutes, see every hunter and the area of the key each is chasing.",
    boast: "an eye that sees every hunter and every secret they chase",
  },
  hourglass_of_ages: {
    name: "the Hourglass of Ages",
    icon: "⌛",
    effect: "Every other hunter is frozen in place for 3 minutes.",
    boast: "an hourglass that stops the world while you alone walk",
  },
  master_key: {
    name: "the Master Key",
    icon: "🗝",
    effect: "Opens one key without its trial: stand on the key's spot (you must still find it).",
    boast: "a key that opens any lock without a single question",
  },
  phantom_cloak: {
    name: "the Phantom Cloak",
    icon: "🧥",
    effect: "For an hour, invisible on the map and the broadcast; untouched by every Wonder but the Cataclysm.",
    boast: "a cloak that makes you a ghost for an hour",
  },
  carpet_of_kings: {
    name: "the Carpet of Kings",
    icon: "🧞",
    effect: "One instant flight to anywhere in the world.",
    boast: "a carpet that flies you anywhere in the world in a blink",
  },
  thiefs_hand: {
    name: "the Thief's Hand",
    icon: "✋",
    effect: "Takes the latest key from every hunter within 1 km and keeps one.",
    boast: "a hand that plucks keys from the pockets of every hunter near you",
  },
  djinns_bargain: {
    name: "the Djinn's Bargain",
    icon: "🤝",
    effect: "Swap places on the map with the hunter in the lead.",
    boast: "a bargain that puts you where the leader stands, and the leader where you stood",
  },
  sandstorm_crown: {
    name: "the Sandstorm Crown",
    icon: "👑",
    effect: "A sandstorm within 400 km for 30 minutes: everyone in it moves at half speed but you.",
    boast: "a crown that buries a whole country in sand while you ride the wind",
  },
  mirror_of_many: {
    name: "the Mirror of Many",
    icon: "🪞",
    effect: "For 30 minutes there are three of you: send your two copies anywhere, on foot or on your own vehicles, and become any of them. They spend your energy and fuel as they go, rest when tired and buy fuel from your coins. Others can't tell which is real; a duel on a copy shatters it.",
    boast: "a mirror that makes three of me, and none can tell which is true",
  },
  seers_seal: {
    name: "the Seer's Seal",
    icon: "🔮",
    effect: "On the Djinn's map, before you choose a seal, every decoy burns: you see the real place.",
    boast: "a seal that shows you the one true place at my next Wager",
  },
  drought_orb: {
    // Owner, 25 Dec 2026: "an orb that makes fuel scarcity. You cannot buy fuel for another 1hour"
    name: "the Drought Orb",
    icon: "⛽",
    effect: "For an hour, every other hunter can't buy fuel: no tank or jerry can filled at a station. Fuel already in a jerry can still pours.",
    boast: "an orb that dries every pump in the land for an hour",
  },
};

type WonderInfo = { name: string; icon: string; effect: string; boast: string };

/** The Lockdown Orb: from supply drops since 20 Dec 2026, a Wonder since 22 Dec 2026 (use_wonder raises its dome, 30 min). */
const LOCKDOWN_ORB: WonderInfo = {
  name: "the Lockdown Orb",
  icon: RELIC_ICON.lockdown_orb,
  effect: RELICS.lockdown_orb.effect,
  boast: "an orb that shuts every rival out of your key area",
};

/** Since 20 Dec 2026 these relics also fall only from supply drops (owner: "part of the major orb"). */
const RAIN_CHARM: WonderInfo = { name: "the Rain Charm", icon: RELIC_ICON.rain_charm, effect: `${RELICS.rain_charm.effect} Two uses.`, boast: "a charm that drowns the roads around you" };
const TRACKER: WonderInfo = { name: "the Tracker", icon: RELIC_ICON.tracker, effect: RELICS.tracker.effect, boast: "a tracker that finds every key holder" };

/** The Djinn's Wager treasure since 20 Dec 2026 (owner: "just minor in the free roam"): coins and relics that help only you. */
export const DJINN_CHEST: WonderInfo = { name: "the Djinn's Chest", icon: "🧰", effect: "Coins and relics that help only you.", boast: "a chest of gold and relics" };

export const wonderOf = (id: string): WonderInfo =>
  WONDERS[id as WonderId] ??
  (id === "lockdown_orb" ? LOCKDOWN_ORB : id === "rain_charm" ? RAIN_CHARM : id === "tracker" ? TRACKER : id === "djinn_chest" ? DJINN_CHEST : { name: "a Wonder", icon: "✨", effect: "", boast: "a Wonder beyond price" });

/** What a Djinn's Chest holds (djinn_chest() in the database). */
export type DjinnPrize = { coins: number; relics: string[] };

/** "300 coins, 2 Fast Passes and a Shield" style list of a chest's contents. */
export function chestContents(p: DjinnPrize): string {
  const counts = new Map<string, number>();
  for (const r of p.relics) counts.set(r, (counts.get(r) ?? 0) + 1);
  const parts = [`${p.coins} coins`, ...[...counts].map(([r, n]) => {
    const relic = RELICS[r as RelicId];
    const name = relic ? `${RELIC_ICON[r as RelicId]} ${relic.name}` : r;
    return n > 1 ? `${n} × ${name}` : name;
  })];
  return parts.length > 1 ? `${parts.slice(0, -1).join(", ")} and ${parts[parts.length - 1]}` : parts[0];
}

/** The Djinn's treasure for a Wager: a chest (with what's inside) or, for a Wager made before chests, its Wonder. */
export function djinnTreasure(id: string, prize: DjinnPrize | null | undefined): WonderInfo & { chest: boolean } {
  if (id !== "djinn_chest") return { ...wonderOf(id), chest: false };
  if (!prize) return { ...DJINN_CHEST, chest: true };
  return {
    ...DJINN_CHEST,
    chest: true,
    effect: `Inside: ${chestContents(prize)}. Relics that help only you, no one else.`,
    boast: `a chest of ${prize.coins} coins and ${prize.relics.length} relics`,
  };
}
