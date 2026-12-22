// The vehicle chip (owner, 22 Dec 2026: "It says tyres worn out. but no maintance icon on the screen like the fuel
// icon. It use to be there"): on a phone, riding your own motorbike, the chip by the fuel always shows its tyres and
// its engine; worn tyres (under 40%) in red, even with a healthy engine. Then a worn engine (under 30%) in red with good
// tyres. The test player is deleted.   SHOTS=<folder> BASE=http://localhost:3001 node scripts/tests/vehicle-chip-browser-test.mjs
import { createRequire } from "node:module";
import puppeteer from "puppeteer-core";
const app = createRequire(new URL("../../package.json", import.meta.url));
const { createClient } = app("@supabase/supabase-js");
const { createServerClient } = app("@supabase/ssr");
process.loadEnvFile(new URL("../../.env.local", import.meta.url));
const OUT = process.env.SHOTS ?? (await import("node:os")).tmpdir();
const BASE = process.env.BASE ?? "http://localhost:3000";
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const admin = createClient(url, process.env.SUPABASE_SECRET_KEY, { auth: { persistSession: false } });
const ago = (s) => new Date(Date.now() - s * 1000).toISOString();
let id = null, browser;
let fails = 0;
const check = (label, ok, extra = "") => { if (!ok) fails++; console.log(`${ok ? "PASS" : "FAIL"}  ${label}${extra ? `  (${extra})` : ""}`); };
const home = { lng: 3.3787, lat: 6.5186 };

try {
  const email = `vchip-${Date.now()}@example.com`, password = `T3st-${Math.random().toString(36).slice(2)}!`;
  const { data } = await admin.auth.admin.createUser({ email, password, email_confirm: true });
  id = data.user.id;
  await admin.from("profiles").update({ is_admin: true, prize_eligible: false, rider_licence: true, home_lng: home.lng, home_lat: home.lat, home_set_at: new Date().toISOString() }).eq("id", id);
  await admin.from("player_positions").upsert({ user_id: id, lng: home.lng, lat: home.lat, mode: "motorbike", energy: 100, updated_at: ago(30) });
  const { error: vErr } = await admin.from("player_vehicles").insert({ user_id: id, kind: "motorbike", fuel: 80, tyre: 30, engine: 90, lng: home.lng, lat: home.lat, in_use: true, helmet: true, registered: true });
  if (vErr) throw vErr;
  await admin.from("road_events").insert({ user_id: id, kind: "traveller", npc: "Probe", resolved_at: new Date(Date.now() + 3600e3).toISOString(), created_at: new Date(Date.now() + 3600e3).toISOString() });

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
  const chip = () => page.evaluate(() => {
    const el = document.querySelector('[aria-label="Your motorbike"]');
    if (!el) return null;
    const t = el.querySelector("[data-hud-tyre]"), e = el.querySelector("[data-hud-engine]");
    return { text: el.textContent, tyre: t?.textContent ?? null, tyreRed: !!t?.classList.contains("text-danger"), engine: e?.textContent ?? null, engineRed: !!e?.classList.contains("text-danger") };
  });
  const until = async (fn, ms = 60000) => { for (let t = 0; t < ms; t += 500) { const v = await fn(); if (v) return v; await wait(500); } return null; };

  await page.goto(`${BASE}/play`, { waitUntil: "domcontentloaded", timeout: 180000 });
  let s = await until(async () => { const x = await chip(); return x?.engine ? x : null; });
  check("riding your motorbike: the chip shows fuel, tyres and engine", !!s && /⛽/.test(s.text) && !!s.tyre && !!s.engine, s?.text ?? "no chip");
  check("…worn tyres (30%) in red", !!s && /30%/.test(s.tyre ?? "") && s.tyreRed, s?.tyre ?? "");
  check("…the healthy engine (90%) shown too, not red", !!s && /90%/.test(s.engine ?? "") && !s.engineRed, s?.engine ?? "");
  await page.screenshot({ path: `${OUT}/vchip-1-worn-tyres.png`, clip: { x: 0, y: 0, width: 390, height: 260 } });

  await admin.from("player_vehicles").update({ tyre: 100, engine: 20 }).eq("user_id", id);
  await page.reload({ waitUntil: "domcontentloaded", timeout: 180000 });
  s = await until(async () => { const x = await chip(); return x?.engine && /20%/.test(x.engine) ? x : null; });
  check("a worn engine (20%) in red, good tyres (100%) not", !!s && s.engineRed && /100%/.test(s.tyre ?? "") && !s.tyreRed, s?.text ?? "no chip");
  await page.screenshot({ path: `${OUT}/vchip-2-worn-engine.png`, clip: { x: 0, y: 0, width: 390, height: 260 } });
  check("no page errors", problems.length === 0, problems.join(" / "));
} catch (e) {
  fails++;
  console.log("ERROR", e);
} finally {
  await browser?.close();
  if (id) {
    await admin.from("road_events").delete().eq("user_id", id);
    await admin.from("player_vehicles").delete().eq("user_id", id);
    await admin.auth.admin.deleteUser(id);
  }
  console.log(`test player deleted; ${fails ? `${fails} FAILED` : "all passed"}`);
}
