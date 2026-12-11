// How fast does Loota open for a new player from an ad? (owner, 11 Dec 2026: "Is loota built to be fast?")
// Opens the landing page and the game the way a first-time phone visitor would: empty cache, a slow mobile
// connection (1.6 Mbps down, 150 ms round trip, the "slow 4G" a speed test uses) and a phone-speed processor
// (4x slower than this computer). Prints when the first words show, when the game's map is drawn, and how much
// was downloaded. The test player is deleted at the end.
//   node scripts/tests/load-speed-probe.mjs                 (the live site)
//   BASE=http://localhost:3000 node scripts/tests/load-speed-probe.mjs
import { createRequire } from "node:module";
import puppeteer from "puppeteer-core";
const app = createRequire(new URL("../../package.json", import.meta.url));
const { createClient } = app("@supabase/supabase-js");
const { createServerClient } = app("@supabase/ssr");
process.loadEnvFile(new URL("../../.env.local", import.meta.url));
const BASE = process.env.BASE ?? "https://www.playloota.com";
const FAST = process.env.FAST === "1"; // no throttling, for comparison
const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const admin = createClient(url, process.env.SUPABASE_SECRET_KEY, { auth: { persistSession: false } });
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const kb = (b) => `${Math.round(b / 1024)} KB`;
const sec = (ms) => (ms == null ? "never" : `${(ms / 1000).toFixed(1)} s`);
const lagos = { lng: 3.3792, lat: 6.5244 };
let browser;
let id;

async function player() {
  const email = `speed-${Date.now()}@example.com`, password = `T3st-${Math.random().toString(36).slice(2)}!`;
  const { data, error } = await admin.auth.admin.createUser({ email, password, email_confirm: true });
  if (error) throw error;
  id = data.user.id;
  await admin.from("profiles").update({ home_lng: lagos.lng, home_lat: lagos.lat, home_set_at: new Date().toISOString() }).eq("id", id);
  await admin.from("player_positions").upsert({ user_id: id, lng: lagos.lng, lat: lagos.lat, mode: "walk", energy: 100, updated_at: new Date().toISOString() });
  const jar = new Map();
  const c = createServerClient(url, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY, { cookies: {
    getAll: () => [...jar].map(([n, value]) => ({ name: n, value })),
    setAll: (list) => list.forEach(({ name: n, value }) => (value ? jar.set(n, value) : jar.delete(n))) } });
  await c.auth.signInWithPassword({ email, password });
  return jar;
}

/** Opens `path` cold on a throttled phone; resolves with timings and bytes. `ready` tells when the page is usable. */
async function measure(path, jar, ready) {
  const page = await browser.newPage();
  await page.setViewport({ width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  await page.setCacheEnabled(false);
  const cdp = await page.createCDPSession();
  await cdp.send("Network.enable");
  if (!FAST) {
    await cdp.send("Network.emulateNetworkConditions", { offline: false, latency: 150, downloadThroughput: (1.6e6 / 8), uploadThroughput: (750e3 / 8) });
    await cdp.send("Emulation.setCPUThrottlingRate", { rate: 4 });
  }
  const types = new Map();
  const bytes = { js: 0, css: 0, img: 0, tiles: 0, data: 0, other: 0 };
  const scripts = [];
  cdp.on("Network.responseReceived", (e) => types.set(e.requestId, { type: e.type, url: e.response.url }));
  cdp.on("Network.loadingFinished", (e) => {
    const r = types.get(e.requestId);
    if (!r) return;
    const n = e.encodedDataLength;
    if (/tiles|openfreemap|\.pbf|\/planet\//.test(r.url)) bytes.tiles += n;
    else if (r.type === "Script") { bytes.js += n; scripts.push({ url: r.url, n }); }
    else if (r.type === "Stylesheet") bytes.css += n;
    else if (r.type === "Image" || r.type === "Font") bytes.img += n;
    else if (r.type === "Fetch" || r.type === "XHR") bytes.data += n;
    else bytes.other += n;
  });
  if (jar) {
    const host = new URL(BASE).hostname;
    await page.setCookie(...[...jar].map(([n, value]) => ({ name: n, value, domain: host, path: "/" })));
    await page.evaluateOnNewDocument((uid) => { try { localStorage.setItem(`loota:welcome:${uid}`, "1"); } catch {} }, id);
  }
  // Testing a local copy: Facebook's code is never fetched (no test visits in the ad stats), only noted.
  let pixelAt = null;
  if (!BASE.includes("playloota.com")) {
    await page.setRequestInterception(true);
    page.on("request", (q) => {
      if (/connect\.facebook\.net|facebook\.com\/tr/.test(q.url())) { pixelAt ??= Date.now() - t0; void q.abort(); }
      else void q.continue();
    });
  }
  const t0 = Date.now();
  await page.goto(`${BASE}${path}`, { waitUntil: "domcontentloaded", timeout: 180000 });
  const domReady = Date.now() - t0;
  let usable = null;
  for (let i = 0; i < 1200 && usable == null; i++) { // up to 120 s
    if (await page.evaluate(ready).catch(() => false)) usable = Date.now() - t0;
    else await wait(100);
  }
  await wait(6000); // let the trailing downloads (and the held-back parts) finish so the byte count is whole
  const fcp = await page.evaluate(() => performance.getEntriesByName("first-contentful-paint")[0]?.startTime ?? null);
  const finalUrl = page.url();
  await page.close();
  scripts.sort((a, b) => b.n - a.n);
  return { domReady, fcp, usable, bytes, scripts, finalUrl, pixelAt };
}

function report(label, r) {
  const total = Object.values(r.bytes).reduce((a, b) => a + b, 0);
  console.log(`\n${label}  (${r.finalUrl.replace(BASE, "")})`);
  console.log(`  first words on screen  ${sec(r.fcp)}`);
  console.log(`  page code arrived      ${sec(r.domReady)}`);
  console.log(`  ready to use           ${sec(r.usable)}`);
  if (!BASE.includes("playloota.com")) console.log(`  Facebook code asked    ${sec(r.pixelAt)}  (blocked in this test)`);
  console.log(`  downloaded             ${kb(total)}  (code ${kb(r.bytes.js)}, styles ${kb(r.bytes.css)}, map tiles ${kb(r.bytes.tiles)}, pictures+fonts ${kb(r.bytes.img)}, data ${kb(r.bytes.data)}, other ${kb(r.bytes.other)})`);
  console.log(`  biggest code files     ${r.scripts.slice(0, 5).map((s) => `${kb(s.n)} ${s.url.split("/").pop()}`).join(", ")}`);
  if (process.env.LIST) for (const s of r.scripts) console.log(`    ${kb(s.n)}  ${s.url}`);
}

try {
  browser = await puppeteer.launch({ executablePath: "C:/Program Files/Google/Chrome/Application/chrome.exe", headless: true, protocolTimeout: 300000,
    args: ["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"] });
  console.log(`${BASE}, ${FAST ? "no throttling" : "phone on slow 4G (1.6 Mbps, 150 ms, 4x slower processor)"}, empty cache`);
  report("Landing page", await measure("/", null, () => document.readyState === "complete"));
  const jar = await player();
  // The game is usable once the map's canvas is drawn and its first tiles are in.
  report("Game (signed in)", await measure("/play", jar, () => {
    const c = document.querySelector(".maplibregl-canvas");
    return !!c && c.width > 0 && performance.getEntriesByType("resource").some((e) => /tiles|openfreemap|\.pbf/.test(e.name));
  }));
} catch (e) {
  console.log("ERROR", e);
} finally {
  await browser?.close();
  if (id) {
    await admin.from("player_positions").delete().eq("user_id", id);
    await admin.auth.admin.deleteUser(id);
  }
  console.log("\ntest player deleted");
}
