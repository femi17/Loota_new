// Load test, step 1 (owner, 22 Dec 2026: "do the test with 60 players" before the Christmas hunt): one real player in a
// hunt, in a real browser, records every question the game sends the database (method, path, body, when, status, size)
// while they open the hunt, walk about 1 km in two legs and stand. load-replay.mjs then plays it back as 60 players.
// The hunt is test_only ("(automated)", hidden from players, no emails: test-only hunts are skipped and it has already
// started); the test player (an admin, never a prize winner) and the hunt are deleted afterwards.
// Needs the dev server on :3000.  Run: REC=<file.json> node scripts/tests/load-record.mjs
import { createRequire } from "node:module";
import { writeFileSync } from "node:fs";
import puppeteer from "puppeteer-core";
const app = createRequire(new URL("../../package.json", import.meta.url));
const { createClient } = app("@supabase/supabase-js");
const { createServerClient } = app("@supabase/ssr");
process.loadEnvFile(new URL("../../.env.local", import.meta.url));
const REC = process.env.REC ?? `${(await import("node:os")).tmpdir()}/loota-load-rec.json`;
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const admin = createClient(url, process.env.SUPABASE_SECRET_KEY, { auth: { persistSession: false } });
const ago = (s) => new Date(Date.now() - s * 1000).toISOString();
const HOME = { lng: 3.3787, lat: 6.5186 }; // Yaba
const LEGS = [{ lng: 3.3832, lat: 6.5221 }, { lng: 3.3871, lat: 6.5172 }]; // ~600 m, then ~700 m
const LOCKED = { guess_n: 1, guess_name: "Test answer", guess_lng: 0, guess_lat: 0 };
const ids = [];
let huntId = null, browser;

async function until(page, fn, ms = 30000) {
  for (let t = 0; t < ms; t += 400) { if (await page.evaluate(fn).catch(() => false)) return true; await wait(400); }
  return false;
}

try {
  const email = `loadrec-${Date.now()}@example.com`, password = `T3st-${Math.random().toString(36).slice(2)}!`;
  const { data, error } = await admin.auth.admin.createUser({ email, password, email_confirm: true });
  if (error) throw error;
  const id = data.user.id;
  ids.push(id);
  await admin.from("profiles").update({ username: `rec_${Date.now() % 1000}`, home_lng: HOME.lng, home_lat: HOME.lat, home_set_at: new Date().toISOString(), is_admin: true, prize_eligible: false }).eq("id", id);
  await admin.from("player_positions").upsert({ user_id: id, lng: HOME.lng, lat: HOME.lat, mode: "walk", energy: 90, updated_at: ago(30) });
  await admin.from("road_events").insert({ user_id: id, kind: "traveller", npc: "Probe", resolved_at: new Date(Date.now() + 3600e3).toISOString(), created_at: new Date(Date.now() + 3600e3).toISOString() });
  const { data: hunt, error: hErr } = await admin.from("hunts")
    .insert({ title: "Load test (automated)", prize: "none", winners: 1, starts_at: ago(3600), ends_at: new Date(Date.now() + 2 * 3600e3).toISOString(), published: true, test_only: true, all_day: true, questions_per_trial: 2, seconds_per_question: 15 })
    .select("id").single();
  if (hErr) throw hErr;
  huntId = hunt.id;
  const spots = [[3.39, 6.56], [3.37, 6.53], [3.40, 6.50], [3.35, 6.52], [3.38, 6.48]];
  await admin.from("hunt_keys").insert(spots.map(([lng, lat], i) => ({ hunt_id: huntId, n: i + 1, riddle: `Test riddle ${i + 1}`, category: "general", area_lng: lng, area_lat: lat, area_radius_m: 300, spot_lng: lng, spot_lat: lat })));
  await admin.from("hunt_players").insert({ hunt_id: huntId, user_id: id, ...LOCKED });

  const jar = new Map();
  const c = createServerClient(url, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY, { cookies: {
    getAll: () => [...jar].map(([n, value]) => ({ name: n, value })),
    setAll: (list) => list.forEach(({ name: n, value }) => (value ? jar.set(n, value) : jar.delete(n))) } });
  await c.auth.signInWithPassword({ email, password });

  browser = await puppeteer.launch({ executablePath: "C:/Program Files/Google/Chrome/Application/chrome.exe", headless: true, protocolTimeout: 300000, args: ["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"] });
  const page = await browser.newPage();
  await page.setViewport({ width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  const problems = [];
  page.on("pageerror", (e) => problems.push(e.message));
  const navs = [];
  page.on("framenavigated", (fr) => { if (fr === page.mainFrame() && t0) navs.push(`${((Date.now() - t0) / 1000).toFixed(0)} s ${fr.url()}`); });
  let t0 = 0;
  const reqs = [];
  const other = {};
  const byReq = new Map();
  page.on("request", (r) => {
    const u = r.url();
    if (u.startsWith(url + "/rest/v1/")) {
      const h = r.headers();
      const keep = {};
      for (const k of ["prefer", "accept", "content-profile", "accept-profile", "content-type", "range", "range-unit"]) if (h[k]) keep[k] = h[k];
      const e = { t: t0 ? Date.now() - t0 : 0, method: r.method(), path: u.slice(url.length), body: r.postData() ?? null, headers: keep, status: null, bytes: null, ms: null, at: Date.now() };
      reqs.push(e);
      byReq.set(r, e);
    } else if (u.startsWith(url) || u.includes("localhost:3000/api/")) {
      const k = u.startsWith(url) ? u.slice(url.length).split("?")[0].replace(/[0-9a-f-]{36}/g, ":id") : u.replace(/^.*localhost:3000/, "").split("?")[0];
      other[k] = (other[k] ?? 0) + 1;
    }
  });
  page.on("requestfinished", async (r) => {
    const e = byReq.get(r);
    if (!e) return;
    const res = r.response();
    e.status = res?.status() ?? null;
    e.ms = Date.now() - e.at;
    try { e.bytes = (await res.buffer()).length; } catch { e.bytes = null; }
  });
  page.on("requestfailed", (r) => { const e = byReq.get(r); if (e) e.status = -1; });

  await page.setCookie(...[...jar].map(([n, value]) => ({ name: n, value, domain: "localhost", path: "/" })));
  await page.evaluateOnNewDocument((uid, h) => {
    try { localStorage.setItem(`loota:welcome:${uid}`, "1"); localStorage.setItem(`loota:riddle-seen:${h}`, "1"); } catch {}
  }, id, huntId);
  t0 = Date.now();
  await page.goto(`http://localhost:3000/play?hunt=${huntId}`, { waitUntil: "domcontentloaded", timeout: 120000 });
  for (const r of reqs) r.t = Math.max(0, r.at - t0);
  const ready = await until(page, () => !!window.__lootaMap && !!window.__lootaPos, 90000);
  console.log(`map ready: ${ready} after ${((Date.now() - t0) / 1000).toFixed(0)} s`);
  await wait(15000);
  await page.evaluate(() => document.querySelector('[role="dialog"] button[aria-label="Close"]')?.click());
  await page.evaluate(() => [...document.querySelectorAll("button")].find((b) => /^skip$/i.test(b.innerText.trim()))?.click());
  for (const to of LEGS) {
    await page.evaluate((t) => window.__lootaMap.fire("click", { lngLat: t, point: window.__lootaMap.project([t.lng, t.lat]), originalEvent: { target: window.__lootaMap.getCanvas() } }), to).catch((e) => console.log("leg click:", e.message));
    const going = await until(page, () => document.querySelector("button[data-drive]")?.getAttribute("data-drive") === "on", 30000);
    console.log(`leg to ${to.lng},${to.lat}: walking ${going}`);
    for (let i = 0; i < 150; i++) {
      await wait(1000);
      const drive = await page.evaluate(() => document.querySelector("button[data-drive]")?.getAttribute("data-drive") ?? null).catch(() => "gone");
      if (drive !== "on") break;
    }
    await wait(5000);
  }
  await wait(30000); // standing
  const seconds = (Date.now() - t0) / 1000;
  await wait(3000); // the last answers in
  const perMin = {};
  for (const r of reqs) { const n = r.path.match(/^\/rest\/v1\/(?:rpc\/)?([a-z_0-9]+)/)?.[1] ?? r.path; perMin[n] = (perMin[n] ?? 0) + 1; }
  for (const k of Object.keys(perMin)) perMin[k] = +(perMin[k] * 60 / seconds).toFixed(1);
  const bytes = reqs.reduce((s, r) => s + (r.bytes ?? 0), 0);
  const bad = reqs.filter((r) => r.status == null || r.status >= 400 || r.status < 0).map((r) => `${r.status} ${r.method} ${r.path.slice(0, 80)}`);
  writeFileSync(REC, JSON.stringify({ recorder: id, huntId, home: HOME, seconds, reqs, other, perMin, bytes }, null, 1));
  console.log(`recorded ${reqs.length} database requests in ${seconds.toFixed(0)} s (${(reqs.length * 60 / seconds).toFixed(0)}/min, ${(bytes / 1024).toFixed(0)} KB of answers)`);
  console.log("per minute:", JSON.stringify(Object.fromEntries(Object.entries(perMin).sort((a, b) => b[1] - a[1]))));
  console.log("not to the database API (not replayed):", JSON.stringify(other));
  console.log(`failed answers: ${bad.length}`, bad.slice(0, 8).join(" | "));
  console.log("navigations:", navs.join(" | "));
  console.log(`page errors: ${problems.length}`, problems.slice(0, 3).join(" / "));
  console.log(`saved ${REC}`);
} catch (e) {
  console.log("ERROR", e.message);
} finally {
  await browser?.close().catch(() => {});
  if (huntId) await admin.from("hunts").delete().eq("id", huntId);
  for (const id of ids) { const { error } = await admin.auth.admin.deleteUser(id); if (error) console.log("delete user:", error.message); }
  const { count } = await admin.from("hunts").select("id", { count: "exact", head: true }).ilike("title", "%(automated)%");
  console.log(`cleaned up (automated hunts left: ${count})`);
}
