/**
 * A hunter's look. Every part is picked from a fixed palette so the 2D figure and the three.js avatar can both draw it
 * (owner, 4 Dec 2026: "even if we have 1m players, they can never look alike"): 16 skin tones × 5 hair styles ×
 * 16 hair colours × 3 tops × 56 top colours × 56 trouser colours × 4 extras ≈ 48 million looks, each colour clearly
 * different from its neighbours, and the database refuses a look another hunter already wears (profiles.look_key).
 */
export type AvatarLook = {
  skin: string;
  hair: HairStyle;
  hairColour: string;
  top: TopStyle;
  topColour: string;
  bottomsColour: string;
  extra: Extra;
};

export type HairStyle = "short" | "afro" | "braids" | "bun" | "bald";
export type TopStyle = "tee" | "hoodie" | "jersey";
export type Extra = "none" | "cap" | "glasses" | "headphones";

export type Swatch = { color: string; label: string };
type Choice<T extends string> = { id: T; label: string };

/** An HSL colour as #rrggbb. */
function hsl(h: number, sat: number, light: number) {
  const s1 = sat / 100;
  const l1 = light / 100;
  const k = (n: number) => (n + h / 30) % 12;
  const a = s1 * Math.min(l1, 1 - l1);
  const f = (n: number) => Math.round(255 * (l1 - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)))));
  return `#${[f(0), f(8), f(4)].map((v) => v.toString(16).padStart(2, "0")).join("")}`.toUpperCase();
}

/** Halfway between two colours. */
function between(x: string, y: string) {
  const n = (c: string, i: number) => parseInt(c.slice(1 + i * 2, 3 + i * 2), 16);
  return `#${[0, 1, 2].map((i) => Math.round((n(x, i) + n(y, i)) / 2).toString(16).padStart(2, "0")).join("")}`.toUpperCase();
}

/** Eight skin tones and the seven halfway between them, light to deep, and a deepest. */
const SKIN_ANCHORS = ["#FCD9B8", "#F1C27D", "#E0AC69", "#C68642", "#A86B3C", "#8D5524", "#6B3E1F", "#4A2A14"];
export const SKIN_TONES: readonly Swatch[] = [
  ...SKIN_ANCHORS.flatMap((c, i) => (i < SKIN_ANCHORS.length - 1 ? [c, between(c, SKIN_ANCHORS[i + 1])] : [c])),
  "#36200F",
].map((color, i) => ({ color, label: `Skin tone ${i + 1} of 16` }));

export const HAIR_STYLES: readonly Choice<HairStyle>[] = [
  { id: "short", label: "Short" },
  { id: "afro", label: "Afro" },
  { id: "braids", label: "Braids" },
  { id: "bun", label: "Bun" },
  { id: "bald", label: "Bald" },
];

export const HAIR_COLOURS: readonly Swatch[] = [
  { color: "#1B120C", label: "Black" },
  { color: "#2A1E17", label: "Soft black" },
  { color: "#3B2416", label: "Dark brown" },
  { color: "#6A4024", label: "Brown" },
  { color: "#8B5A2B", label: "Light brown" },
  { color: "#7A2E1A", label: "Auburn" },
  { color: "#A34A28", label: "Red" },
  { color: "#C8642B", label: "Ginger" },
  { color: "#A8844E", label: "Dark blonde" },
  { color: "#D9B26F", label: "Blonde" },
  { color: "#E8E0C8", label: "Platinum" },
  { color: "#9A9A9A", label: "Grey" },
  { color: "#2F6FEB", label: "Blue" },
  { color: "#E85D9E", label: "Pink" },
  { color: "#7C4DCC", label: "Purple" },
  { color: "#1E9E62", label: "Green" },
];

export const TOP_STYLES: readonly Choice<TopStyle>[] = [
  { id: "tee", label: "T-shirt" },
  { id: "hoodie", label: "Hoodie" },
  { id: "jersey", label: "Jersey" },
];

/** Twelve colours, each in four shades (light, bright, deep, dark), and eight neutrals: 56 clothes colours. */
const HUES: readonly [number, string][] = [
  [0, "Red"], [24, "Orange"], [40, "Amber"], [54, "Yellow"], [88, "Lime"], [135, "Green"],
  [168, "Teal"], [192, "Cyan"], [210, "Sky"], [228, "Blue"], [268, "Violet"], [322, "Pink"],
];
const SHADES: readonly [string, number, number][] = [
  ["Light", 70, 78],
  ["Bright", 75, 55],
  ["Deep", 70, 38],
  ["Dark", 55, 24],
];
const NEUTRALS: readonly Swatch[] = [
  { color: "#F7F5F0", label: "White" },
  { color: "#E8E0CC", label: "Cream" },
  { color: "#BDBDBD", label: "Light grey" },
  { color: "#7D7D7D", label: "Grey" },
  { color: "#3D3D3D", label: "Charcoal" },
  { color: "#141414", label: "Black" },
  { color: "#B59B6A", label: "Khaki" },
  { color: "#6B4A2F", label: "Brown" },
];
/** The clothes colours by shade row (for the picker's grid), then the neutrals. */
export const CLOTHES_ROWS: readonly (readonly Swatch[])[] = [
  ...SHADES.map(([shade, sat, light]) => HUES.map(([h, name]) => ({ color: hsl(h, sat, light), label: `${shade} ${name.toLowerCase()}` }))),
  NEUTRALS,
];
const CLOTHES: readonly Swatch[] = CLOTHES_ROWS.flat();

/** Colours from before 4 Dec 2026: still valid for looks saved with them. */
const OLD_TOPS = ["#2F6FEB", "#E5484D", "#1E9E62", "#F4B41A", "#7C4DCC", "#F4F1EA", "#222831", "#F07A28", "#E85D9E", "#13A3A3", "#1E3A6E", "#7A2232"];
const OLD_BOTTOMS = ["#333A4A", "#3B5B8C", "#1A1A1A", "#B59B6A", "#5B6B3A", "#E8E4DA", "#6B4A2F", "#8C2F2F"];

export const TOP_COLOURS: readonly Swatch[] = CLOTHES;
export const BOTTOMS_COLOURS: readonly Swatch[] = CLOTHES;

export const EXTRAS: readonly Choice<Extra>[] = [
  { id: "none", label: "None" },
  { id: "cap", label: "Cap" },
  { id: "glasses", label: "Glasses" },
  { id: "headphones", label: "Headphones" },
];

export const DEFAULT_LOOK: AvatarLook = {
  skin: "#8D5524",
  hair: "short",
  hairColour: "#1B120C",
  top: "tee",
  topColour: CLOTHES_ROWS[1][9].color,
  bottomsColour: "#3D3D3D",
  extra: "none",
};

const hasColour = (list: readonly Swatch[], v: unknown, old: readonly string[] = []) => list.some((s) => s.color === v) || old.includes(v as string);
const hasId = <T extends string>(list: readonly Choice<T>[], v: unknown): v is T => list.some((c) => c.id === v);

/** Accept only looks built from the palettes above. */
export function isValidLook(look: unknown): look is AvatarLook {
  if (!look || typeof look !== "object") return false;
  const l = look as Record<string, unknown>;
  return (
    hasColour(SKIN_TONES, l.skin) &&
    hasId(HAIR_STYLES, l.hair) &&
    hasColour(HAIR_COLOURS, l.hairColour) &&
    hasId(TOP_STYLES, l.top) &&
    hasColour(TOP_COLOURS, l.topColour, OLD_TOPS) &&
    hasColour(BOTTOMS_COLOURS, l.bottomsColour, OLD_BOTTOMS) &&
    hasId(EXTRAS, l.extra)
  );
}

/** Read a stored look, filling gaps (older profiles stored only skin + shirt). */
export function normalizeLook(raw: unknown): AvatarLook {
  const r = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const look: AvatarLook = {
    skin: hasColour(SKIN_TONES, r.skin) ? (r.skin as string) : DEFAULT_LOOK.skin,
    hair: hasId(HAIR_STYLES, r.hair) ? r.hair : DEFAULT_LOOK.hair,
    hairColour: hasColour(HAIR_COLOURS, r.hairColour) ? (r.hairColour as string) : DEFAULT_LOOK.hairColour,
    top: hasId(TOP_STYLES, r.top) ? r.top : DEFAULT_LOOK.top,
    topColour: hasColour(TOP_COLOURS, r.topColour, OLD_TOPS)
      ? (r.topColour as string)
      : hasColour(TOP_COLOURS, r.shirt, OLD_TOPS)
        ? (r.shirt as string)
        : DEFAULT_LOOK.topColour,
    bottomsColour: hasColour(BOTTOMS_COLOURS, r.bottomsColour, OLD_BOTTOMS) ? (r.bottomsColour as string) : DEFAULT_LOOK.bottomsColour,
    extra: hasId(EXTRAS, r.extra) ? r.extra : DEFAULT_LOOK.extra,
  };
  return look;
}

/** A look's fingerprint, as the database works it out (profiles_look_key): no two hunters may share one. The hair
 * colour doesn't count when bald (it doesn't show). */
export function lookKey(l: AvatarLook) {
  return [l.skin, l.hair, l.hair === "bald" ? "-" : l.hairColour, l.top, l.topColour, l.bottomsColour, l.extra].join("|").toLowerCase();
}

/** Pick a look from a sequence of numbers in [0, 1). */
function lookFrom(next: () => number): AvatarLook {
  const pick = <T,>(list: readonly T[]) => list[Math.floor(next() * list.length)];
  return {
    skin: pick(SKIN_TONES).color,
    hair: pick(HAIR_STYLES).id,
    hairColour: pick(HAIR_COLOURS).color,
    top: pick(TOP_STYLES).id,
    topColour: pick(TOP_COLOURS).color,
    bottomsColour: pick(BOTTOMS_COLOURS).color,
    // Extras are less common so starting looks stay simple.
    extra: next() < 0.6 ? "none" : pick(EXTRAS.slice(1)).id,
  };
}

/** A random look, for the "Surprise me" button. */
export function randomLook(): AvatarLook {
  return lookFrom(Math.random);
}

/** A stable starting look derived from a player's id, so new hunters don't all start identical. */
export function lookForId(id: string): AvatarLook {
  let seed = 0;
  for (let i = 0; i < id.length; i++) seed = (Math.imul(seed, 31) + id.charCodeAt(i)) | 0;
  return lookFrom(() => {
    seed = (Math.imul(seed, 1664525) + 1013904223) | 0;
    return (seed >>> 0) / 4294967296;
  });
}

/** A Mama's, Iya's or Aunty's head-wrap colour, from her name (none for men). */
export function keeperWrap(name: string): string | undefined {
  if (!/^(Mama|Iya|Aunty|Madam)(\s|$)/.test(name)) return undefined;
  const colours = ["#E85D9E", "#F07A28", "#7C4DCC", "#13A3A3", "#F4B41A"];
  return colours[name.length % colours.length];
}

/** A shopkeeper's look, from their name: always the same for the same keeper. Mamas, Iyas and Aunties wear braids or a bun; Babas and Alhajis are grey. */
export function keeperLook(name: string): AvatarLook {
  const look = lookForId(`keeper:${name}`);
  const woman = /^(Mama|Iya|Aunty|Madam)(\s|$)/.test(name);
  const elder = /^(Baba|Alhaji)(\s|$)/.test(name);
  const deep = SKIN_TONES.slice(7);
  return {
    ...look,
    skin: deep[name.length % deep.length].color,
    hair: woman ? (look.hair === "bun" ? "bun" : "braids") : look.hair === "braids" || look.hair === "bun" ? "short" : look.hair,
    hairColour: elder ? "#9A9A9A" : "#1B120C",
    top: "tee",
    extra: woman ? "none" : elder ? "cap" : look.extra === "headphones" ? "none" : look.extra,
  };
}
