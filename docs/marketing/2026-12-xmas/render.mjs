// Renders the Christmas flyers: node docs/marketing/2026-12-xmas/render.mjs [name ...] → PNGs here, JPEGs in public/ads/xmas-dec26/
import { createRequire } from "node:module";
import { mkdir } from "node:fs/promises";
import { fileURLToPath } from "node:url";
const app = createRequire(new URL("../../../package.json", import.meta.url));
const puppeteer = app("puppeteer-core");
const sharp = app("sharp");
const here = new URL("./", import.meta.url);
const out = new URL("../../../public/ads/xmas-dec26/", import.meta.url);
await mkdir(out, { recursive: true });
const all = ["chesty", "phone", "tenam"].flatMap((d) => [`${d}-square`, `${d}-tall`]);
const names = process.argv.length > 2 ? process.argv.slice(2) : all;
const b = await puppeteer.launch({ executablePath: "C:/Program Files/Google/Chrome/Application/chrome.exe", headless: true, args: ["--allow-file-access-from-files"] });
for (const name of names) {
  const p = await b.newPage();
  await p.setViewport({ width: 1080, height: name.endsWith("tall") ? 1920 : 1080 });
  await p.goto(new URL(`${name}.html`, here).href, { waitUntil: "load" });
  await p.evaluate(() => document.fonts.ready);
  const png = fileURLToPath(new URL(`${name}.png`, here));
  await p.screenshot({ path: png });
  await sharp(png).jpeg({ quality: 90 }).toFile(fileURLToPath(new URL(`${name}.jpg`, out)));
  await p.close();
}
await b.close();
console.log("rendered", names.join(", "));
