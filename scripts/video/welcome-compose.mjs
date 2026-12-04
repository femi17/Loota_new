// The welcome video, part 2: the broadcast frames from welcome-record.mjs played back in a page of its own (served from
// memory, never the screen), with the opening card, the captions (the voice-over's lines, at its times) and the end card
// drawn over them, recorded from that page's canvas to MP4 (else WebM).   IN=<record OUT> FILE=<video> node scripts/video/welcome-compose.mjs
import { createRequire } from "node:module";
import { readFile, appendFile, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
const app = createRequire(new URL("../../package.json", import.meta.url));
const puppeteer = app("puppeteer-core");
const IN = process.env.IN, FILE = process.env.FILE;
if (!IN || !FILE) throw new Error("IN=<frames folder's parent> FILE=<output without extension>");
const root = (p) => fileURLToPath(new URL(`../../${p}`, import.meta.url));

/** The voice-over (docs/marketing/welcome-video/README.md), line by line with its times in seconds. */
export const LINES = [
  { from: 0.6, to: 6.0, text: "Welcome to Loota: the treasure hunt on the real map of Nigeria.", card: "intro" },
  { from: 6.0, to: 13.0, text: "Meet YourName. That could be you, riding a real Lagos road." },
  { from: 13.0, to: 21.5, text: "Every hunt hides keys at real places: bus stops, markets, landmarks." },
  { from: 21.5, to: 30.0, text: "A riddle and a story tell you where. Get there on foot, by bike, okada, bus, train or plane." },
  { from: 30.0, to: 38.0, text: "Beat the Key Trial at each spot, and watch out for the police and rival hunters." },
  { from: 38.0, to: 45.0, text: "Collect every key first, and win real cash prizes." },
  { from: 45.0, to: 53.0, text: "Create your hunter free at playloota.com. The hunt is waiting.", card: "end" },
];
const LENGTH = 56;

const page = `<!DOCTYPE html><html><head><meta charset="utf-8"><style>
@font-face{font-family:Brico;src:url(/fonts/BricolageGrotesque-ExtraBold.ttf)}
@font-face{font-family:DM;font-weight:700;src:url(/fonts/DMSans-Bold.ttf)}
@font-face{font-family:DM;font-weight:500;src:url(/fonts/DMSans-Medium.ttf)}
body{margin:0;background:#000}</style></head><body><canvas id="c" width="1280" height="720"></canvas></body></html>`;

const browser = await puppeteer.launch({ executablePath: "C:/Program Files/Google/Chrome/Application/chrome.exe", headless: true, protocolTimeout: 600000, args: ["--autoplay-policy=no-user-gesture-required"] });
try {
  const p = await browser.newPage();
  await p.setViewport({ width: 1280, height: 720 });
  p.on("console", (m) => console.log("page:", m.text()));
  await p.setRequestInterception(true);
  p.on("request", async (r) => {
    const u = new URL(r.url());
    if (u.hostname !== "video.local") return r.abort();
    try {
      if (u.pathname === "/") return r.respond({ status: 200, contentType: "text/html", body: page });
      if (u.pathname.startsWith("/frames/")) return r.respond({ status: 200, contentType: u.pathname.endsWith(".json") ? "application/json" : "image/jpeg", body: await readFile(`${IN}${u.pathname}`) });
      if (u.pathname.startsWith("/fonts/")) return r.respond({ status: 200, contentType: "font/ttf", body: await readFile(root(`assets${u.pathname}`)) });
      if (u.pathname === "/logo.png") return r.respond({ status: 200, contentType: "image/png", body: await readFile(root("docs/marketing/youtube/logo-gold.png")) });
      r.respond({ status: 404, body: "" });
    } catch { r.respond({ status: 404, body: "" }); }
  });
  let out = null;
  await p.exposeFunction("saveChunk", async (b64) => { await appendFile(out, Buffer.from(b64, "base64")); });
  await p.goto("http://video.local/", { waitUntil: "load" });
  const type = await p.evaluate(() => ["video/mp4;codecs=avc1.640028", "video/mp4;codecs=avc1", "video/mp4", "video/webm;codecs=vp9"].find((t) => MediaRecorder.isTypeSupported(t)));
  out = `${FILE}.${type.startsWith("video/mp4") ? "mp4" : "webm"}`;
  await writeFile(out, Buffer.alloc(0));
  console.log("recording as", type, "→", out);
  await p.evaluate(async (LINES, LENGTH, type) => {
    await document.fonts.load("80px Brico");
    await document.fonts.load("700 30px DM");
    await document.fonts.load("500 30px DM");
    const logo = new Image();
    logo.src = "/logo.png";
    await logo.decode();
    const index = await (await fetch("/frames/index.json")).json();
    const t0 = index[0].t;
    const times = index.map((f) => f.t - t0);
    const cache = new Map();
    const want = (i) => {
      if (i < 0 || i >= index.length || cache.has(i)) return;
      cache.set(i, fetch(`/frames/${index[i].file}`).then((r) => r.blob()).then((b) => createImageBitmap(b)).then((bm) => (cache.set(i, bm), bm)));
    };
    for (let i = 0; i < 90; i++) want(i);
    // Wait for the first frames
    await cache.get(0);
    const c = document.getElementById("c");
    const g = c.getContext("2d");
    const stream = c.captureStream(30);
    const rec = new MediaRecorder(stream, { mimeType: type, videoBitsPerSecond: 5_000_000 });
    rec.ondataavailable = async (e) => {
      if (!e.data.size) return;
      const buf = new Uint8Array(await e.data.arrayBuffer());
      let s = "";
      for (let i = 0; i < buf.length; i += 32768) s += String.fromCharCode(...buf.subarray(i, i + 32768));
      await window.saveChunk(btoa(s));
    };
    const ease = (x) => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x));
    const wrap = (text, font, width) => {
      g.font = font;
      const words = text.split(" ");
      const lines = [];
      let line = "";
      for (const w of words) {
        const next = line ? `${line} ${w}` : w;
        if (g.measureText(next).width > width && line) { lines.push(line); line = w; } else line = next;
      }
      if (line) lines.push(line);
      return lines;
    };
    const round = (x, y, w, h, r) => { g.beginPath(); g.roundRect(x, y, w, h, r); };
    let last = null, k = 0;
    const start = performance.now();
    rec.start(1000);
    await new Promise((done) => {
      const draw = () => {
        const t = (performance.now() - start) / 1000;
        while (k + 1 < times.length && times[k + 1] <= t) k++;
        for (let i = k; i < k + 90; i++) want(i);
        for (const key of cache.keys()) if (key < k - 5) { const v = cache.get(key); if (v && v.close) v.close(); cache.delete(key); }
        const bm = cache.get(k);
        if (bm && !(bm instanceof Promise)) last = bm;
        if (last) g.drawImage(last, 0, 0, 1280, 720);
        // The map's credit (OpenStreetMap's licence)
        g.font = "500 14px DM";
        g.fillStyle = "rgba(15,20,32,.55)";
        const credit = "© OpenStreetMap contributors · OpenMapTiles · OpenFreeMap";
        const cw = g.measureText(credit).width;
        round(1280 - cw - 26, 720 - 30, cw + 16, 22, 6); g.fill();
        g.fillStyle = "#fff8e8"; g.fillText(credit, 1280 - cw - 18, 720 - 14);
        // The opening card: dark, the logo, the welcome (fading out by 6 s)
        const intro = 1 - ease((t - 4.8) / 1.2);
        if (intro > 0) {
          g.fillStyle = `rgba(15,20,32,${0.93 * intro})`; g.fillRect(0, 0, 1280, 720);
          g.globalAlpha = intro * ease(t / 0.8);
          const lw = 250, lh = lw * (logo.height / logo.width);
          g.drawImage(logo, 640 - lw / 2, 170, lw, lh);
          g.fillStyle = "#fff8e8"; g.font = "64px Brico"; g.textAlign = "center";
          g.fillText("Welcome to Loota", 640, 170 + lh + 80);
          g.fillStyle = "#e8dcc4"; g.font = "500 30px DM";
          g.fillText("The treasure hunt on the real map of Nigeria", 640, 170 + lh + 130);
          g.textAlign = "left"; g.globalAlpha = 1;
        }
        // The caption of the line being said
        const line = LINES.find((l) => !l.card && t >= l.from && t < l.to);
        if (line) {
          const a = Math.min(ease((t - line.from) / 0.35), ease((line.to - t) / 0.35));
          const rows = wrap(line.text, "700 34px DM", 980);
          const h = rows.length * 46 + 30;
          g.globalAlpha = a;
          g.fillStyle = "rgba(15,20,32,.86)";
          const w = Math.max(...rows.map((r) => g.measureText(r).width)) + 56;
          round(640 - w / 2, 720 - 70 - h, w, h, 18); g.fill();
          g.fillStyle = "#f4b41a"; g.fillRect(640 - w / 2 + 18, 720 - 70 - h + 16, 5, h - 32);
          g.fillStyle = "#fff8e8"; g.textAlign = "center";
          rows.forEach((r, i) => g.fillText(r, 640 + 6, 720 - 70 - h + 15 + 34 + i * 46));
          g.textAlign = "left"; g.globalAlpha = 1;
        }
        // The end card (from 45 s): play free
        const end = ease((t - 45) / 1.0);
        if (end > 0) {
          g.fillStyle = `rgba(15,20,32,${0.9 * end})`; g.fillRect(0, 0, 1280, 720);
          g.globalAlpha = end;
          const lw = 200, lh = lw * (logo.height / logo.width);
          g.drawImage(logo, 640 - lw / 2, 120, lw, lh);
          g.textAlign = "center";
          g.fillStyle = "#fff8e8"; g.font = "60px Brico";
          g.fillText("Create your hunter, free", 640, 120 + lh + 80);
          g.fillStyle = "#e8dcc4"; g.font = "500 30px DM";
          g.fillText("The hunt is waiting.", 640, 120 + lh + 128);
          g.font = "44px Brico";
          const url = "playloota.com", uw = g.measureText(url).width + 70;
          g.fillStyle = "#f4b41a"; round(640 - uw / 2, 120 + lh + 168, uw, 80, 22); g.fill();
          g.fillStyle = "#1b1206"; g.fillText(url, 640, 120 + lh + 223);
          g.textAlign = "left"; g.globalAlpha = 1;
        }
        if (t < LENGTH) requestAnimationFrame(draw); else done();
      };
      requestAnimationFrame(draw);
    });
    rec.stop();
    await new Promise((r) => (rec.onstop = r));
    await new Promise((r) => setTimeout(r, 1500));
  }, LINES, LENGTH, type);
  console.log("saved", out);
} finally {
  await browser.close();
}
