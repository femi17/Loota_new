// Draws the three story pictures for "The King's Copy" (hunt ad70e72d): node docs/marketing/2026-12-kings-copy/render.mjs [1 2 3]
// → picture-N.png (1920×1080) here. Flat storybook style to match the Christmas flyers; no text in any picture.
import { createRequire } from "node:module";
import { writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { C, DEFS, GRAIN, bundle, gabriel, hale, ifeoma, letter, lights, rng, sparkles } from "./figures.mjs";

const W = 1920, H = 1080;

/** 1: the workshop on Christmas Eve, Pa Gabriel hands Ifeoma the ten envelopes. */
function workshop() {
  let boards = "";
  const b = (x, y, w, h, r, fill, art) => (boards += `<g transform="translate(${x} ${y}) rotate(${r})"><rect width="${w}" height="${h}" rx="8" fill="${fill}" stroke="#2a1a10" stroke-width="6"/>${art}</g>`);
  b(40, 300, 260, 380, -4, "#f3e6c4", `<path d="M30,300 Q90,220 150,300 T260,300" fill="none" stroke="${C.green}" stroke-width="22"/><circle cx="130" cy="120" r="60" fill="${C.red}"/>`);
  b(230, 470, 330, 240, 5, C.gold, `<rect x="30" y="40" width="270" height="26" rx="13" fill="#1b1206"/><rect x="30" y="96" width="180" height="26" rx="13" fill="#1b1206"/><path d="M230,200 l40,-60 l40,60 z" fill="${C.red}"/>`);
  b(90, 600, 280, 260, -2, "#2b7a8c", `<circle cx="70" cy="80" r="40" fill="${C.cream}"/><path d="M0,200 L280,150 L280,260 L0,260 Z" fill="#1f5a68"/><rect x="150" y="50" width="90" height="16" rx="8" fill="${C.cream}"/>`);
  b(1600, 520, 280, 360, 6, "#b33a2f", `<circle cx="140" cy="150" r="80" fill="none" stroke="${C.goldHi}" stroke-width="18"/><path d="M40,300 L240,300" stroke="${C.cream}" stroke-width="20" stroke-linecap="round"/>`);
  let pots = "";
  [[860, C.red], [930, C.gold], [1000, C.green], [1070, "#3a78c9"], [1140, C.cream]].forEach(([x, c], i) => {
    pots += `<rect x="${x}" y="${640 - (i % 2) * 14}" width="56" height="${60 + (i % 2) * 14}" rx="6" fill="#8a8f99"/><ellipse cx="${x + 28}" cy="${640 - (i % 2) * 14}" rx="28" ry="9" fill="${c}"/><path d="M${x + 6},${642 - (i % 2) * 14} q10,30 4,46" stroke="${c}" stroke-width="7" fill="none" stroke-linecap="round"/>`;
  });
  return `
  <defs><linearGradient id="wall" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2a1d40"/><stop offset="1" stop-color="#140f24"/></linearGradient>
  <radialGradient id="lamp" cx=".5" cy="0" r="1"><stop offset="0" stop-color="${C.goldHi}" stop-opacity=".55"/><stop offset=".6" stop-color="${C.gold}" stop-opacity=".12"/><stop offset="1" stop-color="${C.gold}" stop-opacity="0"/></radialGradient>
  <linearGradient id="night" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0b1633"/><stop offset="1" stop-color="#1d2b5a"/></linearGradient></defs>
  <rect width="${W}" height="${H}" fill="url(#wall)"/>
  ${Array.from({ length: 12 }, (_, i) => `<path d="M${i * 170},0 L${i * 170},860" stroke="#000" stroke-opacity=".18" stroke-width="4"/>`).join("")}
  <rect x="1300" y="130" width="420" height="320" rx="10" fill="url(#night)" stroke="#5a3a22" stroke-width="22"/>
  <path d="M1510,130 L1510,450 M1300,290 L1720,290" stroke="#5a3a22" stroke-width="14"/>
  <g clip-path="inset(0)">${sparkles(400, 300, 40, 21).replace(/cx="(\d+)" cy="(\d+)"/g, (_, x, y) => `cx="${1310 + +x}" cy="${140 + +y}"`)}</g>
  <path d="M1640,180 a40,40 0 1 0 30,70 a32,32 0 1 1 -30,-70" fill="${C.cream}"/>
  ${lights(W, 24, 40, 300, 5)}
  ${boards}
  <rect x="0" y="860" width="${W}" height="220" fill="#3a2416"/>
  ${Array.from({ length: 6 }, (_, i) => `<path d="M0,${880 + i * 36} L${W},${880 + i * 36}" stroke="#2a180e" stroke-width="4"/>`).join("")}
  <rect x="780" y="700" width="620" height="28" rx="6" fill="#6b4226"/><rect x="800" y="728" width="22" height="140" fill="#5a3820"/><rect x="1358" y="728" width="22" height="140" fill="#5a3820"/>
  ${pots}
  <rect x="1240" y="610" width="50" height="90" rx="8" fill="#c9d6e0" opacity=".85"/>
  ${[0, 1, 2, 3].map((i) => `<path d="M${1250 + i * 10},${615} L${1238 + i * 14},${540 - i * 6}" stroke="#a0703a" stroke-width="6"/><ellipse cx="${1238 + i * 14}" cy="${536 - i * 6}" rx="6" ry="12" fill="${[C.red, C.gold, C.green, C.cream][i]}"/>`).join("")}
  <path d="M960,0 L960,210" stroke="#111" stroke-width="5"/>
  <polygon points="760,1080 1160,1080 1010,250 910,250" fill="url(#lamp)"/>
  <circle cx="960" cy="262" r="70" fill="${C.goldHi}" opacity=".45" filter="url(#blur)"/>
  <path d="M900,250 L1020,250 L990,200 L930,200 Z" fill="#1f5a3a"/><circle cx="960" cy="256" r="16" fill="#fff6cf"/>
  <ellipse cx="960" cy="640" rx="560" ry="360" fill="${C.gold}" opacity=".10" filter="url(#soft)"/>
  <g transform="translate(560 900) scale(1.05)">${gabriel({ front: -74, back: -64, hold: bundle() })}</g>
  <g transform="translate(1120 915) scale(-1.05 1.05)">${ifeoma({ front: -78, back: 6, mouth: "open", wind: 0 })}</g>
  ${sparkles(W, H, 26, 9, 700)}
  ${GRAIN}`;
}

/** 2: Ifeoma on a ferry across the lagoon at golden hour, envelope in hand. */
function ferry() {
  rng(5);
  let towers = "";
  for (let i = 0; i < 22; i++) {
    const x = 1060 + i * 40 + rng() * 20, h = 60 + rng() * 170, w = 26 + rng() * 26;
    towers += `<rect x="${x}" y="${620 - h}" width="${w}" height="${h}" fill="#7b6a8e" opacity="${0.45 + rng() * 0.25}"/>`;
  }
  let shine = "";
  for (let i = 0; i < 26; i++) {
    const y = 640 + i * 17, w = 30 + i * 11 + rng() * 40, x = 420 - w / 2 + (rng() - 0.5) * 60;
    shine += `<rect x="${x}" y="${y}" width="${w}" height="5" rx="2.5" fill="${C.goldHi}" opacity="${0.75 - i * 0.022}"/>`;
  }
  const canoe = (x, y, s) => `<g transform="translate(${x} ${y}) scale(${s})"><path d="M-90,0 Q0,22 90,0 L80,10 Q0,30 -80,10 Z" fill="#20160f"/><path d="M10,0 L4,-70" stroke="#20160f" stroke-width="6"/><circle cx="4" cy="-78" r="9" fill="#20160f"/><path d="M-30,6 L40,-120" stroke="#20160f" stroke-width="4"/></g>`;
  let bunting = "";
  for (let i = 0; i < 14; i++) {
    const x = 620 + i * 46, y = 540 + Math.sin(i / 13 * Math.PI) * 26;
    bunting += `<path d="M${x},${y} L${x + 40},${y + 2} L${x + 20},${y + 40} Z" fill="${[C.red, C.gold, C.green][i % 3]}"/>`;
  }
  const birds = [[300, 200], [360, 170], [420, 215], [1500, 150], [1560, 130]].map(([x, y]) => `<path d="M${x},${y} q14,-14 28,0 q14,-14 28,0" fill="none" stroke="#3a2030" stroke-width="5" stroke-linecap="round"/>`).join("");
  return `
  <defs><linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2a2350"/><stop offset=".45" stop-color="#c8566b"/><stop offset=".8" stop-color="#f49a3a"/><stop offset="1" stop-color="#ffd27a"/></linearGradient>
  <linearGradient id="sea" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#d98b5a"/><stop offset=".35" stop-color="#7a5a7a"/><stop offset="1" stop-color="#1d2347"/></linearGradient></defs>
  <rect width="${W}" height="630" fill="url(#sky)"/>
  ${sparkles(W, 260, 40, 31)}
  <circle cx="420" cy="560" r="200" fill="${C.goldHi}" opacity=".45" filter="url(#soft)"/><circle cx="420" cy="560" r="96" fill="#fff0b0"/>
  ${towers}
  <rect x="0" y="620" width="${W}" height="460" fill="url(#sea)"/>
  ${shine}
  ${canoe(200, 700, 1)}${canoe(1700, 680, 0.8)}${canoe(1450, 720, 0.6)}
  ${birds}
  <g>
    <path d="M520,840 L1500,840 L1400,960 L600,960 Z" fill="#f2e8d8"/>
    <path d="M540,868 L1480,868" stroke="#2f6fd0" stroke-width="16"/><path d="M590,930 L1420,930" stroke="${C.red}" stroke-width="10"/>
    <path d="M1500,840 L1580,800 L1500,900 Z" fill="#e4d8c4"/>
    <path d="M600,540 L1260,540 L1240,520 L620,520 Z" fill="#c43a2f"/>
    ${[640, 860, 1080, 1230].map((x) => `<rect x="${x}" y="540" width="12" height="300" fill="#5a3820"/>`).join("")}
    ${bunting}
    ${[700, 760, 920, 990, 1130].map((x, i) => `<circle cx="${x}" cy="${790 - (i % 2) * 6}" r="20" fill="${["#3b2418", "#5b3420", "#2a1a10", "#6b3e26", "#4a2a18"][i]}"/><path d="M${x - 26},${840} Q${x},${800} ${x + 26},${840} Z" fill="${["#2f6fd0", C.gold, "#8a3a8a", C.green, "#d8542e"][i]}"/>`).join("")}
  </g>
  <g transform="translate(1380 842) scale(.78)">${ifeoma({ front: -150, back: 18, wind: -30, braidWind: -34, mouth: "smile", hold: `<g transform="rotate(-20)"><rect x="-55" y="-36" width="110" height="72" rx="5" fill="${C.paper}" stroke="${C.paperDk}" stroke-width="3"/><path d="M-55,-36 L0,4 L55,-36" fill="none" stroke="${C.paperDk}" stroke-width="3"/><path d="M-55,-36 L0,-80 L55,-36" fill="${C.paper}" stroke="${C.paperDk}" stroke-width="3"/></g>` })}</g>
  <path d="M1300,960 Q1500,990 1720,960" stroke="#fff" stroke-opacity=".5" stroke-width="8" fill="none"/>
  ${GRAIN}`;
}

/** 3: the auction room: Hale holds up the forged letter as Ifeoma bursts in with the ten envelopes. */
function auction() {
  rng(9);
  let garland = "";
  for (let x = -20; x < 1300; x += 260) {
    garland += `<path d="M${x},70 Q${x + 130},170 ${x + 260},70" fill="none" stroke="#1f6b3a" stroke-width="30" stroke-linecap="round"/>`;
    for (let t = 0.2; t < 1; t += 0.3) garland += `<circle cx="${x + 260 * t}" cy="${70 + 100 * 2 * t * (1 - t) * 1 + 24}" r="14" fill="${[C.red, C.gold, C.cream][Math.floor(rng() * 3)]}"/>`;
  }
  let heads = "";
  const wraps = [C.red, C.gold, "#8a3a8a", C.green, "#2f6fd0", null, null, null];
  for (let row = 0; row < 3; row++) {
    for (let i = 0; i < 9; i++) {
      const x = 60 + i * 150 + (row % 2) * 70 + rng() * 20, y = 860 + row * 90, s = 0.9 + row * 0.15;
      const tone = ["#3b2418", "#5b3420", "#2a1a10", "#6b3e26", "#e2b791"][Math.floor(rng() * 5)], wrap = wraps[Math.floor(rng() * wraps.length)];
      heads += `<g transform="translate(${x} ${y}) scale(${s})"><path d="M-62,120 Q-60,30 0,26 Q60,30 62,120 Z" fill="${["#2c2740", "#3a2030", "#20303a", "#3a3020"][Math.floor(rng() * 4)]}"/><ellipse cx="6" cy="-10" rx="34" ry="38" fill="${tone}"/>${wrap ? `<path d="M-34,-20 Q6,-80 44,-24 Q60,-50 30,-64 Q0,-70 -30,-50 Z" fill="${wrap}"/>` : `<path d="M-30,-20 Q6,-60 40,-20 Q30,-44 6,-46 Q-20,-44 -30,-20 Z" fill="#1a1110"/>`}<ellipse cx="34" cy="-8" rx="6" ry="10" fill="${tone}"/></g>`;
    }
  }
  return `
  <defs><linearGradient id="velvet" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#5a1420"/><stop offset="1" stop-color="#2a0a12"/></linearGradient>
  <linearGradient id="door" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#fff6cf"/><stop offset="1" stop-color="#ffe08a"/></linearGradient>
  <radialGradient id="beam" cx="0" cy=".5" r="1"><stop offset="0" stop-color="#fff2b0" stop-opacity=".5"/><stop offset="1" stop-color="#fff2b0" stop-opacity="0"/></radialGradient></defs>
  <rect width="${W}" height="${H}" fill="url(#velvet)"/>
  ${Array.from({ length: 14 }, (_, i) => `<path d="M${i * 100 + 20},0 L${i * 100 + 20},${H}" stroke="#000" stroke-opacity=".12" stroke-width="18"/>`).join("")}
  <rect x="120" y="230" width="220" height="280" fill="#1a2a3a" stroke="${C.gold}" stroke-width="16"/><circle cx="230" cy="330" r="60" fill="#c87a3a"/><path d="M130,480 L330,420 L330,500 L130,500 Z" fill="#2f5a3a"/>
  <rect x="980" y="220" width="200" height="250" fill="#2a1a3a" stroke="${C.gold}" stroke-width="16"/><path d="M1000,440 L1080,300 L1160,440 Z" fill="#4a7aa0"/>
  <path d="M640,0 L640,90" stroke="${C.gold}" stroke-width="5"/>
  <g transform="translate(640 120)"><ellipse cx="0" cy="0" rx="120" ry="26" fill="${C.gold}"/>${[-90, -45, 0, 45, 90].map((x) => `<path d="M${x},0 L${x},40" stroke="${C.gold}" stroke-width="5"/><circle cx="${x}" cy="48" r="11" fill="#fff6cf"/><circle cx="${x}" cy="48" r="30" fill="#fff6cf" opacity=".3" filter="url(#blur)"/>`).join("")}</g>
  ${garland}
  <polygon points="1430,140 1860,140 1920,1080 1100,1080" fill="url(#beam)"/>
  <rect x="1440" y="140" width="400" height="760" fill="url(#door)"/>
  <path d="M1440,140 L1330,110 L1330,940 L1440,900 Z" fill="#6b3a1f"/><path d="M1840,140 L1910,110 L1910,940 L1840,900 Z" fill="#6b3a1f"/>
  <rect x="1420" y="120" width="440" height="24" fill="${C.gold}"/>
  ${sparkles(400, 700, 30, 41).replace(/cx="(\d+)" cy="(\d+)"/g, (_, x, y) => `cx="${1440 + +x}" cy="${160 + +y}"`)}
  <rect x="560" y="560" width="260" height="300" rx="10" fill="#6b3a1f"/><rect x="540" y="540" width="300" height="34" rx="8" fill="#8a4c26"/><rect x="600" y="620" width="180" height="200" rx="8" fill="none" stroke="${C.gold}" stroke-width="6"/>
  <g transform="translate(790 532)"><ellipse cx="0" cy="0" rx="70" ry="16" fill="#e6d3a2"/><path d="M-42,0 Q-40,-50 0,-52 Q40,-50 42,0 Z" fill="#e6d3a2"/><rect x="-42" y="-16" width="84" height="12" fill="#222"/></g>
  <g transform="translate(640 860) scale(1.0)">${hale({ front: 212, back: 10, hold: letter() })}</g>
  <g transform="translate(1640 905) scale(-1.0 1.0)">${ifeoma({ front: -165, back: -30, wind: 20, braidWind: 26, mouth: "firm", hold: `<g transform="rotate(10)">${bundle(true)}</g>` })}</g>
  ${heads}
  ${GRAIN}`;
}

const scenes = { 1: workshop, 2: ferry, 3: auction };
const which = process.argv.length > 2 ? process.argv.slice(2) : Object.keys(scenes);
const app = createRequire(new URL("../../../package.json", import.meta.url));
const puppeteer = app("puppeteer-core");
const b = await puppeteer.launch({ executablePath: "C:/Program Files/Google/Chrome/Application/chrome.exe", headless: true });
for (const n of which) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">${DEFS}${scenes[n]()}</svg>`;
  const html = `<!doctype html><html><body style="margin:0;background:#000">${svg}</body></html>`;
  const file = fileURLToPath(new URL(`picture-${n}.html`, import.meta.url));
  await writeFile(file, html);
  const p = await b.newPage();
  await p.setViewport({ width: W, height: H });
  await p.goto(`file:///${file.replace(/\\/g, "/")}`, { waitUntil: "load" });
  await p.screenshot({ path: fileURLToPath(new URL(`picture-${n}.png`, import.meta.url)) });
  await p.close();
}
await b.close();
console.log("drew", which.map((n) => `picture-${n}.png`).join(", "));
