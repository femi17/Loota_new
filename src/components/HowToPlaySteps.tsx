import type { ReactNode } from "react";
import { ChestArt } from "@/components/ChestArt";
import { HunterFigure } from "@/components/HunterFigure";
import { CLOTHES_ROWS, DEFAULT_LOOK, type AvatarLook } from "@/lib/avatar";

/**
 * How to play in pictures (owner, 19 Dec 2026: "people don't like to read… make it graphics, they see what they are expected
 * to do"). Six drawn scenes, a few words each. Nothing in here names a hunt, a city or a prize, so it fits every hunt as it
 * is ("one rule fit all, so we dont have to start drafting when there is a new hunt").
 */

const ME: AvatarLook = DEFAULT_LOOK;
const RIVAL: AvatarLook = { ...DEFAULT_LOOK, skin: "#C68642", hair: "braids", topColour: CLOTHES_ROWS[0][2]?.color ?? "#D93B3B", bottomsColour: "#2B4C7E" };

/** A hunter standing inside a scene, feet at (x, y). */
function Hunter({ x, y, w = 30, look = ME }: { x: number; y: number; w?: number; look?: AvatarLook }) {
  const h = (w * 66) / 40;
  return (
    <g transform={`translate(${x - w / 2} ${y - h + 2})`}>
      <ellipse cx={w / 2} cy={h - 2} rx={w * 0.42} ry={w * 0.13} fill="#000" opacity="0.25" />
      <HunterFigure look={look} width={w} />
    </g>
  );
}

function Chest({ x, y, size = 70, open = false }: { x: number; y: number; size?: number; open?: boolean }) {
  return (
    <g transform={`translate(${x - size / 2} ${y - (size * 100) / 120})`}>
      <ChestArt size={size} open={open} />
    </g>
  );
}

function Key({ x, y, s = 1, dim = false }: { x: number; y: number; s?: number; dim?: boolean }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s}) rotate(-35)`} opacity={dim ? 0.28 : 1}>
      <circle cx="0" cy="0" r="7" fill="none" stroke={dim ? "#a9b2c6" : "#F4B41A"} strokeWidth="4" />
      <rect x="6" y="-2" width="20" height="4" rx="2" fill={dim ? "#a9b2c6" : "#F4B41A"} />
      <rect x="19" y="1" width="3.5" height="7" rx="1" fill={dim ? "#a9b2c6" : "#F4B41A"} />
      <rect x="24" y="1" width="3" height="5" rx="1" fill={dim ? "#a9b2c6" : "#F4B41A"} />
    </g>
  );
}

/** 1. Join, free, and wait for the countdown. */
function JoinScene() {
  return (
    <>
      <rect width="320" height="200" fill="#182033" />
      {/* A phone with the hunt's card */}
      <g transform="translate(96 14)">
        <rect width="128" height="176" rx="18" fill="#05070c" />
        <rect x="6" y="6" width="116" height="164" rx="13" fill="#0f1420" />
        <rect x="14" y="16" width="100" height="58" rx="8" fill="#29324a" />
        <path d="M14 58 L40 38 L58 52 L78 32 L114 60 L114 66 Q114 74 106 74 L22 74 Q14 74 14 66 Z" fill="#1E9E62" opacity="0.8" />
        <circle cx="96" cy="30" r="7" fill="#F4B41A" />
        {/* FREE ribbon */}
        <g transform="translate(114 16) rotate(45)">
          <rect x="-8" y="2" width="40" height="9" fill="#1E9E62" />
          <text x="12" y="9.2" textAnchor="middle" fontSize="7" fontWeight="800" fill="#fff" letterSpacing="1">FREE</text>
        </g>
        <rect x="14" y="82" width="70" height="7" rx="3.5" fill="#f4f1ea" opacity="0.85" />
        <rect x="14" y="94" width="48" height="5" rx="2.5" fill="#a9b2c6" opacity="0.6" />
        {/* The countdown */}
        <g transform="translate(14 106)">
          {["02", "14", "37"].map((n, i) => (
            <g key={n} transform={`translate(${i * 34} 0)`}>
              <rect width="30" height="22" rx="5" fill="#182033" stroke="#29324a" />
              <text x="15" y="15.5" textAnchor="middle" fontSize="11" fontWeight="800" fill="#F4B41A">{n}</text>
            </g>
          ))}
        </g>
        {/* Join */}
        <rect x="14" y="138" width="100" height="24" rx="8" fill="#F4B41A" />
        <text x="58" y="154" textAnchor="middle" fontSize="11" fontWeight="800" fill="#0f1420">Join the hunt</text>
        {/* The finger pressing it */}
        <circle className="loota-ripple" cx="108" cy="156" r="9" fill="#f4f1ea" opacity="0.5" style={{ transformOrigin: "108px 156px" }} />
        <circle className="loota-press" cx="108" cy="156" r="7" fill="#f4f1ea" stroke="#0f1420" strokeWidth="2" style={{ transformOrigin: "108px 156px" }} />
      </g>
      <Hunter x={56} y={186} w={40} />
      <text x="262" y="70" textAnchor="middle" fontSize="34">⏳</text>
      <text x="262" y="100" textAnchor="middle" fontSize="11" fontWeight="700" fill="#a9b2c6">opens soon</text>
    </>
  );
}

/** 2. Read the scroll's riddle: one real place. */
function RiddleScene() {
  return (
    <>
      <rect width="320" height="200" fill="#182033" />
      {/* The scroll */}
      <g transform="translate(70 22)">
        <rect x="8" y="8" width="164" height="140" fill="#F1DFB4" />
        <rect x="0" y="0" width="180" height="16" rx="8" fill="#C9A66B" />
        <rect x="0" y="140" width="180" height="16" rx="8" fill="#C9A66B" />
        {[36, 52, 68, 84, 100].map((y, i) => (
          <rect key={y} x="26" y={y} width={i === 4 ? 80 : 128} height="6" rx="3" fill="#6b5a3e" opacity="0.55" />
        ))}
        <rect x="26" y="116" width="96" height="9" rx="4.5" fill="#F4B41A" opacity="0.7" />
      </g>
      {/* The real place it points to */}
      <g transform="translate(262 92)">
        <circle r="30" fill="#0f1420" stroke="#F4B41A" strokeWidth="3" />
        <text y="-2" textAnchor="middle" fontSize="26">📍</text>
        <text y="20" textAnchor="middle" fontSize="9" fontWeight="800" fill="#F4B41A">1 place</text>
      </g>
      <path className="loota-route" d="M200 140 Q232 140 244 118" stroke="#F4B41A" strokeWidth="4" strokeLinecap="round" fill="none" />
      <text x="40" y="70" textAnchor="middle" fontSize="40" fontWeight="900" fill="#F4B41A">?</text>
      <Hunter x={40} y={188} w={38} />
    </>
  );
}

/** 3. Travel there on the map: walk, ride, bus or fly. */
function TravelScene() {
  return (
    <>
      <rect width="320" height="200" fill="#E8E2D2" />
      {/* Map: blocks, roads, a river */}
      <path d="M-10 150 Q80 120 160 150 T330 140" stroke="#9CC3E6" strokeWidth="16" fill="none" />
      <g stroke="#fff" strokeWidth="10" strokeLinecap="round">
        <path d="M0 60 H320" />
        <path d="M110 0 V200" />
        <path d="M230 0 V200" />
      </g>
      <g fill="#D4CDB9">
        <rect x="12" y="10" width="80" height="38" rx="4" />
        <rect x="128" y="10" width="86" height="38" rx="4" />
        <rect x="246" y="10" width="64" height="38" rx="4" />
        <rect x="128" y="74" width="86" height="40" rx="4" />
      </g>
      <rect x="12" y="74" width="80" height="40" rx="6" fill="#B9DCA8" />
      {/* The route marching to the pin */}
      <path className="loota-route" d="M40 176 Q60 120 110 100 T230 60 Q260 50 270 40" stroke="#F4B41A" strokeWidth="6" strokeLinecap="round" fill="none" />
      <g transform="translate(272 38)">
        <path d="M0 0 C-12 -14 -12 -30 0 -32 C12 -30 12 -14 0 0 Z" fill="#D93B3B" stroke="#7a1d1d" strokeWidth="1.5" />
        <circle cy="-21" r="4.5" fill="#fff" />
      </g>
      <Hunter x={40} y={190} w={34} />
      {/* Ways to travel */}
      <g transform="translate(150 162)">
        <rect x="-8" y="-20" width="166" height="40" rx="12" fill="#0f1420" opacity="0.92" />
        {["🚶", "🚲", "🛵", "🚕", "🚌", "✈️"].map((e, i) => (
          <text key={e} x={i * 26 + 8} y="7" fontSize="19" textAnchor="middle">{e}</text>
        ))}
      </g>
      {/* Energy and coins */}
      <g transform="translate(150 98)">
        <rect width="66" height="24" rx="12" fill="#0f1420" opacity="0.92" />
        <text x="11" y="16.5" fontSize="12" textAnchor="middle">⚡</text>
        <rect x="20" y="9" width="38" height="6" rx="3" fill="#29324a" />
        <rect x="20" y="9" width="27" height="6" rx="3" fill="#1E9E62" />
      </g>
      <g transform="translate(240 98)">
        <rect width="62" height="24" rx="12" fill="#0f1420" opacity="0.92" />
        <circle cx="13" cy="12" r="6" fill="none" stroke="#F4B41A" strokeWidth="2.5" />
        <text x="40" y="16.5" fontSize="11" fontWeight="800" textAnchor="middle" fill="#f4f1ea">500</text>
      </g>
    </>
  );
}

/** A little house in the key's street. */
function House({ x, y, wall, roof, sign }: { x: number; y: number; wall: string; roof: string; sign?: ReactNode }) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <rect x="0" y="22" width="56" height="44" fill={wall} stroke="#0f1420" strokeOpacity="0.25" />
      <path d="M-5 24 L28 0 L61 24 Z" fill={roof} />
      <rect x="21" y="40" width="14" height="26" rx="2" fill="#5C3A1A" />
      {sign}
    </g>
  );
}

/** 4. In the key's street: search the right building, or dig the right spot; traps and empty houses. */
function SpotScene() {
  return (
    <>
      <rect width="320" height="200" fill="#C9B48A" />
      <rect y="132" width="320" height="68" fill="#B39C6E" />
      <House x={18} y={52} wall="#E9DCC0" roof="#8A4B2B" sign={<text x="28" y="-8" textAnchor="middle" fontSize="20">⚠️</text>} />
      <House x={98} y={52} wall="#F1E6CF" roof="#2B6E59" sign={<text x="28" y="-8" textAnchor="middle" fontSize="20">🕸️</text>} />
      <House x={178} y={52} wall="#F4E7C4" roof="#B8860B" sign={
        <>
          <g opacity="0.55"><circle className="loota-chest-glow" cx="28" cy="44" r="32" fill="#FFE08A" /></g>
          <text x="28" y="-8" textAnchor="middle" fontSize="20">✅</text>
        </>
      } />
      {/* A dig spot with the detector singing */}
      <g transform="translate(280 156)">
        {/* The detector's rings, under the mound */}
        <circle className="loota-ripple" r="16" fill="none" stroke="#F4B41A" strokeWidth="3" style={{ transformOrigin: "0 0" }} />
        <circle className="loota-ripple" r="16" fill="none" stroke="#F4B41A" strokeWidth="3" style={{ transformOrigin: "0 0", animationDelay: "0.8s" }} />
        {/* The mound and an X */}
        <ellipse rx="26" ry="9" fill="#7A5A34" />
        <path d="M-8 -4 L8 4 M8 -4 L-8 4" stroke="#D93B3B" strokeWidth="3.5" strokeLinecap="round" />
        {/* A spade stuck in it */}
        <g transform="translate(14 -4) rotate(18)">
          <rect x="-2" y="-46" width="4" height="34" rx="2" fill="#8A5A2B" />
          <rect x="-8" y="-50" width="16" height="5" rx="2.5" fill="#8A5A2B" />
          <path d="M-8 -14 L8 -14 L8 -2 Q0 8 -8 -2 Z" fill="#c7ccd6" stroke="#5f6675" strokeWidth="1.5" />
        </g>
        <text x="-14" y="-20" textAnchor="middle" fontSize="11" fontWeight="900" fill="#0f1420">DIG</text>
      </g>
      <path className="loota-route" d="M60 186 Q140 170 206 138" stroke="#F4B41A" strokeWidth="5" strokeLinecap="round" fill="none" />
      <Hunter x={48} y={194} w={32} />
    </>
  );
}

/** 5. Beat the puzzle at the chest before the clock runs out. */
function ChestScene() {
  const tiles = ["#F4B41A", "#29324a", "#1E9E62", "#29324a", "#D93B3B", "#29324a", "#29324a", "#2B6EB5", "#F4B41A"];
  return (
    <>
      <rect width="320" height="200" fill="#182033" />
      <Chest x={78} y={150} size={110} />
      {/* The puzzle */}
      <g transform="translate(168 40)">
        <rect x="-10" y="-10" width="124" height="124" rx="14" fill="#0f1420" stroke="#29324a" />
        {tiles.map((c, i) => (
          <rect key={i} x={(i % 3) * 36} y={Math.floor(i / 3) * 36} width="32" height="32" rx="6" fill={c} />
        ))}
        <circle className="loota-press" cx="52" cy="52" r="8" fill="#f4f1ea" stroke="#0f1420" strokeWidth="2" style={{ transformOrigin: "52px 52px" }} />
      </g>
      {/* The clock */}
      <g transform="translate(290 34)">
        <circle r="20" fill="#0f1420" stroke="#29324a" strokeWidth="4" />
        <circle r="20" fill="none" stroke="#D93B3B" strokeWidth="4" strokeDasharray="126" strokeDashoffset="40" transform="rotate(-90)" strokeLinecap="round" />
        <text y="5" textAnchor="middle" fontSize="13" fontWeight="800" fill="#f4f1ea">45</text>
      </g>
      <Hunter x={24} y={190} w={30} look={RIVAL} />
    </>
  );
}

/** 6. Every key, first: the prize. */
function WinScene() {
  return (
    <>
      <rect width="320" height="200" fill="#182033" />
      <g opacity="0.3"><circle className="loota-chest-glow" cx="160" cy="88" r="70" fill="#F4B41A" /></g>
      <text x="160" y="112" textAnchor="middle" fontSize="70">🏆</text>
      <Hunter x={250} y={180} w={40} />
      <text x="250" y="96" textAnchor="middle" fontSize="22">🎉</text>
      <Hunter x={70} y={180} w={30} look={RIVAL} />
      <text x="70" y="110" textAnchor="middle" fontSize="16">😮</text>
      {/* Every key collected */}
      <g transform="translate(90 150)">
        <rect x="-14" y="-18" width="168" height="36" rx="18" fill="#0f1420" stroke="#F4B41A" strokeWidth="2" />
        {[0, 1, 2, 3, 4].map((i) => (
          <Key key={i} x={i * 30 + 2} y={4} s={0.62} />
        ))}
      </g>
    </>
  );
}

const STEPS: { title: string; line: string; scene: ReactNode; alt: string }[] = [
  { title: "Join, free", line: "Tap Join and wait for the countdown.", scene: <JoinScene />, alt: "A phone showing the hunt's card with a FREE ribbon, a countdown and a finger pressing Join the hunt" },
  { title: "Read the riddle", line: "Each riddle hides one real place.", scene: <RiddleScene />, alt: "A scroll with a riddle pointing to one place on the map" },
  { title: "Travel there", line: "Walk, ride, take a bus or fly, on the real map.", scene: <TravelScene />, alt: "A hunter on a map with a route to a red pin; walk, bike, okada, taxi, bus and plane; energy and coins" },
  { title: "Find the spot", line: "Search the right house or dig. Dodge the traps.", scene: <SpotScene />, alt: "A small street: a trap house, an empty house, the right house glowing, and a dig spot where the detector beeps" },
  { title: "Open the chest", line: "Beat the puzzle in time, or be thrown 2 km away.", scene: <ChestScene />, alt: "A glowing chest beside a puzzle grid and a timer" },
  { title: "Get every key, win", line: "The first to collect every key wins the prize.", scene: <WinScene />, alt: "A trophy above a row of collected keys, the winner cheering" },
];

export function HowToPlaySteps() {
  return (
    <ol className="grid grid-cols-1 gap-5 sm:grid-cols-2">
      {STEPS.map((s, i) => (
        <li key={s.title} className="overflow-hidden rounded-3xl bg-ink-2 ring-1 ring-line/60">
          <svg viewBox="0 0 320 200" className="block h-auto w-full" role="img" aria-label={s.alt}>
            {s.scene}
          </svg>
          <div className="flex items-center gap-3 p-4">
            <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-gold font-display text-lg font-extrabold text-ink" aria-hidden="true">
              {i + 1}
            </span>
            <span className="flex min-w-0 flex-col">
              <b className="font-display text-xl font-extrabold leading-tight">{s.title}</b>
              <span className="text-paper/80">{s.line}</span>
            </span>
          </div>
        </li>
      ))}
    </ol>
  );
}

/** Small picture tiles: one idea each, a few words. */
export function IconTiles({ items }: { items: { icon: string; text: string }[] }) {
  return (
    <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3">
      {items.map((t) => (
        <li key={t.text} className="flex flex-col items-center gap-2 rounded-2xl bg-ink-2 p-4 text-center ring-1 ring-line/60">
          <span className="text-4xl" aria-hidden="true">{t.icon}</span>
          <span className="text-sm font-bold leading-snug">{t.text}</span>
        </li>
      ))}
    </ul>
  );
}
