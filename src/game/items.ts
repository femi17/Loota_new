/** Things found while roaming (design doc 7 and 9). Shared by the map, the server and the inventory. */

export type ItemKind = "coins" | "cache" | "intel" | "relic";

export type RelicId =
  | "rain_charm"
  | "shield"
  | "radar"
  | "fast_pass"
  | "second_wind"
  | "jerry_can"
  | "lockdown_orb"
  | "tracker"
  | "swift_sandals"
  | "sands_of_time"
  | "owl_feather"
  | "home_feather";

export const RELICS: Record<RelicId, { name: string; colour: string; effect: string; rarity: "Common" | "Rare" | "Legendary" }> = {
  shield: { name: "Shield", colour: "#3DD68C", effect: "Blocks one rain or storm (someone's Rain Charm or real weather) that would slow you. Works by itself.", rarity: "Common" },
  second_wind: { name: "Second Wind", colour: "#FF8A3D", effect: "Restores 50 energy.", rarity: "Common" },
  jerry_can: { name: "Jerry Can", colour: "#E5484D", effect: "A full jerry can: a motorbike or car's tank to 65%, even one that ran dry at the roadside (stand beside it).", rarity: "Common" },
  // Rain Charm, Tracker and Lockdown Orb touch other players: since 20 Dec 2026 they only fall from supply drops in a hunt.
  rain_charm: { name: "Rain Charm", colour: "#8FC7E8", effect: "Rain over 5 km for 10 minutes. Slows walkers and bikes.", rarity: "Legendary" },
  radar: { name: "Radar", colour: "#F4B41A", effect: "Points to the nearest relic for 5 minutes.", rarity: "Rare" },
  // Help only the one who uses them (owner, 20 Dec 2026: "minor items that benefits the player directly")
  swift_sandals: { name: "Swift Sandals", colour: "#5BC0EB", effect: "Walk 50% faster for 10 minutes.", rarity: "Rare" },
  sands_of_time: { name: "Sands of Time", colour: "#E9C46A", effect: "Your next puzzle (a key, a quarter, the Djinn or a supply drop; not a duel) gets 30 extra seconds.", rarity: "Common" },
  owl_feather: { name: "Owl Feather", colour: "#B08968", effect: "Your next grammar, Lost Vowels, flags, logos or acronyms puzzle: grammar and Lost Vowels give you an extra heart (one more miss before you fail); flags and logos show each answer's first letter and length, acronyms each word's first letter.", rarity: "Rare" },
  home_feather: { name: "Homeward Feather", colour: "#F1FAEE", effect: "Fly home in a blink, once. Free roam only (not during a hunt you've joined).", rarity: "Common" },
  fast_pass: { name: "Fast Pass", colour: "#C3A6FF", effect: "Skip the wait for one bus or train, or a plane's check-in queue.", rarity: "Rare" },
  // Showdowns (owner, 14 Nov 2026: "there as to be a relic, that shows people your location")
  tracker: { name: "Tracker", colour: "#FF4D6D", effect: "For 10 minutes in a hunt: which way and how far every key holder is (exactly, within 300 m). Get within 50 m and challenge them to a showdown for a key.", rarity: "Legendary" },
  lockdown_orb: {
    name: "Lockdown Orb",
    colour: "#9B5DE5",
    effect: "One in the world. Raises a 1 km dome over your current key area for 20 minutes: hunters outside can't get in unless they break it together. Not on the final key.",
    rarity: "Legendary",
  },
};

/** Each relic's picture (the inventory, the strike when one is used on others). */
export const RELIC_ICON: Record<RelicId, string> = {
  shield: "🛡️",
  second_wind: "💨",
  jerry_can: "⛽",
  rain_charm: "🌧️",
  radar: "📡",
  tracker: "🎯",
  fast_pass: "🎟️",
  lockdown_orb: "🔮",
  swift_sandals: "👟",
  sands_of_time: "⏳",
  owl_feather: "🦉",
  home_feather: "🪶",
};

/** How often each relic turns up on the map (weights): only those that help the finder alone (owner, 20 Dec 2026). */
export const RELIC_WEIGHTS: [RelicId, number][] = [
  ["shield", 30],
  ["second_wind", 25],
  ["jerry_can", 20],
  ["radar", 10],
  ["fast_pass", 10],
  ["swift_sandals", 10],
  ["sands_of_time", 10],
  ["owl_feather", 8],
  ["home_feather", 8],
];

/** A visible item as the server sends it. */
export type WorldItem = { id: string; kind: ItemKind; relic: RelicId | null; lng: number; lat: number };
export type Lead = { id: string; lng: number; lat: number };

/** Walk within this distance of an item to pick it up (the server allows 30 m). */
export const PICKUP_RADIUS_M = 12;

/** Squares of the world grid, 0.005° (about 550 m) on a side; must match cell_of() in the database. */
export const CELL_DEG = 0.005;
