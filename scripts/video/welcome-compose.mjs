// The welcome video, part 2: the broadcast frames from welcome-record.mjs played back in a page of its own (served from
// memory, never the screen) at RATE (0.8: calmer), with the voice-over (VOICE, an MP3) from 0.5 s, the opening card, the
// captions (at the voice's own pauses) and the end card drawn over them, recorded from that page's canvas and the voice to
// MP4 (else WebM).   IN=<record OUT> FILE=<video, no extension> VOICE=<mp3> [RATE=0.8] node scripts/video/welcome-compose.mjs
import { createRequire } from "node:module";
import { readFile, appendFile, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
const app = createRequire(new URL("../../package.json", import.meta.url));
const puppeteer = app("puppeteer-core");
const IN = process.env.IN, FILE = process.env.FILE, VOICE = process.env.VOICE;
const RATE = Number(process.env.RATE ?? 0.8);
/** When the voice starts, in the video (s). */
const VO_AT = 0.5;
if (!IN || !FILE) throw new Error("IN=<frames folder's parent> FILE=<output without extension>");
const root = (p) => fileURLToPath(new URL(`../../${p}`, import.meta.url));

/**
 * The voice-over (John, ElevenLabs, 4 Dec 2026: 36 s), line by line at its own pauses (measured from the recording), in
 * seconds from the start of the voice.
 */
export const LINES = [
  { from: 0.0, to: 4.5, text: "Welcome to Loota: the treasure hunt on the real map of Nigeria.", card: "intro" },
  { from: 4.86, to: 9.5, text: "Meet YourName. That could be you, riding a real Lagos road." },
  { from: 9.92, to: 14.62, text: "Every hunt hides keys at real places: bus stops, markets, landmarks." },
  { from: 15.26, to: 21.92, text: "A riddle and a story tell you where. Get there on foot, by bike, okada, bus, train or plane." },
  { from: 22.3, to: 26.88, text: "Beat the Key Trial at each spot, and watch out for the police and rival hunters." },
  { from: 27.44, to: 30.76, text: "Collect every key first, and win real cash prizes." },
  { from: 31.22, to: 35.97, text: "Create your hunter free at playloota.com. The hunt is waiting.", card: "end" },
].map((l) => ({ ...l, from: l.from + VO_AT, to: l.to + VO_AT }));
const INTRO_OUT = LINES[0].to + 0.1; // the opening card fades out as the first line ends
const END_IN = LINES[LINES.length - 1].from - 0.3; // the end card comes in as the last line starts
const LENGTH = LINES[LINES.length - 1].to + 3;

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
      if (u.pathname === "/voice.mp3") return r.respond({ status: 200, contentType: "audio/mpeg", body: await readFile(VOICE) });
      if (u.pathname === "/logo.png") return r.respond({ status: 200, contentType: "image/png", body: await readFile(root("docs/marketing/youtube/logo-gold.png")) });
      r.respond({ status: 404, body: "" });
    } catch { r.respond({ status: 404, body: "" }); }
  });
  let out = null;
  await p.exposeFunction("saveChunk", async (b64) => { await appendFile(out, Buffer.from(b64, "base64")); });
  await p.goto("http://video.local/", { waitUntil: "load" });
  const type = await p.evaluate(() => ["video/mp4;codecs=avc1.640028,mp4a.40.2", "video/mp4;codecs=avc1,mp4a.40.2", "video/webm;codecs=vp9,opus"].find((t) => MediaRecorder.isTypeSupported(t)));
  out = `${FILE}.${type.startsWith("video/mp4") ? "mp4" : "webm"}`;
  await writeFile(out, Buffer.alloc(0));
  console.log("recording as", type, "→", out);
  await p.evaluate(async (LINES, LENGTH, type, RATE, VO_AT, INTRO_OUT, END_IN) => {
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
    // The voice, into the recording
    const ac = new AudioContext();
    const voice = await ac.decodeAudioData(await (await fetch("/voice.mp3")).arrayBuffer());
    const into = ac.createMediaStreamDestination();
    const src = ac.createBufferSource();
    src.buffer = voice;
    src.connect(into);
    // Silence under it for the whole video: an audio track with no sound for a while ends early, and the MP4 breaks
    const hush = ac.createConstantSource();
    hush.offset.value = 0;
    hush.connect(into);
    const stream = new MediaStream([...c.captureStream(30).getVideoTracks(), ...into.stream.getAudioTracks()]);
    const rec = new MediaRecorder(stream, { mimeType: type, videoBitsPerSecond: 5_000_000, audioBitsPerSecond: 160_000 });
    // Chunks are saved one after another, in order (an async handler alone can interleave them)
    let saving = Promise.resolve();
    rec.ondataavailable = (e) => {
      if (!e.data.size) return;
      const blob = e.data;
      saving = saving.then(async () => {
        const buf = new Uint8Array(await blob.arrayBuffer());
        let s = "";
        for (let i = 0; i < buf.length; i += 32768) s += String.fromCharCode(...buf.subarray(i, i + 32768));
        await window.saveChunk(btoa(s));
      });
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
    await ac.resume();
    hush.start();
    src.start(ac.currentTime + VO_AT);
    await new Promise((done) => {
      const draw = () => {
        const t = (performance.now() - start) / 1000;
        const ft = t * RATE; // the footage's own clock (slowed)
        while (k + 1 < times.length && times[k + 1] <= ft) k++;
        for (let i = k; i < k + 90; i++) want(i);
        for (const key of cache.keys()) if (key < k - 5) { const v = cache.get(key); if (v && v.close) v.close(); cache.delete(key); }
        const bm = cache.get(k);
        if (bm && !(bm instanceof Promise)) last = bm;
        if (last) g.drawImage(last, 0, 0, 1280, 720);
        // The map's credit as on the broadcast: an ⓘ (the words are on the end card)
        g.fillStyle = "rgba(255,255,255,.92)"; g.beginPath(); g.arc(1280 - 22, 720 - 22, 11, 0, Math.PI * 2); g.fill();
        g.fillStyle = "#0f1420"; g.font = "700 15px DM"; g.textAlign = "center"; g.fillText("i", 1280 - 22, 720 - 17); g.textAlign = "left";
        // The opening card: dark, the logo, the welcome (fading out as the first line ends)
        const intro = 1 - ease((t - (INTRO_OUT - 0.4)) / 0.8);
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
        // The end card: play free
        const end = ease((t - END_IN) / 0.8);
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
          g.fillStyle = "rgba(232,220,196,.75)"; g.font = "500 15px DM";
          g.fillText("Map data © OpenStreetMap contributors · OpenMapTiles · OpenFreeMap", 640, 700);
          g.textAlign = "left"; g.globalAlpha = 1;
        }
        if (t < LENGTH) requestAnimationFrame(draw); else done();
      };
      requestAnimationFrame(draw);
    });
    rec.stop();
    await new Promise((r) => (rec.onstop = r));
    await new Promise((r) => setTimeout(r, 300));
    await saving;
  }, LINES, LENGTH, type, RATE, VO_AT, INTRO_OUT, END_IN);
  if (out.endsWith(".mp4")) await writeFile(out, withLength(await readFile(out)));
  console.log("saved", out);
} finally {
  await browser.close();
}

/**
 * Chrome's recorder writes a fragmented MP4 with no length in its header (players then show a few seconds, or none):
 * the true length, from the fragments, written into the movie, track and media headers, plus the "mehd" box that gives
 * a fragmented file its length. (Sample data offsets count from each fragment, so the header can grow.)
 */
function withLength(b) {
  const boxes = (s, e) => {
    const out = [];
    for (let o = s; o + 8 <= e; ) {
      let size = b.readUInt32BE(o), h = 8;
      if (size === 1) { size = Number(b.readBigUInt64BE(o + 8)); h = 16; }
      if (size === 0) size = e - o;
      out.push({ type: b.toString("latin1", o + 4, o + 8), start: o, body: o + h, end: o + size });
      o += size;
    }
    return out;
  };
  const put = (at, v, big) => (big ? b.writeBigUInt64BE(BigInt(Math.round(v)), at) : b.writeUInt32BE(Math.round(v), at));
  const top = boxes(0, b.length);
  const moov = top.find((x) => x.type === "moov");
  // Each track's end, from its fragments (in its own timescale)
  const ends = {};
  for (const m of top.filter((x) => x.type === "moof")) for (const t of boxes(m.body, m.end).filter((x) => x.type === "traf")) {
    let id, base = 0, sum = 0, def = 0;
    for (const c of boxes(t.body, t.end)) {
      if (c.type === "tfhd") { const f = b.readUIntBE(c.body + 1, 3); id = b.readUInt32BE(c.body + 4); let o = c.body + 8; if (f & 1) o += 8; if (f & 2) o += 4; if (f & 8) def = b.readUInt32BE(o); }
      if (c.type === "tfdt") base = b[c.body] ? Number(b.readBigUInt64BE(c.body + 4)) : b.readUInt32BE(c.body + 4);
      if (c.type === "trun") {
        const f = b.readUIntBE(c.body + 1, 3), n = b.readUInt32BE(c.body + 4);
        let o = c.body + 8 + (f & 1 ? 4 : 0) + (f & 4 ? 4 : 0);
        for (let i = 0; i < n; i++) { sum += f & 0x100 ? b.readUInt32BE(o) : def; o += [0x100, 0x200, 0x400, 0x800].filter((x) => f & x).length * 4; }
      }
    }
    if (id !== undefined) ends[id] = Math.max(ends[id] ?? 0, base + sum);
  }
  const mvhd = boxes(moov.body, moov.end).find((x) => x.type === "mvhd");
  const v1 = b[mvhd.body] === 1, scale = b.readUInt32BE(mvhd.body + (v1 ? 20 : 12));
  let movie = 0;
  for (const trak of boxes(moov.body, moov.end).filter((x) => x.type === "trak")) {
    const tkhd = boxes(trak.body, trak.end).find((x) => x.type === "tkhd");
    const tv1 = b[tkhd.body] === 1, id = b.readUInt32BE(tkhd.body + (tv1 ? 20 : 12));
    const mdia = boxes(trak.body, trak.end).find((x) => x.type === "mdia");
    const mdhd = boxes(mdia.body, mdia.end).find((x) => x.type === "mdhd");
    const mv1 = b[mdhd.body] === 1, tscale = b.readUInt32BE(mdhd.body + (mv1 ? 20 : 12));
    const secs = (ends[id] ?? 0) / tscale;
    movie = Math.max(movie, secs);
    put(mdhd.body + (mv1 ? 24 : 16), ends[id] ?? 0, mv1);
    put(tkhd.body + (tv1 ? 28 : 20), secs * scale, tv1);
  }
  put(mvhd.body + (v1 ? 24 : 16), movie * scale, v1);
  // mehd, first in mvex (moov and mvex grow by its 20 bytes)
  const mvex = boxes(moov.body, moov.end).find((x) => x.type === "mvex");
  if (!mvex || boxes(mvex.body, mvex.end).some((x) => x.type === "mehd")) return b;
  const mehd = Buffer.alloc(20);
  mehd.writeUInt32BE(20, 0); mehd.write("mehd", 4, "latin1"); mehd[8] = 1; mehd.writeBigUInt64BE(BigInt(Math.round(movie * scale)), 12);
  b.writeUInt32BE(b.readUInt32BE(moov.start) + 20, moov.start);
  b.writeUInt32BE(b.readUInt32BE(mvex.start) + 20, mvex.start);
  return Buffer.concat([b.subarray(0, mvex.body), mehd, b.subarray(mvex.body)]);
}
