// Gear and papers got in person (owner, 22 Dec 2026: "We sell the vehicle alone… then need to get to a location on the
// map, to get it. Like go to the license office to register their car, and get driver's license, go to store to buy
// helmet or flashlight… Getting these should not be automatic"). In Tokyo (nobody plays there), a test player with a car
// and no papers:
//   1. the shops API finds the nearest licensing office and shop (from the map's tiles, kept in places);
//   2. buy_addon away from them: refused ("not_here");
//   3. the bag: each missing piece says where it's got; tapping one draws the way to the nearest licensing office;
//   4. standing at the office: the 🏛 Papers button; it opens the bag with "+ Buy here"; the licence is bought there;
//   5. standing at the shop: the jack is bought there (the papers still say "licensing office");
//   6. the vehicle panel: a motorbike is sold alone (no gear ticked with it), what it needs and where listed.
// The account (and its car) is deleted after; the places found stay (they're real places).
//   SHOTS=<folder> node scripts/tests/gear-shops-browser-test.mjs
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
const ids = [];
let browser;
let fails = 0;
const check = (label, ok, extra = "") => { if (!ok) fails++; console.log(`${ok ? "PASS" : "FAIL"}  ${label}${extra ? `  (${extra})` : ""}`); };
const PLACE = { lng: 139.7005, lat: 35.6591 }; // Shibuya, Tokyo
const until = async (fn, ms = 30000) => { for (let t = 0; t < ms; t += 500) { const v = await fn(); if (v) return v; await wait(500); } return null; };

try {
  const email = `gearshops-${Date.now()}@example.com`, password = `T3st-${Math.random().toString(36).slice(2)}!`;
  const { data: made } = await admin.auth.admin.createUser({ email, password, email_confirm: true });
  const id = made.user.id;
  ids.push(id);
  // Test players are admins and never prize winners
  await admin.from("profiles").update({ is_admin: true, prize_eligible: false, coins: 5000, username: `Gear${Date.now() % 1000}`, home_lng: PLACE.lng, home_lat: PLACE.lat, home_set_at: new Date().toISOString() }).eq("id", id);
  const stand = (at) => admin.from("player_positions").upsert({ user_id: id, lng: at.lng, lat: at.lat, mode: "walk", energy: 100, updated_at: new Date(Date.now() - 20_000).toISOString() });
  await stand(PLACE);
  await admin.from("player_vehicles").insert({ user_id: id, kind: "car", lng: PLACE.lng, lat: PLACE.lat });

  const jar = new Map();
  const c = createServerClient(url, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY, { cookies: {
    getAll: () => [...jar].map(([n, value]) => ({ name: n, value })),
    setAll: (list) => list.forEach(({ name: n, value }) => (value ? jar.set(n, value) : jar.delete(n))) } });
  await c.auth.signInWithPassword({ email, password });
  const cookie = [...jar].map(([n, v]) => `${n}=${v}`).join("; ");

  // ---- 1. The shops API
  const ask = async (kind, at) => {
    const res = await fetch(`http://localhost:3000/api/world/shops?kind=${kind}&lng=${at.lng}&lat=${at.lat}`, { headers: { cookie } });
    return res.ok ? (await res.json()).place : { error: res.status };
  };
  const office = await ask("office", PLACE);
  check("the nearest licensing office is found", !!office?.name && office.metres < 40_000, JSON.stringify(office));
  const store = await ask("store", PLACE);
  check("the nearest shop is found", !!store?.name && store.metres < 40_000, JSON.stringify(store));
  const { count: kept } = await admin.from("places").select("id", { count: "exact", head: true }).in("kind", ["office", "store"]).gte("lng", 139.6).lt("lng", 139.8).gte("lat", 35.6).lt("lat", 35.7);
  check("…and kept as places", (kept ?? 0) > 0, String(kept));

  // ---- 2. Away from them: refused (the player stands 400 m from both)
  const away = { lng: office.lng + 0.0045, lat: office.lat + 0.0035 };
  const { data: nearAway } = await admin.rpc("places_near", { p_kinds: ["office", "store"], p_lng: away.lng, p_lat: away.lat, p_limit: 1 });
  const awayOk = !nearAway?.[0] || nearAway[0].metres > 100;
  const spot = awayOk ? away : PLACE;
  await stand(spot);
  const { data: refused } = await c.rpc("buy_addon", { p_addon: "driver_licence", p_kind: "car" });
  check("buying a licence away from an office: refused", refused?.ok === false && refused.reason === "not_here" && refused.need === "office", JSON.stringify(refused));

  browser = await puppeteer.launch({ executablePath: "C:/Program Files/Google/Chrome/Application/chrome.exe", headless: true, protocolTimeout: 300000, args: ["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"] });
  const problems = [];
  const open = async () => {
    const page = await (await browser.createBrowserContext()).newPage();
    await page.setViewport({ width: 390, height: 844, deviceScaleFactor: 1, isMobile: true, hasTouch: true });
    page.on("pageerror", (e) => problems.push(e.message));
    await page.setCookie(...[...jar].map(([n, value]) => ({ name: n, value, domain: "localhost", path: "/" })));
    await page.evaluateOnNewDocument((uid) => { try { localStorage.setItem(`loota:welcome:${uid}`, "1"); } catch {} }, id);
    await page.goto("http://localhost:3000/play", { waitUntil: "domcontentloaded", timeout: 120000 });
    await until(() => page.evaluate(() => !!document.querySelector('button[aria-label^="Inventory"]')), 90000);
    await wait(4000);
    return page;
  };
  const openBag = (page) => page.evaluate(() => document.querySelector('button[aria-label^="Inventory"]')?.click());
  const tiles = (page) => page.evaluate(() => ({
    find: [...document.querySelectorAll("[data-find]")].map((b) => b.getAttribute("data-find")),
    buy: [...document.querySelectorAll("[data-addon]")].map((b) => b.getAttribute("data-addon")),
  }));

  // ---- 3. The bag, away from both
  let page = await open();
  await openBag(page);
  await until(() => page.evaluate(() => document.querySelectorAll("[data-find]").length > 0), 15000);
  const t1 = await tiles(page);
  check("the bag: 4 missing pieces, each with the way (3 at a licensing office, the jack at a shop)", t1.find.length === 4 && t1.find.filter((k) => k === "office").length === 3 && t1.find.includes("store") && t1.buy.length === 0, JSON.stringify(t1));
  await page.screenshot({ path: `${OUT}/gear-1-bag.png` });
  await page.evaluate(() => document.querySelector('[data-find="office"]')?.click());
  // (on a phone the advice card is the ⚠ icon: the way itself is checked, the directions starting)
  const advice = await until(() => page.evaluate(() => !!document.querySelector('[role="status"][aria-label="Directions"], [data-guide], [data-drive]')), 20000);
  check("…tapping one: the way to the nearest licensing office is drawn", !!advice);
  await page.screenshot({ path: `${OUT}/gear-2-way.png` });
  await page.close();

  // ---- 4. At the office
  await stand({ lng: office.lng, lat: office.lat });
  page = await open();
  const papersBtn = await until(() => page.evaluate(() => !!document.querySelector('button[aria-label^="Get your papers at"]')), 30000);
  check("at the office: the 🏛 Papers button", !!papersBtn);
  await page.evaluate(() => document.querySelector('button[aria-label^="Get your papers at"]')?.click());
  await until(() => page.evaluate(() => document.querySelectorAll("[data-addon]").length > 0), 10000);
  const t2 = await tiles(page);
  check("…it opens the bag: licence, registration and insurance '+ Buy here'; the jack still elsewhere", t2.buy.length === 3 && !t2.buy.includes("jack") && t2.find.join() === "store", JSON.stringify(t2));
  await page.screenshot({ path: `${OUT}/gear-3-office.png` });
  await page.evaluate(() => document.querySelector('[data-addon="driver_licence"]')?.click());
  const licensed = await until(async () => (await admin.from("profiles").select("driver_licence, coins").eq("id", id).single()).data?.driver_licence === true, 15000);
  check("…the driver's licence is issued there", !!licensed);
  const { data: coinsNow } = await admin.from("profiles").select("coins").eq("id", id).single();
  check("…for 300 coins", coinsNow?.coins === 4700, String(coinsNow?.coins));
  await page.close();

  // ---- 5. At the shop
  await stand({ lng: store.lng, lat: store.lat });
  const { data: notHere } = await c.rpc("buy_addon", { p_addon: "registration", p_kind: "car" });
  const officeToo = Math.hypot((store.lng - office.lng) * 90_000, (store.lat - office.lat) * 111_000) < 80;
  check("registration at a shop: refused (papers only at a licensing office)", officeToo || (notHere?.ok === false && notHere.reason === "not_here"), JSON.stringify(notHere));
  page = await open();
  await openBag(page);
  await until(() => page.evaluate(() => !!document.querySelector('[data-addon="jack"]')), 15000);
  const t3 = await tiles(page);
  check("at the shop: the jack '+ Buy here'", t3.buy.includes("jack"), JSON.stringify(t3));
  await page.evaluate(() => document.querySelector('[data-addon="jack"]')?.click());
  const jacked = await until(async () => (await admin.from("player_vehicles").select("jack").eq("user_id", id).eq("kind", "car").single()).data?.jack === true, 15000);
  check("…the jack is bought there", !!jacked);
  await page.screenshot({ path: `${OUT}/gear-4-shop.png` });
  await page.evaluate(() => document.querySelectorAll('button[aria-label="Close"]').forEach((b) => b.click()));
  await wait(500);

  // ---- 6. The vehicle panel: sold alone
  await page.evaluate(() => document.querySelector('button[data-tool="travel"]')?.click());
  await until(() => page.evaluate(() => /Sold alone/.test(document.body.innerText)), 10000);
  const panel = await page.evaluate(() => ({
    alone: document.querySelectorAll('[aria-label$=": sold alone"]').length,
    ticks: document.querySelectorAll('[role="checkbox"]').length,
    buy: [...document.querySelectorAll("button")].map((b) => b.textContent ?? "").filter((t) => /^Buy · /.test(t)),
  }));
  check("the vehicle panel: bicycle and motorbike sold alone, nothing ticked with them", panel.alone === 2 && panel.ticks === 0, JSON.stringify(panel));
  check("…Buy is the vehicle's own price", panel.buy.includes("Buy · 600 coins") && panel.buy.includes("Buy · 2,500 coins"), JSON.stringify(panel.buy));
  await page.screenshot({ path: `${OUT}/gear-5-panel.png` });
  check("no page errors", problems.length === 0, problems.slice(0, 3).join(" | "));
} catch (e) {
  fails++;
  console.log("ERROR", e);
} finally {
  await browser?.close();
  for (const id of ids) {
    await admin.from("player_vehicles").delete().eq("user_id", id);
    await admin.auth.admin.deleteUser(id);
  }
  console.log(fails ? `${fails} FAILED` : "ALL PASS");
}
