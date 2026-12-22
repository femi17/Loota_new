// A wrong place's message fades (owner, 22 Dec 2026: "No notification should remain on the screen permanently… it
// said I went to a wrong location and the toast did not leave the screen"). In an admin-only test hunt, a phone player
// whose answer for Key 1 is where they stand, while Key 1 (a story key) is 6 km away:
//   1. the server says "wrong place" and the card says "Nothing here: the key isn't at …";
//   2. the message fades by itself within about 10 seconds;
//   3. a message also closes at once with its ✕.
// The hunt and the test player are deleted.   SHOTS=<folder> node scripts/tests/wrong-place-browser-test.mjs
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
const ahead = (s) => new Date(Date.now() + s * 1000).toISOString();
let fails = 0, huntId = null, userId = null, browser;
const check = (label, ok, extra = "") => { if (!ok) fails++; console.log(`${ok ? "PASS" : "FAIL"}  ${label}${extra ? `  (${extra})` : ""}`); };
const until = async (fn, ms = 20000, step = 500) => { for (let t = 0; t < ms; t += step) { const v = await fn(); if (v) return v; await wait(step); } return null; };

const yaba = { lng: 3.3787, lat: 6.5186 };
const east = (m) => ({ lng: yaba.lng + m / 110000, lat: yaba.lat });

try {
  const email = `wrongplace-${Date.now()}@example.com`, password = `T3st-${Math.random().toString(36).slice(2)}!`;
  const { data: made } = await admin.auth.admin.createUser({ email, password, email_confirm: true });
  userId = made.user.id;
  // a test player: an admin (only admins see a test_only hunt) who can't win anything
  await admin.from("profiles").update({ username: `Wrong${Date.now() % 1000}`, is_admin: true, prize_eligible: false, home_lng: yaba.lng, home_lat: yaba.lat, home_set_at: new Date().toISOString(), coins: 500 }).eq("id", userId);
  await admin.from("player_positions").upsert({ user_id: userId, lng: yaba.lng, lat: yaba.lat, mode: "walk", energy: 90, updated_at: ago(5) });

  const far = east(6000);
  const { data: hunt, error } = await admin.from("hunts")
    .insert({ title: "🧪 Wrong place test (automated)", prize: "Nothing", winners: 1, starts_at: ago(3600), ends_at: ahead(3600), published: true, test_only: true, all_day: true })
    .select("id").single();
  if (error) throw error;
  huntId = hunt.id;
  await admin.from("hunt_keys").insert([
    { hunt_id: huntId, n: 1, riddle: "Test key 1.", category: "maths", area_lng: far.lng, area_lat: far.lat, area_radius_m: 120, exact_m: 120, spot_lng: far.lng, spot_lat: far.lat },
    { hunt_id: huntId, n: 2, riddle: "Test key 2.", category: "maths", area_lng: 3.5, area_lat: 6.6, area_radius_m: 800, spot_lng: 3.5, spot_lat: 6.6 },
  ]);
  // their answer for Key 1 is right where they stand: the first pulse finds it's the wrong place
  await admin.from("hunt_players").insert({ hunt_id: huntId, user_id: userId, joined_at: ago(3000), keys_held: 0, guess_n: 1, guess_name: "The Other Ikeja", guess_lng: yaba.lng, guess_lat: yaba.lat });

  const jar = new Map();
  const c = createServerClient(url, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY, { cookies: {
    getAll: () => [...jar].map(([n, value]) => ({ name: n, value })),
    setAll: (list) => list.forEach(({ name: n, value }) => (value ? jar.set(n, value) : jar.delete(n))) } });
  await c.auth.signInWithPassword({ email, password });

  browser = await puppeteer.launch({ executablePath: "C:/Program Files/Google/Chrome/Application/chrome.exe", headless: true, protocolTimeout: 300000, args: ["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"] });
  const problems = [];
  const page = await browser.newPage();
  await page.setViewport({ width: 390, height: 844, deviceScaleFactor: 1, isMobile: true, hasTouch: true });
  page.on("pageerror", (e) => problems.push(e.message));
  await page.setCookie(...[...jar].map(([n, value]) => ({ name: n, value, domain: "localhost", path: "/" })));
  await page.evaluateOnNewDocument((id, h) => { try { localStorage.setItem(`loota:welcome:${id}`, "1"); localStorage.setItem(`loota:riddle-seen:${h}`, "1"); } catch {} }, userId, huntId);
  const message = () => page.evaluate(() => document.querySelector("[data-feedback]")?.innerText ?? null);
  await page.goto(`http://localhost:3000/play?hunt=${huntId}`, { waitUntil: "domcontentloaded", timeout: 120000 });
  await until(() => page.evaluate(() => !!window.__lootaMap).catch(() => false), 120000, 1000);

  // 1. The wrong place
  const said = await until(async () => /Nothing here/.test((await message()) ?? ""), 90000, 250);
  const seenAt = Date.now();
  const text = await message();
  check("1. at the wrong place, the card says \"Nothing here\"", !!said, text);
  check("…with a close button", await page.evaluate(() => !!document.querySelector('[aria-label="Close this message"]')));
  await page.screenshot({ path: `${OUT}/wrong-1-message.png` });

  // 2. It fades by itself
  const gone = await until(async () => !(await message()), 20000, 250);
  const after = (Date.now() - seenAt) / 1000;
  check("2. it fades by itself in about 10 s", !!gone && after >= 8 && after <= 13, `${after.toFixed(1)} s`);
  await page.screenshot({ path: `${OUT}/wrong-2-faded.png` });

  // 3. ✕ closes one at once (the same event the map sends at a wrong place); the trap's card shut first
  const trapCard = await page.$('[aria-label^="A trap"] button');
  if (trapCard) {
    await trapCard.click();
    await wait(400);
  }
  await page.evaluate(() => window.dispatchEvent(new CustomEvent("loota:wrong-place", { detail: "Another Ikeja" })));
  const again = await until(async () => /Another Ikeja/.test((await message()) ?? ""), 5000, 100);
  await page.click('[aria-label="Close this message"]');
  await wait(300);
  check("3. ✕ closes a message at once", !!again && !(await message()));
  check("no page errors", problems.length === 0, problems.join(" / "));
} catch (e) {
  fails++;
  console.log("ERROR", e);
} finally {
  await browser?.close();
  if (huntId) {
    for (const t of ["hunt_events", "hunt_players", "hunt_keys"]) {
      const { error } = await admin.from(t).delete().eq("hunt_id", huntId);
      if (error) console.log(`couldn't clear ${t}: ${error.message}`);
    }
    const { error } = await admin.from("hunts").delete().eq("id", huntId);
    if (error) console.log(`couldn't delete the hunt: ${error.message}`);
  }
  if (userId) {
    for (const t of ["player_boosts", "hunter_motion", "hunter_scenes", "player_vehicles"]) await admin.from(t).delete().eq("user_id", userId);
    const { error } = await admin.auth.admin.deleteUser(userId);
    if (error) console.log(`couldn't delete the test player: ${error.message}`);
  }
  console.log(`hunt and test player deleted; ${fails ? `${fails} FAILED` : "all passed"}`);
  process.exit(fails ? 1 : 0);
}
