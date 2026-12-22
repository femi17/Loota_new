// The Tracker's card (owner, 22 Dec 2026: "it shows a modal on the right screen covering the icons on mobile… How do I
// know which direction?"). In an admin-only test hunt, a phone player with a Tracker out, and a second test player
// holding the key they need about 5 km north-east:
//   1. the card lists them with a big arrow and "north-east of you";
//   2. the card covers none of the icons on the right (portrait, and a phone held sideways);
//   3. Chase (owner, 22 Dec 2026: "a button we click, so it starts moving towards their location, then it reroutes if
//      they change till we get to 50m"): the way is drawn to them; they move, it's drawn again; within 45 m it stops
//      and the challenge button comes up.
// The hunt and both test players are deleted.   SHOTS=<folder> node scripts/tests/tracker-card-browser-test.mjs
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
let fails = 0, huntId = null, browser, keepFresh = null;
const users = [];
const check = (label, ok, extra = "") => { if (!ok) fails++; console.log(`${ok ? "PASS" : "FAIL"}  ${label}${extra ? `  (${extra})` : ""}`); };
const until = async (fn, ms = 20000, step = 500) => { for (let t = 0; t < ms; t += step) { const v = await fn(); if (v) return v; await wait(step); } return null; };

const yaba = { lng: 3.3787, lat: 6.5186 };
const ne = { lng: yaba.lng + 1000 / 110000, lat: yaba.lat + 1000 / 110000 }; // ~1.4 km north-east

async function player(tag, at) {
  const email = `${tag}-${Date.now()}@example.com`, password = `T3st-${Math.random().toString(36).slice(2)}!`;
  const { data: made } = await admin.auth.admin.createUser({ email, password, email_confirm: true });
  const id = made.user.id;
  users.push(id);
  await admin.from("profiles").update({ username: `${tag}${Date.now() % 1000}`, is_admin: true, prize_eligible: false, home_lng: at.lng, home_lat: at.lat, home_set_at: new Date().toISOString(), coins: 500 }).eq("id", id);
  await admin.from("player_positions").upsert({ user_id: id, lng: at.lng, lat: at.lat, mode: "walk", energy: 90, updated_at: ago(2) });
  return { id, email, password };
}

try {
  const hunter = await player("Tracking", yaba);
  const holder = await player("Holder", ne);
  const { data: hunt, error } = await admin.from("hunts")
    .insert({ title: "🧪 Tracker card test (automated)", prize: "Nothing", winners: 1, starts_at: ago(3600), ends_at: ahead(3600), published: true, test_only: true, all_day: true })
    .select("id").single();
  if (error) throw error;
  huntId = hunt.id;
  await admin.from("hunt_keys").insert([
    { hunt_id: huntId, n: 1, riddle: "Test key 1.", category: "maths", area_lng: 3.6, area_lat: 6.7, area_radius_m: 120, exact_m: 120, spot_lng: 3.6, spot_lat: 6.7 },
    { hunt_id: huntId, n: 2, riddle: "Test key 2.", category: "maths", area_lng: 3.5, area_lat: 6.6, area_radius_m: 120, exact_m: 120, spot_lng: 3.5, spot_lat: 6.6 },
  ]);
  await admin.from("hunt_players").insert([
    // their answer is locked in (the riddle clock doesn't hold them still)
    { hunt_id: huntId, user_id: hunter.id, joined_at: ago(3000), keys_held: 0, guess_n: 1, guess_name: "Test answer", guess_lng: 0, guess_lat: 0 },
    { hunt_id: huntId, user_id: holder.id, joined_at: ago(3000), keys_held: 1, last_key_at: ago(1800) },
  ]);
  const { error: be } = await admin.from("player_boosts").upsert({ user_id: hunter.id, tracker_until: ahead(600) });
  if (be) throw be;
  // the holder is "online": their position kept fresh
  keepFresh = setInterval(() => void admin.from("player_positions").update({ updated_at: new Date().toISOString() }).eq("user_id", holder.id), 20000);

  const jar = new Map();
  const c = createServerClient(url, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY, { cookies: {
    getAll: () => [...jar].map(([n, value]) => ({ name: n, value })),
    setAll: (list) => list.forEach(({ name: n, value }) => (value ? jar.set(n, value) : jar.delete(n))) } });
  await c.auth.signInWithPassword({ email: hunter.email, password: hunter.password });
  const { data: scan } = await c.rpc("tracker_scan");
  check("the server's Tracker finds the holder", scan?.holders?.length === 1, JSON.stringify(scan?.holders?.[0] ?? null));

  browser = await puppeteer.launch({ executablePath: "C:/Program Files/Google/Chrome/Application/chrome.exe", headless: true, protocolTimeout: 300000, args: ["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"] });
  const problems = [];
  const page = await browser.newPage();
  page.on("pageerror", (e) => problems.push(e.message));
  await page.setCookie(...[...jar].map(([n, value]) => ({ name: n, value, domain: "localhost", path: "/" })));
  await page.evaluateOnNewDocument((id, h) => { try { localStorage.setItem(`loota:welcome:${id}`, "1"); localStorage.setItem(`loota:riddle-seen:${h}`, "1"); } catch {} }, hunter.id, huntId);

  const overlaps = () => page.evaluate(() => {
    const card = document.querySelector('[aria-label="Tracker"]')?.getBoundingClientRect();
    if (!card) return null;
    const hit = [...document.querySelectorAll('nav[aria-label="Tools"] button')].filter((b) => {
      const r = b.getBoundingClientRect();
      return r.width > 0 && r.left < card.right && r.right > card.left && r.top < card.bottom && r.bottom > card.top;
    });
    return { hits: hit.map((b) => b.getAttribute("aria-label")), card: [Math.round(card.left), Math.round(card.top), Math.round(card.width), Math.round(card.height)] };
  });

  for (const [label, vp] of [["sideways", { width: 844, height: 390 }], ["portrait", { width: 390, height: 844 }]]) {
    await page.setViewport({ ...vp, deviceScaleFactor: 1, isMobile: true, hasTouch: true });
    await page.goto(`http://localhost:3000/play?hunt=${huntId}`, { waitUntil: "domcontentloaded", timeout: 120000 });
    await until(() => page.evaluate(() => !!window.__lootaMap).catch(() => false), 120000, 1000);
    const row = await until(() => page.evaluate(() => document.querySelector("[data-tracked]")?.innerText ?? null), 60000, 500);
    await wait(1500);
    if (label === "portrait") check("1. the card names the holder, how far and which way, with Chase", !!row && /north-east of you/.test(row) && /Chase/.test(row), row?.replace(/\n/g, " "));
    const o = await overlaps();
    check(`2. ${label}: the card covers none of the icons on the right`, !!o && o.hits.length === 0, JSON.stringify(o));
    await page.screenshot({ path: `${OUT}/tracker-${label}.png` });
  }
  // 3. The chase
  const routeEnd = () => page.evaluate(() => {
    const src = window.__lootaMap?.getSource("route");
    const d = src?.serialize?.().data ?? src?._data;
    const c = d?.geometry?.coordinates;
    return c?.length ? c[c.length - 1] : null;
  });
  const metres = (a, b) => Math.hypot((a[0] - b.lng) * 110000 * Math.cos((b.lat * Math.PI) / 180), (a[1] - b.lat) * 110000);
  await page.click(`[data-chase="${holder.id}"]`);
  const drawn = await until(async () => { const e = await routeEnd(); return e && metres(e, ne) < 250 ? e : null; }, 30000, 500);
  check("3a. Chase draws the way to them, and says it's on", !!drawn && (await page.evaluate(() => !!document.querySelector("[data-chasing]"))), drawn ? `ends ${Math.round(metres(drawn, ne))} m from them` : "no way drawn");
  await page.screenshot({ path: `${OUT}/tracker-chase-1.png` });
  const moved = { lng: ne.lng + 600 / 110000, lat: ne.lat };
  await admin.from("player_positions").update({ lng: moved.lng, lat: moved.lat, updated_at: new Date().toISOString() }).eq("user_id", holder.id);
  const redrawn = await until(async () => { const e = await routeEnd(); return e && metres(e, moved) < 250 ? e : null; }, 30000, 500);
  check("3b. they move 600 m: the way is drawn again to where they are", !!redrawn, redrawn ? `ends ${Math.round(metres(redrawn, moved))} m from them` : "not redrawn");
  // they come round the corner: 25 m from where the hunter is now
  await wait(3000);
  const { data: mine } = await admin.from("player_positions").select("lng, lat").eq("user_id", hunter.id).single();
  const close = { lng: mine.lng + 25 / 110000, lat: mine.lat };
  await admin.from("player_positions").update({ lng: close.lng, lat: close.lat, updated_at: new Date().toISOString() }).eq("user_id", holder.id);
  const caught = await until(() => page.evaluate(() => /caught up with/.test(document.body.innerText)), 20000, 250);
  check("3c. within 45 m: \"You've caught up\", and the chase ends", !!caught && !(await page.evaluate(() => !!document.querySelector("[data-chasing]"))));
  const button = await until(() => page.evaluate((id) => !!document.querySelector(`[data-challenge="${id}"]`), holder.id), 20000, 500);
  check("3d. the challenge button comes up", !!button);
  await page.screenshot({ path: `${OUT}/tracker-chase-2.png` });
  check("no page errors", problems.length === 0, problems.join(" / "));
} catch (e) {
  fails++;
  console.log("ERROR", e);
} finally {
  if (keepFresh) clearInterval(keepFresh);
  await browser?.close();
  if (huntId) {
    for (const t of ["hunt_events", "hunt_players", "hunt_keys"]) {
      const { error } = await admin.from(t).delete().eq("hunt_id", huntId);
      if (error) console.log(`couldn't clear ${t}: ${error.message}`);
    }
    const { error } = await admin.from("hunts").delete().eq("id", huntId);
    if (error) console.log(`couldn't delete the hunt: ${error.message}`);
  }
  for (const id of users) {
    for (const t of ["player_boosts", "hunter_motion", "hunter_scenes", "player_vehicles"]) await admin.from(t).delete().eq("user_id", id);
    const { error } = await admin.auth.admin.deleteUser(id);
    if (error) console.log(`couldn't delete a test player: ${error.message}`);
  }
  console.log(`hunt and test players deleted; ${fails ? `${fails} FAILED` : "all passed"}`);
  process.exit(fails ? 1 : 0);
}
