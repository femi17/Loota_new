// A slow connection at the key's place (owner, 8 Dec 2026, streaming while playing: "the joystick stopped moving… I
// clicked the open chest button nothing happened"). A hunter at Key 1 of a test hunt finds the chest and taps "Open the
// key's chest" while the answer takes 16 s (held back here):
//   1. "Opening the key's chest…" at once (a slow answer doesn't look like nothing);
//   2. after 12 s they can move again, and are told the game is slow to answer;
//   3. tapping again says it's still opening;
//   4. the late answer still opens the chest's puzzle.
// The hunt and the player are deleted.   GAME=<url, default http://localhost:3000> node scripts/tests/slow-chest-browser-test.mjs
import { createRequire } from "node:module";
import puppeteer from "puppeteer-core";
const app = createRequire(new URL("../../package.json", import.meta.url));
const { createClient } = app("@supabase/supabase-js");
const { createServerClient } = app("@supabase/ssr");
process.loadEnvFile(new URL("../../.env.local", import.meta.url));
const OUT = process.env.SHOTS ?? (await import("node:os")).tmpdir();
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const admin = createClient(url, process.env.SUPABASE_SECRET_KEY, { auth: { persistSession: false } });
const ago = (s) => new Date(Date.now() - s * 1000).toISOString();
let id = null, huntId = null, browser;
let fails = 0;
const check = (label, ok, extra = "") => { if (!ok) fails++; console.log(`${ok ? "PASS" : "FAIL"}  ${label}${extra ? `  (${extra})` : ""}`); };
const PLACE = { lng: 139.7005, lat: 35.6591 };
const HOUSE = { title: "Kumiko's corner by the station", style: "manor", items: {}, scene: { ground: "city", pieces: ["station", "dog-statue", "scramble", "screens"] }, rooms: [
  { id: "noodles", name: "The noodle stall", kind: "kitchen", role: "right" },
  { id: "fountain", name: "The wishing fountain", kind: "bathroom", role: "trap" },
  { id: "bikes", name: "The bicycle yard", kind: "storeroom", role: "trap", outdoor: true },
  { id: "manga", name: "The comic book stall", kind: "library", role: "safe" },
  { id: "garden", name: "The little garden", kind: "study", role: "safe", outdoor: true },
] };
const GAME = process.env.GAME ?? "http://localhost:3000";
const until = async (fn, ms = 20000) => { for (let t = 0; t < ms; t += 400) { const v = await fn(); if (v) return v; await wait(400); } return null; };

try {
  const email = `keychain-${Date.now()}@example.com`, password = `T3st-${Math.random().toString(36).slice(2)}!`;
  const { data } = await admin.auth.admin.createUser({ email, password, email_confirm: true });
  id = data.user.id;
  await admin.from("profiles").update({ home_lng: 139.69, home_lat: 35.66, home_set_at: new Date().toISOString(), coins: 500, torch: true }).eq("id", id);
  await admin.from("player_positions").upsert({ user_id: id, lng: PLACE.lng, lat: PLACE.lat, mode: "walk", energy: 100, updated_at: ago(30) });
  const { data: hunt, error } = await admin.from("hunts").insert({ title: "Key chain test (automated)", prize: "none", winners: 1, starts_at: ago(3600), ends_at: new Date(Date.now() + 3600e3).toISOString(), published: true, all_day: true }).select("id").single();
  if (error) throw error;
  huntId = hunt.id;
  for (const n of [1, 2]) {
    await admin.from("hunt_keys").insert({ hunt_id: huntId, n, riddle: "Where?", category: "general", trial_kind: "sentries", area_lng: PLACE.lng + (n - 1) * 0.05, area_lat: PLACE.lat, area_radius_m: 1500,
      spot_lng: PLACE.lng + (n - 1) * 0.05, spot_lat: PLACE.lat, exact_m: 120, house: HOUSE });
  }
  await admin.from("hunt_players").insert({ hunt_id: huntId, user_id: id, guess_n: 1, guess_name: "The place", guess_lng: PLACE.lng, guess_lat: PLACE.lat, leg_lng: PLACE.lng, leg_lat: PLACE.lat });
  const jar = new Map();
  const c = createServerClient(url, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY, { cookies: { getAll: () => [...jar].map(([n, value]) => ({ name: n, value })), setAll: (l) => l.forEach(({ name: n, value }) => (value ? jar.set(n, value) : jar.delete(n))) } });
  await c.auth.signInWithPassword({ email, password });
  browser = await puppeteer.launch({ executablePath: "C:/Program Files/Google/Chrome/Application/chrome.exe", headless: true, protocolTimeout: 300000, args: ["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"] });
  const page = await browser.newPage();
  await page.setViewport({ width: 390, height: 844, deviceScaleFactor: 1, isMobile: true, hasTouch: true });
  const problems = [];
  page.on("pageerror", (e) => problems.push(e.message));
  await page.setCookie(...[...jar].map(([n, value]) => ({ name: n, value, domain: new URL(GAME).hostname, path: "/" })));
  await page.evaluateOnNewDocument((hh, u) => { try { localStorage.setItem(`loota:riddle-seen:${hh}`, "1"); localStorage.setItem(`loota:welcome:${u}`, "1"); localStorage.setItem(`loota:story:${hh}:start`, "1"); } catch {} }, huntId, id);
  await page.goto(`${GAME}/play?hunt=${huntId}`, { waitUntil: "domcontentloaded", timeout: 120000 });
  const SCENE = '[aria-label="The key\'s place"]';
  const attr = (n) => page.evaluate((sel, k) => document.querySelector(sel)?.getAttribute(k), SCENE, n).catch(() => null);
  const idle = () => until(async () => (await attr("data-busy")) === "false", 20000);
  const say = () => page.evaluate(() => document.querySelector("[data-house-say]")?.textContent ?? "").catch(() => "");
  const tap = async (detail) => {
    await idle();
    await page.evaluate((d) => window.dispatchEvent(new CustomEvent("loota:house-tap", { detail: d })), detail);
    await wait(300);
  };
  const boxes = async () => JSON.parse((await attr("data-boxes")) ?? "{}");
  await until(() => page.evaluate(() => { const b = [...document.querySelectorAll("button")].find((x) => /Explore the place/.test(x.textContent ?? "")); b?.click(); return !!b; }), 90000);
  await until(async () => (await attr("data-at")) != null, 30000);

  // At the chest
  await tap({ tap: "room", id: "noodles" });
  await until(async () => /key's chest/.test(await say()), 30000);
  const chestAt = await until(async () => (await boxes())["1"], 20000);
  await tap({ tap: "ground", x: chestAt.x, z: chestAt.z });
  await until(() => page.evaluate(() => !!document.querySelector('[data-action="box"]')), 20000);

  // The chest's answer held back 16 s
  await page.setRequestInterception(true);
  page.on("request", (r) => {
    if (r.isInterceptResolutionHandled()) return;
    if (new URL(r.url()).pathname === "/api/house/room") setTimeout(() => r.continue().catch(() => undefined), 16000);
    else r.continue().catch(() => undefined);
  });
  const t0 = Date.now();
  await page.tap('[data-action="box"]');
  await wait(800);
  const first = await say();
  check("1. \"Opening the key's chest…\" at once", /Opening the key's chest/.test(first), first);
  check("…standing still while it opens", (await attr("data-busy")) === "true", await attr("data-busy"));
  const freed = await until(async () => ((await attr("data-busy")) === "false" ? Date.now() - t0 : null), 15000);
  const told = await say();
  check("2. after about 12 s they can move again", !!freed && freed >= 11000 && freed < 15000, `${freed} ms`);
  check("…and are told the game is slow to answer", /slow to answer/.test(told), told);
  await page.evaluate(() => document.querySelector('[data-action="box"]')?.click());
  await wait(400);
  const again = await say();
  check("3. tapping again: still opening", /Still opening/.test(again), again);
  const panel = await until(() => page.evaluate(() => !!document.querySelector('[data-room-puzzle="1"]')), 20000);
  check("4. the late answer still opens the chest's puzzle", !!panel, await say());
  await page.screenshot({ path: `${OUT}/slow-chest.png` });
  check("no page errors", problems.length === 0, problems.join(" | "));
} catch (e) {
  fails++;
  console.log("ERROR", e);
} finally {
  await browser?.close();
  if (huntId) {
    await admin.from("house_room_puzzles").delete().eq("hunt_id", huntId);
    await admin.from("trial_attempts").delete().eq("hunt_id", huntId);
    await admin.from("hunt_events").delete().eq("hunt_id", huntId);
    await admin.from("hunt_players").delete().eq("hunt_id", huntId);
    await admin.from("hunt_keys").delete().eq("hunt_id", huntId);
    await admin.from("hunts").delete().eq("id", huntId);
  }
  if (id) {
    await admin.from("hunter_scenes").delete().eq("user_id", id);
    await admin.auth.admin.deleteUser(id);
  }
  console.log(`hunt and test player deleted; ${fails ? `${fails} FAILED` : "all passed"}`);
  process.exit(fails ? 1 : 0);
}
