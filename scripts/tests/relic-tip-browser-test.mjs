// Relic tips (owner, 22 Dec 2026: "Some user collects relics and forget. In a place where it is necessary or useful.
// You can drop like a thankful thought… with a one click tap to activate it"). In Tokyo (nobody plays there):
//   1. free roam, tired (20% energy) with a Second Wind in the bag: the tip comes up; "Use" spends it;
//   2. a live test hunt (test_only: admins only), standing in Key 1's area (of 2) with a Lockdown Orb and a Sands of
//      Time: the Orb's tip comes first; "Not now" quiets it, and the Sands of Time's tip follows; "Use" readies it.
//   3. no golden minutes in the hunt's clock (switched off the same day).
// The hunt, the relics and the accounts are deleted after.   SHOTS=<folder> node scripts/tests/relic-tip-browser-test.mjs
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
const later = (s) => new Date(Date.now() + s * 1000).toISOString();
const ids = [];
let huntId = null, browser;
let fails = 0;
const check = (label, ok, extra = "") => { if (!ok) fails++; console.log(`${ok ? "PASS" : "FAIL"}  ${label}${extra ? `  (${extra})` : ""}`); };
const PLACE = { lng: 139.7005, lat: 35.6591 }; // Tokyo
const user = async (tag) => {
  const email = `relictip-${tag}-${Date.now()}@example.com`, password = `T3st-${Math.random().toString(36).slice(2)}!`;
  const { data } = await admin.auth.admin.createUser({ email, password, email_confirm: true });
  ids.push(data.user.id);
  // Test players are admins (a test_only hunt is theirs alone) and never prize winners
  await admin.from("profiles").update({ is_admin: true, prize_eligible: false, username: `Tip${tag}${Date.now() % 1000}`, home_lng: PLACE.lng, home_lat: PLACE.lat, home_set_at: new Date().toISOString() }).eq("id", data.user.id);
  return { id: data.user.id, email, password };
};
const signedIn = async (u) => {
  const jar = new Map();
  const c = createServerClient(url, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY, { cookies: {
    getAll: () => [...jar].map(([n, value]) => ({ name: n, value })),
    setAll: (list) => list.forEach(({ name: n, value }) => (value ? jar.set(n, value) : jar.delete(n))) } });
  await c.auth.signInWithPassword({ email: u.email, password: u.password });
  return jar;
};
const until = async (fn, ms = 30000) => { for (let t = 0; t < ms; t += 500) { const v = await fn(); if (v) return v; await wait(500); } return null; };

try {
  browser = await puppeteer.launch({ executablePath: "C:/Program Files/Google/Chrome/Application/chrome.exe", headless: true, protocolTimeout: 300000, args: ["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"] });
  const problems = [];
  const open = async (u, path) => {
    const page = await (await browser.createBrowserContext()).newPage();
    await page.setViewport({ width: 390, height: 844, deviceScaleFactor: 1, isMobile: true, hasTouch: true });
    page.on("pageerror", (e) => problems.push(e.message));
    const jar = await signedIn(u);
    await page.setCookie(...[...jar].map(([n, value]) => ({ name: n, value, domain: "localhost", path: "/" })));
    await page.evaluateOnNewDocument((id, h) => { try { localStorage.setItem(`loota:welcome:${id}`, "1"); if (h) localStorage.setItem(`loota:riddle-seen:${h}`, "1"); } catch {} }, u.id, huntId);
    await page.goto(`http://localhost:3000${path}`, { waitUntil: "domcontentloaded", timeout: 120000 });
    return page;
  };
  const tipOf = (page) => page.evaluate(() => document.querySelector("[data-relic-tip]")?.getAttribute("data-relic-tip") ?? null);
  const tap = (page, label) => page.evaluate((l) => { const b = document.querySelector(`[data-relic-tip] button[aria-label="${l}"]`); b?.click(); return !!b; }, label);

  // ---- 1. Free roam, tired, a Second Wind in the bag
  const a = await user("A");
  await admin.from("player_positions").upsert({ user_id: a.id, lng: PLACE.lng, lat: PLACE.lat, mode: "walk", energy: 20, updated_at: ago(20) });
  await admin.from("player_relics").insert({ user_id: a.id, relic: "second_wind", charges: 1, expires_at: later(7 * 86400) });
  const p1 = await open(a, "/play");
  const t1 = await until(() => tipOf(p1), 60000);
  check("tired with a Second Wind: its tip shows", t1 === "second_wind", String(t1));
  const words = await p1.evaluate(() => document.querySelector("[data-relic-tip]")?.textContent ?? "");
  check("…in plain words, with a Use button", /Second Wind/.test(words) && /\+50 energy/.test(words) && /Use/.test(words), words);
  await p1.screenshot({ path: `${OUT}/relic-tip-1.png` });
  check("…Use tapped", await tap(p1, "Use your Second Wind"));
  const spent = await until(async () => {
    const { data } = await admin.from("player_relics").select("charges").eq("user_id", a.id).eq("relic", "second_wind");
    return data?.every((r) => r.charges === 0) ? true : null;
  }, 15000);
  check("…the Second Wind is spent", !!spent);
  check("…and the tip has gone", !(await until(async () => ((await tipOf(p1)) === null ? null : true), 4000)));
  await p1.close();

  // ---- 2. In a live hunt's key area, with a Lockdown Orb and a Sands of Time
  const b = await user("B");
  await admin.from("player_positions").upsert({ user_id: b.id, lng: PLACE.lng, lat: PLACE.lat, mode: "walk", energy: 100, updated_at: ago(20) });
  const { data: hunt, error } = await admin.from("hunts").insert({ title: "Relic tip test (automated)", prize: "Nothing", winners: 1, starts_at: ago(3600), ends_at: later(3600), published: true, test_only: true, all_day: true }).select("id").single();
  if (error) throw error;
  huntId = hunt.id;
  const { error: kErr } = await admin.from("hunt_keys").insert([
    { hunt_id: huntId, n: 1, riddle: "Where?", category: "general", trial_kind: "sentries", area_lng: PLACE.lng, area_lat: PLACE.lat, area_radius_m: 500, spot_lng: PLACE.lng + 0.002, spot_lat: PLACE.lat + 0.001 },
    { hunt_id: huntId, n: 2, riddle: "And then?", category: "general", trial_kind: "sentries", area_lng: 139.2, area_lat: 35.2, area_radius_m: 500, spot_lng: 139.2, spot_lat: 35.2 },
  ]);
  if (kErr) throw kErr;
  const { error: pErr } = await admin.from("hunt_players").insert({ hunt_id: huntId, user_id: b.id, joined_at: ago(60), guess_n: 1, guess_name: "Test answer", guess_lng: PLACE.lng, guess_lat: PLACE.lat });
  if (pErr) throw pErr;
  await admin.from("player_relics").insert([
    { user_id: b.id, relic: "lockdown_orb", charges: 1, expires_at: later(7 * 86400) },
    { user_id: b.id, relic: "sands_of_time", charges: 1, expires_at: later(7 * 86400) },
  ]);
  const p2 = await open(b, `/play?hunt=${huntId}`);
  const t2 = await until(() => tipOf(p2), 90000);
  check("in Key 1's area (of 2) with a Lockdown Orb: its tip shows", t2 === "lockdown_orb", String(t2));
  await p2.screenshot({ path: `${OUT}/relic-tip-2.png` });
  check("…Not now tapped", await tap(p2, "Not now"));
  const t3 = await until(async () => { const t = await tipOf(p2); return t && t !== "lockdown_orb" ? t : null; }, 15000);
  check("…then the Sands of Time's tip", t3 === "sands_of_time", String(t3));
  check("…Use tapped", await tap(p2, "Use your Sands of Time"));
  const ready = await until(async () => {
    const { data } = await admin.from("player_relics").select("charges").eq("user_id", b.id).eq("relic", "sands_of_time");
    return data?.every((r) => r.charges === 0) ? true : null;
  }, 15000);
  check("…the Sands of Time is readied (spent from the bag)", !!ready);
  await wait(3000);
  check("…and no tip for it again (the Orb stays quiet too)", (await tipOf(p2)) === null, String(await tipOf(p2)));
  const { data: orb } = await admin.from("player_relics").select("charges").eq("user_id", b.id).eq("relic", "lockdown_orb");
  check("…the Orb was not used", orb?.[0]?.charges === 1);
  const clock = await p2.evaluate(() => document.querySelector('[role="timer"]')?.getAttribute("aria-label") ?? null);
  check("no golden minutes in the hunt's clock", !!clock && !/Golden/.test(clock), clock);
  await p2.screenshot({ path: `${OUT}/relic-tip-3.png` });
  check("no page errors", problems.length === 0, problems.slice(0, 3).join(" | "));
} catch (e) {
  fails++;
  console.log("ERROR", e);
} finally {
  await browser?.close();
  if (huntId) {
    await admin.from("hunt_players").delete().eq("hunt_id", huntId);
    await admin.from("hunt_keys").delete().eq("hunt_id", huntId);
    await admin.from("hunts").delete().eq("id", huntId);
  }
  for (const id of ids) {
    await admin.from("player_relics").delete().eq("user_id", id);
    await admin.auth.admin.deleteUser(id);
  }
  console.log(fails ? `${fails} FAILED` : "ALL PASS");
}
