// The final approach line (owner, 22 Dec 2026: "this notification stay and cannot be removed… Final approach: You're in
// the right area. Follow the heat to the exact spot"). In an admin-only test hunt, a phone player who has reached
// Key 1's area once (approach_key = 1):
//   1. away from the key's area: no "Final approach" line on the map (it said "you're in the right area");
//   2. in the area: the line shows, with a ✕;
//   3. ✕ closes it, and it stays closed after a reload.
// The hunt and the test player are deleted.   SHOTS=<folder> node scripts/tests/final-approach-browser-test.mjs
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
  const email = `approach-${Date.now()}@example.com`, password = `T3st-${Math.random().toString(36).slice(2)}!`;
  const { data: made } = await admin.auth.admin.createUser({ email, password, email_confirm: true });
  userId = made.user.id;
  // a test player: an admin (only admins see a test_only hunt) who can't win anything
  await admin.from("profiles").update({ username: `Approach${Date.now() % 1000}`, is_admin: true, prize_eligible: false, home_lng: yaba.lng, home_lat: yaba.lat, home_set_at: new Date().toISOString(), coins: 500 }).eq("id", userId);
  await admin.from("player_positions").upsert({ user_id: userId, lng: yaba.lng, lat: yaba.lat, mode: "walk", energy: 90, updated_at: ago(5) });

  // Key 1's area 6 km away to begin with (the player isn't in it)
  const far = east(6000);
  const { data: hunt, error } = await admin.from("hunts")
    .insert({ title: "🧪 Final approach test (automated)", prize: "Nothing", winners: 1, starts_at: ago(3600), ends_at: ahead(3600), published: true, test_only: true, all_day: true })
    .select("id").single();
  if (error) throw error;
  huntId = hunt.id;
  await admin.from("hunt_keys").insert([
    // a story hunt's key (exact_m: only the place itself counts, as in the Christmas hunt)
    { hunt_id: huntId, n: 1, riddle: "Test key 1.", category: "maths", area_lng: far.lng, area_lat: far.lat, area_radius_m: 120, exact_m: 120, spot_lng: far.lng, spot_lat: far.lat },
    { hunt_id: huntId, n: 2, riddle: "Test key 2.", category: "maths", area_lng: 3.5, area_lat: 6.6, area_radius_m: 800, spot_lng: 3.5, spot_lat: 6.6 },
  ]);
  await admin.from("hunt_players").insert({ hunt_id: huntId, user_id: userId, joined_at: ago(3000), keys_held: 0, approach_key: 1, guess_n: 1, guess_name: "Test answer", guess_lng: 0, guess_lat: 0 });

  const jar = new Map();
  const c = createServerClient(url, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY, { cookies: {
    getAll: () => [...jar].map(([n, value]) => ({ name: n, value })),
    setAll: (list) => list.forEach(({ name: n, value }) => (value ? jar.set(n, value) : jar.delete(n))) } });
  await c.auth.signInWithPassword({ email, password });
  const { data: st } = await c.rpc("hunt_state", { p_hunt: huntId });
  check("the server sends the final approach line (Key 1's area reached once)", !!st?.clue, st?.clue);

  browser = await puppeteer.launch({ executablePath: "C:/Program Files/Google/Chrome/Application/chrome.exe", headless: true, protocolTimeout: 300000, args: ["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"] });
  const problems = [];
  const page = await browser.newPage();
  await page.setViewport({ width: 390, height: 844, deviceScaleFactor: 1, isMobile: true, hasTouch: true });
  page.on("pageerror", (e) => problems.push(e.message));
  await page.setCookie(...[...jar].map(([n, value]) => ({ name: n, value, domain: "localhost", path: "/" })));
  await page.evaluateOnNewDocument((id, h) => { try { localStorage.setItem(`loota:welcome:${id}`, "1"); localStorage.setItem(`loota:riddle-seen:${h}`, "1"); } catch {} }, userId, huntId);
  const shown = () => page.evaluate(() => !!document.querySelector("[data-final-approach]"));
  const load = async () => {
    await page.goto(`http://localhost:3000/play?hunt=${huntId}`, { waitUntil: "domcontentloaded", timeout: 120000 });
    await until(() => page.evaluate(() => !!window.__lootaMap).catch(() => false), 120000, 1000);
  };

  // 1. Away from the area
  await load();
  await wait(20000);
  check("1. away from Key 1's area: no \"Final approach\" line", !(await shown()));
  await page.screenshot({ path: `${OUT}/approach-1-away.png` });

  // 2. At the place (the key moved onto the player, its chest 50 m off)
  const spot = east(50);
  await admin.from("hunt_keys").update({ area_lng: yaba.lng, area_lat: yaba.lat, spot_lng: spot.lng, spot_lat: spot.lat }).eq("hunt_id", huntId).eq("n", 1);
  await load();
  const inArea = await until(shown, 60000, 1000);
  const line = await page.evaluate(() => document.querySelector("[data-final-approach]")?.innerText ?? null);
  check("2. in the area: the line shows, with a close button", !!inArea && /Final approach/.test(line ?? "") && (await page.evaluate(() => !!document.querySelector('[aria-label="Close the final approach tip"]'))), line);
  await page.screenshot({ path: `${OUT}/approach-2-in-area.png` });

  // 3. ✕ closes it, and it stays closed
  await page.click('[aria-label="Close the final approach tip"]');
  await wait(500);
  check("3. ✕ closes it", !(await shown()));
  await page.screenshot({ path: `${OUT}/approach-3-closed.png` });
  await load();
  await wait(20000);
  check("…and it stays closed after a reload", !(await shown()));
  check("no page errors", problems.length === 0, problems.join(" / "));
} catch (e) {
  fails++;
  console.log("ERROR", e);
} finally {
  await browser?.close();
  if (huntId) {
    for (const t of ["hunt_events", "hunt_players", "hunt_keys"]) await admin.from(t).delete().eq("hunt_id", huntId);
    await admin.from("hunts").delete().eq("id", huntId);
  }
  if (userId) {
    for (const t of ["player_boosts", "hunter_motion", "hunter_scenes", "player_vehicles"]) await admin.from(t).delete().eq("user_id", userId);
    await admin.auth.admin.deleteUser(userId);
  }
  console.log(`hunt and test player deleted; ${fails ? `${fails} FAILED` : "all passed"}`);
  process.exit(fails ? 1 : 0);
}
