// The YouTube channel pictures: node docs/marketing/youtube/make.mjs → banner.jpg (2560×1440), avatar.png (800×800),
// watermark.png (150×150) and live-thumbnail.jpg (1280×720), from the .html files here and the logo's source artwork.
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
const app = createRequire(new URL("../../../package.json", import.meta.url));
const puppeteer = app("puppeteer-core");
const sharp = app("sharp");
const here = (f) => fileURLToPath(new URL(f, import.meta.url));

// The gold logo at full size (as scripts/build-logo.mjs, without shrinking it)
const src = here("../../../assets/loota-logo-source.webp");
const grey = await sharp(src).flatten({ background: "#ffffff" }).greyscale().trim({ threshold: 20 }).extend({ top: 12, bottom: 12, left: 12, right: 12, background: "#ffffff" }).raw().toBuffer({ resolveWithObject: true });
const { width, height } = grey.info;
const rgba = Buffer.alloc(width * height * 4);
for (let i = 0; i < width * height; i++) rgba.set([0xf4, 0xb4, 0x1a, Math.max(0, Math.min(255, Math.round((255 - grey.data[i] - 18) * 1.25)))], i * 4);
await sharp(rgba, { raw: { width, height, channels: 4 } }).png().toFile(here("logo-gold.png"));

const b = await puppeteer.launch({ executablePath: "C:/Program Files/Google/Chrome/Application/chrome.exe", headless: true, args: ["--allow-file-access-from-files"] });
for (const [name, w, h, kind] of [["banner", 2560, 1440, "jpg"], ["avatar", 800, 800, "png"], ["watermark", 150, 150, "png"], ["live-thumbnail", 1280, 720, "jpg"]]) {
  const p = await b.newPage();
  await p.setViewport({ width: w, height: h });
  await p.goto(new URL(`${name}.html`, import.meta.url).href, { waitUntil: "load" });
  await p.evaluate(() => document.fonts.ready);
  const shot = await p.screenshot({ omitBackground: kind === "png" });
  await (kind === "jpg" ? sharp(shot).jpeg({ quality: 90 }) : sharp(shot).png()).toFile(here(`${name}.${kind}`));
  await p.close();
}
await b.close();
console.log("made");
