// Coming back to the map starts you where you really are (owner, 19 Dec 2026: "when I leave and come back to the hunt
// or free roam, it doesn't show me in the current position but another position, and later it readjusts"). The page
// can carry an older spot (a page the browser kept, or the save made on leaving landing after the page was rendered);
// the map reads the server's latest before drawing. Here the page is rendered with the older spot and the newer save
// lands just as the map asks: the map must open on the newer spot, stay there, and not send the older one back.
// Needs `next dev` on :3000 (the map's test hook).   node scripts/tests/return-position-browser-test.mjs
import { createRequire } from "node:module";
import puppeteer from "puppeteer-core";
const app = createRequire(new URL("../../package.json", import.meta.url));
const { createClient } = app("@supabase/supabase-js");
const { createServerClient } = app("@supabase/ssr");
process.loadEnvFile(new URL("../../.env.local", import.meta.url));
const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const admin = createClient(url, process.env.SUPABASE_SECRET_KEY, { auth: { persistSession: false } });
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
let id = null, browser;
let fails = 0;
const check = (label, ok, extra = "") => { if (!ok) fails++; console.log(`${ok ? "PASS" : "FAIL"}  ${label}${extra ? `  (${extra})` : ""}`); };
const metres = (a, b) => Math.hypot((a.lng - b.lng) * 111320 * Math.cos((a.lat * Math.PI) / 180), (a.lat - b.lat) * 110574);
const latest = { lng: -122.146009794487, lat: 37.4399811145393 }; // on a road (straight-road-browser-test's spot)
const older = { lng: latest.lng, lat: latest.lat + 0.009 }; // about 1 km north: where the page thinks the hunter is

try {
  const email = `return-${Date.now()}@example.com`, password = `T3st-${Math.random().toString(36).slice(2)}!`;
  const { data } = await admin.auth.admin.createUser({ email, password, email_confirm: true });
  id = data.user.id;
  await admin.from("profiles").update({ home_lng: latest.lng, home_lat: latest.lat, home_set_at: new Date().toISOString() }).eq("id", id);
  await admin.from("player_positions").upsert({ user_id: id, lng: older.lng, lat: older.lat, mode: "walk" });
  const jar = new Map();
  const c = createServerClient(url, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY, { cookies: {
    getAll: () => [...jar].map(([n, value]) => ({ name: n, value })),
    setAll: (list) => list.forEach(({ name: n, value }) => (value ? jar.set(n, value) : jar.delete(n))) } });
  await c.auth.signInWithPassword({ email, password });

  browser = await puppeteer.launch({ executablePath: "C:/Program Files/Google/Chrome/Application/chrome.exe", headless: true, protocolTimeout: 300000,
    args: ["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"] });
  const page = await browser.newPage();
  await page.setViewport({ width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  const problems = [];
  page.on("pageerror", (e) => problems.push(e.message));
  await page.setCookie(...[...jar].map(([n, value]) => ({ name: n, value, domain: "localhost", path: "/" })));
  await page.evaluateOnNewDocument((uid) => { try { localStorage.setItem(`loota:welcome:${uid}`, "1"); } catch {} }, id);

  // The newer save lands just as the map first asks the server (the page itself was rendered with the older spot)
  let landed = false;
  await page.setRequestInterception(true);
  page.on("request", async (req) => {
    if (!landed && req.method() === "GET" && req.url().includes("/rest/v1/player_positions")) {
      landed = true;
      await admin.from("player_positions").update({ lng: latest.lng, lat: latest.lat }).eq("user_id", id);
    }
    return req.continue();
  });
  await page.goto("http://localhost:3000/play", { waitUntil: "domcontentloaded", timeout: 180000 });
  const html = await page.content();
  check("the page was rendered with the older spot", html.includes(String(older.lat)) && !html.includes(String(latest.lat)));

  await page.waitForFunction(() => !!window.__lootaMap, { timeout: 180000 });
  const first = await page.evaluate(() => { const c = window.__lootaMap.getCenter(); return { lng: c.lng, lat: c.lat }; });
  check("the map opens on the latest spot, not the page's older one", metres(first, latest) < 40 && metres(first, older) > 500,
    `${Math.round(metres(first, latest))} m from latest, ${Math.round(metres(first, older))} m from the older spot`);
  await wait(8000);
  const later = await page.evaluate(() => { const c = window.__lootaMap.getCenter(); return { lng: c.lng, lat: c.lat }; });
  check("…and stays there (no jump a moment later)", metres(later, first) < 40, `${Math.round(metres(later, first))} m moved`);
  const corrected = await page.evaluate(() => document.body.textContent.includes("Your position was corrected"));
  check("…with no \"position corrected\"", !corrected);
  const { data: pos } = await admin.from("player_positions").select("lng, lat").eq("user_id", id).single();
  check("the server keeps the latest spot (the older one isn't sent back)", metres(pos, latest) < 40, `${Math.round(metres(pos, latest))} m`);
  check("no page errors", problems.length === 0, problems.join(" / "));
} catch (e) {
  fails++;
  console.log("ERROR", e);
} finally {
  await browser?.close();
  if (id) await admin.auth.admin.deleteUser(id);
  console.log(`test player deleted; ${fails ? `${fails} FAILED` : "all passed"}`);
  process.exit(fails ? 1 : 0);
}
