// Flat storybook figures for "The King's Copy" pictures. Each figure is drawn with its feet at (0, 0), facing right.
export const C = {
  gold: "#F4B41A", goldHi: "#FFD25A", red: "#E23B3B", green: "#1f8a4c", greenDk: "#166b39", cream: "#fff8e8",
  ink: "#0d1322", hair: "#17100c", skinI: "#6b3e26", skinIdk: "#57311d", skinG: "#5b3420", skinH: "#f0c8a4",
  jeans: "#355c8c", jeansDk: "#29496f", cardigan: "#7a4a2a", cardiganDk: "#5f381f", suit: "#e9dcc0", suitDk: "#cdbb93",
  paper: "#f3e6c4", paperDk: "#dccb9f",
};

let seed = 7;
export const rng = (s) => { if (s !== undefined) seed = s; seed = (seed * 1664525 + 1013904223) % 4294967296; return seed / 4294967296; };

/** An arm hanging from a shoulder, swung by `deg` (0 = straight down, negative = forward/right, 180 = straight up). */
export function arm(x, y, deg, len, w, sleeve, hand, extra = "") {
  return `<g transform="translate(${x} ${y}) rotate(${deg})"><rect x="${-w / 2}" y="0" width="${w}" height="${len}" rx="${w / 2}" fill="${sleeve}"/><circle cx="0" cy="${len}" r="${w * 0.42}" fill="${hand}"/>${extra}</g>`;
}
/** Where an arm's hand ends up. */
export function handAt(x, y, deg, len) {
  const r = (deg * Math.PI) / 180;
  return [x - len * Math.sin(r), y + len * Math.cos(r)];
}

/** A bundle of envelopes tied with red ribbon, centred at (0, 0). `open` fans them out. */
export function bundle(open = false) {
  let s = "";
  const n = open ? 6 : 4;
  for (let i = 0; i < n; i++) {
    const dx = open ? (i - n / 2) * 16 : i * 3, dy = open ? -Math.abs(i - n / 2) * 4 : -i * 5, rot = open ? (i - n / 2) * 7 : i * 1.5;
    s += `<g transform="translate(${dx} ${dy}) rotate(${rot})"><rect x="-62" y="-40" width="124" height="80" rx="5" fill="${C.paper}" stroke="${C.paperDk}" stroke-width="2"/><path d="M-62,-40 L0,6 L62,-40" fill="none" stroke="${C.paperDk}" stroke-width="3"/></g>`;
  }
  if (!open) s += `<rect x="-6" y="-58" width="12" height="104" fill="${C.red}"/><rect x="-65" y="-6" width="130" height="12" fill="${C.red}"/><path d="M0,-6 C-30,-40 -44,-8 0,0 C44,-8 30,-40 0,-6" fill="${C.red}" stroke="#b72a2a" stroke-width="2"/>`;
  else s += `<path d="M-40,30 C-20,60 10,40 30,70" fill="none" stroke="${C.red}" stroke-width="9" stroke-linecap="round"/>`;
  return s;
}

/** Ifeoma: 24, braids with gold beads, green choir robe open over a white top and jeans, red scarf. */
export function ifeoma({ front = -10, back = 12, wind = 0, hold = "", mouth = "smile", braidWind = 0 } = {}) {
  const skin = C.skinI;
  let braids = "";
  for (let i = 0; i < 11; i++) {
    const x0 = -46 + i * 9.2, ex = x0 * 1.35 + braidWind, ey = -335 + (i % 3) * 14 - Math.abs(braidWind) * 0.4;
    braids += `<path d="M${x0},-560 Q${x0 * 1.25 + braidWind * 0.5},-450 ${ex},${ey}" fill="none" stroke="${C.hair}" stroke-width="10" stroke-linecap="round"/><circle cx="${ex}" cy="${ey}" r="6.5" fill="${C.gold}"/><circle cx="${(x0 + ex) / 2 + braidWind * 0.2}" cy="${(ey - 560) / 2 + 30}" r="4.5" fill="${C.goldHi}"/>`;
  }
  const [hx, hy] = handAt(60, -452, front, 205);
  const mouths = { smile: `<path d="M-14,-522 Q0,-508 14,-522" fill="none" stroke="#2a130a" stroke-width="4" stroke-linecap="round"/>`, open: `<ellipse cx="0" cy="-519" rx="11" ry="9" fill="#2a130a"/><path d="M-8,-524 L8,-524" stroke="#fff" stroke-width="3"/>`, firm: `<path d="M-12,-518 L12,-518" stroke="#2a130a" stroke-width="4" stroke-linecap="round"/>` };
  return `
  ${arm(-58, -452, back, 200, 44, C.greenDk, C.skinIdk)}
  ${braids}
  <path d="M-52,-280 L-6,-280 L-10,-18 L-46,-18 Z" fill="${C.jeansDk}"/><path d="M6,-280 L52,-280 L46,-18 L10,-18 Z" fill="${C.jeans}"/>
  <ellipse cx="-30" cy="-11" rx="32" ry="14" fill="#f4f1ea"/><ellipse cx="32" cy="-11" rx="32" ry="14" fill="#fff"/><path d="M-60,-4 L2,-4 M2,-4 L64,-4" stroke="#bcb6aa" stroke-width="4"/>
  <path d="M-56,-470 L56,-470 L54,-270 L-54,-270 Z" fill="#f6efe0"/>
  <path d="M-64,-470 L-26,-472 L-36,-118 L-108,-128 Z" fill="${C.green}"/><path d="M-26,-472 L-36,-118" stroke="${C.gold}" stroke-width="6"/>
  <path d="M64,-470 L26,-472 L36,-118 L108,-128 Z" fill="${C.green}"/><path d="M26,-472 L36,-118" stroke="${C.gold}" stroke-width="6"/>
  <path d="M-74,-430 Q-74,-478 -24,-482 L24,-482 Q74,-478 74,-430 Z" fill="${C.green}"/>
  ${[-1, 1].map((side) => [0, 1, 2].map((j) => { const x0 = side * (40 + j * 5), ex = side * (52 + j * 8) + braidWind * 0.6, ey = -400 + j * 18; return `<path d="M${x0},-555 Q${side * (58 + j * 6)},-480 ${ex},${ey}" fill="none" stroke="${C.hair}" stroke-width="10" stroke-linecap="round"/><circle cx="${ex}" cy="${ey}" r="6.5" fill="${C.gold}"/><circle cx="${side * (55 + j * 6) + braidWind * 0.3}" cy="${-470 + j * 9}" r="4.5" fill="${C.goldHi}"/>`; }).join("")).join("")}
  <rect x="-14" y="-508" width="28" height="44" fill="${skin}"/>
  <path d="M10,-468 Q${32 + wind},-420 ${22 + wind * 2},-372 L${44 + wind * 2},-376 Q${48 + wind},-428 28,-470 Z" fill="${C.red}"/>
  <ellipse cx="0" cy="-470" rx="34" ry="14" fill="${C.red}"/><ellipse cx="0" cy="-474" rx="22" ry="6" fill="#b72a2a"/>
  <circle cx="-46" cy="-545" r="10" fill="${skin}"/><circle cx="46" cy="-545" r="10" fill="${skin}"/>
  <circle cx="-47" cy="-528" r="5" fill="${C.gold}"/><circle cx="47" cy="-528" r="5" fill="${C.gold}"/>
  <ellipse cx="0" cy="-545" rx="45" ry="50" fill="${skin}"/>
  <path d="M-50,-548 Q-54,-604 0,-604 Q54,-604 50,-548 Q36,-582 0,-580 Q-36,-582 -50,-548 Z" fill="${C.hair}"/>
  <path d="M-30,-592 L-26,-604 M-10,-598 L-8,-605 M10,-598 L8,-605 M30,-592 L26,-604" stroke="#3a2a20" stroke-width="2"/>
  <ellipse cx="-16" cy="-548" rx="5.5" ry="7.5" fill="#1a0f08"/><ellipse cx="16" cy="-548" rx="5.5" ry="7.5" fill="#1a0f08"/>
  <circle cx="-14" cy="-551" r="2" fill="#fff"/><circle cx="18" cy="-551" r="2" fill="#fff"/>
  <path d="M-25,-562 Q-16,-568 -7,-563 M7,-563 Q16,-568 25,-562" fill="none" stroke="${C.hair}" stroke-width="3.5" stroke-linecap="round"/>
  <path d="M-3,-540 Q-6,-530 2,-530" fill="none" stroke="${C.skinIdk}" stroke-width="3" stroke-linecap="round"/>
  ${mouths[mouth]}
  <ellipse cx="-27" cy="-530" rx="8" ry="5" fill="#c2553f" opacity=".35"/><ellipse cx="27" cy="-530" rx="8" ry="5" fill="#c2553f" opacity=".35"/>
  ${arm(60, -452, front, 205, 44, C.green, skin)}
  ${hold ? `<g transform="translate(${hx} ${hy})">${hold}</g>` : ""}`;
}

/** Pa Gabriel, 88, seated on a stool: white beard, wire glasses, brown cardigan. */
export function gabriel({ front = -72, back = -62, hold = "" } = {}) {
  const skin = C.skinG;
  const [hx, hy] = handAt(66, -548, front, 205);
  return `
  <ellipse cx="0" cy="-6" rx="90" ry="12" fill="#000" opacity=".25"/>
  <path d="M-50,-300 L-58,-4 M50,-300 L58,-4 M-10,-300 L-14,-4" stroke="#5a3820" stroke-width="12" stroke-linecap="round"/>
  <ellipse cx="0" cy="-302" rx="78" ry="16" fill="#7a4a2a"/>
  ${arm(-28, -548, back, 210, 42, C.cardiganDk, "#4c2b1a")}
  <path d="M-40,-345 L70,-345 L70,-300 L-40,-300 Z" fill="#4b5263"/><rect x="58" y="-345" width="46" height="330" rx="18" fill="#4b5263"/>
  <path d="M-30,-330 L95,-330 L95,-292 L-30,-292 Z" fill="#5d6578"/><rect x="88" y="-330" width="46" height="318" rx="18" fill="#5d6578"/>
  <ellipse cx="122" cy="-12" rx="38" ry="14" fill="#2a1a12"/><ellipse cx="92" cy="-14" rx="34" ry="13" fill="#21140d"/>
  <path d="M-58,-310 L68,-310 L86,-560 Q20,-592 -44,-560 Z" fill="${C.cardigan}"/>
  <path d="M8,-582 L20,-318" stroke="${C.cardiganDk}" stroke-width="5"/>
  <circle cx="18" cy="-500" r="5" fill="#d9b98a"/><circle cx="18" cy="-450" r="5" fill="#d9b98a"/><circle cx="19" cy="-400" r="5" fill="#d9b98a"/>
  <path d="M-4,-584 L22,-536 L46,-584 Z" fill="#f4f1ea"/>
  <rect x="8" y="-606" width="28" height="30" fill="${skin}"/>
  <circle cx="-28" cy="-640" r="11" fill="${skin}"/>
  <ellipse cx="22" cy="-645" rx="48" ry="52" fill="${skin}"/>
  <path d="M-24,-660 Q-28,-690 -8,-696 M52,-696 Q72,-690 68,-660" fill="none" stroke="#efeae0" stroke-width="12" stroke-linecap="round"/>
  <path d="M-22,-640 Q-26,-590 22,-578 Q70,-590 66,-640 Q60,-610 22,-612 Q-16,-610 -22,-640 Z" fill="#f0ece4"/>
  <path d="M6,-622 Q22,-632 38,-622" fill="none" stroke="#f0ece4" stroke-width="8" stroke-linecap="round"/>
  <path d="M10,-608 Q22,-602 34,-608" fill="none" stroke="#3a1d10" stroke-width="3.5" stroke-linecap="round"/>
  <circle cx="5" cy="-652" r="14" fill="#ffffff" fill-opacity=".12" stroke="#d8d2c2" stroke-width="3"/><circle cx="41" cy="-652" r="14" fill="#ffffff" fill-opacity=".12" stroke="#d8d2c2" stroke-width="3"/><path d="M19,-653 L27,-653" stroke="#d8d2c2" stroke-width="3"/>
  <circle cx="7" cy="-651" r="4" fill="#1a0f08"/><circle cx="43" cy="-651" r="4" fill="#1a0f08"/>
  <path d="M-6,-672 Q5,-678 16,-672 M30,-672 Q41,-678 52,-672" fill="none" stroke="#efeae0" stroke-width="4.5" stroke-linecap="round"/>
  <path d="M22,-646 Q16,-630 26,-628" fill="none" stroke="#3f2214" stroke-width="3" stroke-linecap="round"/>
  ${arm(66, -548, front, 205, 44, C.cardigan, skin, `<circle cx="-6" cy="196" r="4" fill="#c64" opacity=".6"/><circle cx="8" cy="200" r="3.5" fill="#2f6fd0" opacity=".7"/>`)}
  ${hold ? `<g transform="translate(${hx} ${hy})">${hold}</g>` : ""}`;
}

/** Desmond Hale, 50s: cream linen suit, sunglasses pushed up, gold signet ring. */
export function hale({ front = 175, back = 8, hold = "" } = {}) {
  const skin = C.skinH;
  const [hx, hy] = handAt(58, -470, front, 200);
  return `
  ${arm(-56, -470, back, 205, 44, C.suitDk, "#e2b791")}
  <path d="M-48,-290 L-4,-290 L-8,-18 L-42,-18 Z" fill="${C.suitDk}"/><path d="M4,-290 L48,-290 L42,-18 L8,-18 Z" fill="${C.suit}"/>
  <ellipse cx="-26" cy="-10" rx="30" ry="12" fill="#5a3a22"/><ellipse cx="28" cy="-10" rx="30" ry="12" fill="#6b4626"/>
  <path d="M-62,-486 L62,-486 L66,-270 L-66,-270 Z" fill="${C.suit}"/>
  <path d="M-16,-486 L0,-430 L16,-486 Z" fill="#cfe1f2"/><path d="M-6,-470 L6,-470 L4,-380 L0,-370 L-4,-380 Z" fill="#7a1f2a"/>
  <path d="M-30,-488 L0,-420 L-8,-330 M30,-488 L0,-420" fill="none" stroke="${C.suitDk}" stroke-width="5"/>
  <rect x="-13" y="-520" width="26" height="40" fill="${skin}"/>
  <ellipse cx="0" cy="-560" rx="44" ry="50" fill="${skin}"/>
  <path d="M-46,-566 Q-48,-616 0,-614 Q46,-616 46,-566 Q30,-596 0,-594 Q-30,-596 -46,-566 Z" fill="#6b4a30"/>
  <rect x="-40" y="-606" width="34" height="16" rx="7" fill="#111"/><rect x="6" y="-606" width="34" height="16" rx="7" fill="#111"/><path d="M-6,-598 L6,-598" stroke="#111" stroke-width="4"/>
  <ellipse cx="-15" cy="-560" rx="5" ry="6.5" fill="#1a0f08"/><ellipse cx="15" cy="-560" rx="5" ry="6.5" fill="#1a0f08"/>
  <path d="M-24,-574 Q-15,-570 -6,-572 M6,-572 Q15,-570 24,-574" fill="none" stroke="#5a3a22" stroke-width="3.5" stroke-linecap="round"/>
  <path d="M-2,-552 Q-4,-540 4,-540" fill="none" stroke="#c79a76" stroke-width="3" stroke-linecap="round"/>
  <path d="M-14,-526 Q2,-534 16,-526" fill="none" stroke="#7a3d2a" stroke-width="4" stroke-linecap="round"/>
  ${arm(58, -470, front, 200, 44, C.suit, skin, `<circle cx="10" cy="192" r="6" fill="${C.gold}"/>`)}
  ${hold ? `<g transform="translate(${hx} ${hy})">${hold}</g>` : ""}`;
}

/** The forged royal letter with its red wax seal, centred at (0, 0). Squiggles, never letters. */
export function letter() {
  let lines = "";
  for (let i = 0; i < 6; i++) lines += `<path d="M-60,${-62 + i * 18} q10,-6 20,0 t20,0 t20,0 t20,0 t20,0 t${i === 5 ? 0 : 20},0" fill="none" stroke="#8a7a5a" stroke-width="3"/>`;
  return `<g transform="rotate(-6)"><rect x="-80" y="-100" width="160" height="200" rx="4" fill="#f6ecd0" stroke="#c9b27a" stroke-width="3"/>${lines}<circle cx="30" cy="62" r="22" fill="#b3201f"/><circle cx="30" cy="62" r="13" fill="none" stroke="#7f1414" stroke-width="3"/><path d="M14,82 L6,104 L20,96 L28,108 L30,84" fill="#b3201f"/></g>`;
}

/** A string of Christmas lights swagging across the top of a w-wide picture. */
export function lights(w, y = 30, sag = 46, span = 320, s0 = 11) {
  rng(s0);
  const cols = [C.red, C.gold, C.green, "#fff8e8", "#4aa3ff"];
  let wire = "", bulbs = "";
  for (let x = -40; x < w + 40; x += span) {
    wire += `<path d="M${x},${y} Q${x + span / 2},${y + sag * 2} ${x + span},${y}" fill="none" stroke="#1a1a1a" stroke-width="3"/>`;
    for (let t = 0.1; t < 1; t += 0.2) {
      const bx = x + span * t, by = y + sag * 2 * 2 * t * (1 - t) + 14, c = cols[Math.floor(rng() * cols.length)];
      bulbs += `<circle cx="${bx}" cy="${by}" r="20" fill="${c}" opacity=".35" filter="url(#blur)"/><ellipse cx="${bx}" cy="${by}" rx="8" ry="12" fill="${c}"/><rect x="${bx - 5}" y="${by - 20}" width="10" height="8" fill="#333"/>`;
    }
  }
  return wire + bulbs;
}

/** Twinkling sparkles. */
export function sparkles(w, h, n, s0 = 3, maxY = h) {
  rng(s0);
  let s = "";
  for (let i = 0; i < n; i++) {
    const x = rng() * w, y = rng() * maxY, r = 1.5 + rng() * 3.5, c = rng() < 0.4 ? C.goldHi : C.cream;
    s += `<circle cx="${x.toFixed(0)}" cy="${y.toFixed(0)}" r="${r.toFixed(1)}" fill="${c}" opacity="${(0.5 + rng() * 0.5).toFixed(2)}"/>`;
  }
  return s;
}

export const DEFS = `<defs>
  <filter id="blur"><feGaussianBlur stdDeviation="8"/></filter>
  <filter id="soft"><feGaussianBlur stdDeviation="30"/></filter>
  <filter id="grain"><feTurbulence type="fractalNoise" baseFrequency=".9" numOctaves="2" stitchTiles="stitch"/><feColorMatrix values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 .06 0"/></filter>
</defs>`;
export const GRAIN = `<rect width="1920" height="1080" filter="url(#grain)"/>`;
