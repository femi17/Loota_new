// The Christmas logo (owner, 18 Dec 2026: "add xmas to the logo, as a cap to wear"): a Santa hat on the top of the
// "L", flopping to the right, on each tone of the logo. Same 265×240 canvas as the plain logo, so it swaps in anywhere.
//   node scripts/build-xmas-logo.mjs   → public/brand/loota-{light,dark,gold}-xmas.png
import sharp from "sharp";
const OUT = new URL("../public/brand/", import.meta.url).pathname.replace(/^\/([A-Z]:)/, "$1");
const S = 4; // drawn at 4× then scaled down, for clean edges

const hat = `<svg xmlns="http://www.w3.org/2000/svg" width="${265 * S}" height="${240 * S}" viewBox="0 0 265 240">
  <g transform="translate(25 40) scale(1.22) rotate(-14) translate(-20 -29)">
    <path d="M0 30 C-1 9 17 -1 36 3 C52 6 62 18 66 36 C58 27 48 23 36 25 Z" fill="#E23B3B"/>
    <path d="M36 3 C52 6 62 18 66 36 C60 30 54 26 47 24 C46 15 42 8 36 3 Z" fill="#B91F25"/>
    <rect x="-1" y="23" width="42" height="13" rx="6.5" fill="#FFF8E8"/>
    <circle cx="66" cy="37" r="7.5" fill="#FFF8E8"/>
  </g>
</svg>`;

for (const tone of ["light", "dark", "gold"]) {
  const base = await sharp(`${OUT}loota-${tone}.png`).resize(265 * S, 240 * S).png().toBuffer();
  // the tip of the L goes under the hat
  const tip = `<svg xmlns="http://www.w3.org/2000/svg" width="${265 * S}" height="${240 * S}" viewBox="0 0 265 240"><rect x="0" y="0" width="24" height="30" fill="#000"/></svg>`;
  const big = await sharp(base).composite([{ input: Buffer.from(tip), blend: "dest-out" }, { input: Buffer.from(hat) }]).png().toBuffer();
  await sharp(big).resize(265, 240).png({ compressionLevel: 9 }).toFile(`${OUT}loota-${tone}-xmas.png`);
}
console.log("xmas logos → public/brand/");
