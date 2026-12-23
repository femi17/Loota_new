// Other hunters move smoothly (owner, 23 Dec 2026: "when the guest or the other part moves, it is not smooth as me
// moving on my screen. It skips, like jumping"). A player in free roam watches another hunter drive past at 12 m/s,
// heard on the live channel about once a second, with the uneven timing of a real phone network (0.6–1.5 s apart,
// sometimes two at once). Every frame, where the other is drawn is recorded:
//   1. they cover the ground (about 12 m/s on average);
//   2. smoothly: the speed from frame to frame stays even (no rush-then-stop each second);
//   3. no stops while they're moving;
//   4. a jump (700 m: thrown, or a ride ending) is drawn as a jump, not a slide across the map.
// LABEL=old|new to compare. The accounts are deleted.   BASE=http://localhost:3001 node scripts/tests/others-smooth-browser-test.mjs
import { createRequire } from "node:module";
import puppeteer from "puppeteer-core";
const app = createRequire(new URL("../../package.json", import.meta.url));
const { createClient } = app("@supabase/supabase-js");
const { createServerClient } = app("@supabase/ssr");
process.loadEnvFile(new URL("../../.env.local", import.meta.url));
const BASE = process.env.BASE ?? "http://localhost:3000";
const LABEL = process.env.LABEL ?? "new";
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const PUBLIC_KEY = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
const admin = createClient(url, process.env.SUPABASE_SECRET_KEY, { auth: { persistSession: false } });
const ago = (s) => new Date(Date.now() - s * 1000).toISOString();
const ids = [];
let browser, sender;
let fails = 0;
const check = (label, ok, extra = "") => { if (!ok) fails++; console.log(`${ok ? "PASS" : "FAIL"}  ${label}${extra ? `  (${extra})` : ""}`); };
const until = async (fn, ms = 20000, step = 300) => { for (let t = 0; t < ms; t += step) { const v = await fn(); if (v) return v; await wait(step); } return null; };
const HOME = { lng: 3.3787, lat: 6.5186 };
const AREA = `${Math.floor(HOME.lng / 0.02)}_${Math.floor(HOME.lat / 0.02)}`;
const M_LNG = 111320 * Math.cos((HOME.lat * Math.PI) / 180);
const user = async (tag) => {
  const email = `smooth-${tag}-${Date.now()}@example.com`, password = `T3st-${Math.random().toString(36).slice(2)}!`;
  const { data, error } = await admin.auth.admin.createUser({ email, password, email_confirm: true });
  if (error) throw error;
  ids.push(data.user.id);
  return { id: data.user.id, email, password };
};
// A seeded random, so old and new get the same network
let seed = 7;
const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);

try {
  const me = await user("watcher");
  await admin.from("profiles").update({ username: `Watch${Date.now() % 1000}`, home_lng: HOME.lng, home_lat: HOME.lat, home_set_at: new Date().toISOString(), is_admin: true, prize_eligible: false }).eq("id", me.id);
  await admin.from("player_positions").upsert({ user_id: me.id, lng: HOME.lng, lat: HOME.lat, mode: "walk", energy: 100, updated_at: ago(20) });
  const driver = await user("driver");
  const start = { lng: HOME.lng - 150 / M_LNG, lat: HOME.lat + 30 / 110574 };
  await admin.from("profiles").update({ username: `Driver${Date.now() % 1000}`, home_lng: HOME.lng, home_lat: HOME.lat, home_set_at: new Date().toISOString(), is_admin: true, prize_eligible: false }).eq("id", driver.id);
  await admin.from("player_positions").upsert({ user_id: driver.id, lng: start.lng, lat: start.lat, mode: "car", energy: 100, updated_at: new Date().toISOString() });

  const jar = new Map();
  const sc = createServerClient(url, PUBLIC_KEY, { cookies: { getAll: () => [...jar].map(([n, value]) => ({ name: n, value })), setAll: (list) => list.forEach(({ name: n, value }) => (value ? jar.set(n, value) : jar.delete(n))) } });
  await sc.auth.signInWithPassword({ email: me.email, password: me.password });
  browser = await puppeteer.launch({ executablePath: "C:/Program Files/Google/Chrome/Application/chrome.exe", headless: true, protocolTimeout: 300000, args: ["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"] });
  const problems = [];
  const game = await (await browser.createBrowserContext()).newPage();
  await game.setViewport({ width: 390, height: 844, deviceScaleFactor: 1, isMobile: true, hasTouch: true });
  game.on("pageerror", (e) => problems.push(e.message));
  await game.setCookie(...[...jar].map(([n, value]) => ({ name: n, value, domain: "localhost", path: "/" })));
  await game.evaluateOnNewDocument((id) => { try { localStorage.setItem(`loota:welcome:${id}`, "1"); } catch {} }, me.id);
  await game.goto(`${BASE}/play`, { waitUntil: "domcontentloaded", timeout: 180000 });
  await until(() => game.evaluate(() => !!window.__lootaMap && !!window.__lootaOthersAt).catch(() => false), 150000, 1000);
  await wait(6000);

  sender = createClient(url, PUBLIC_KEY, { auth: { persistSession: false } });
  await sender.auth.signInWithPassword({ email: driver.email, password: driver.password });
  await sender.realtime.setAuth();
  const ch = sender.channel(`hunters:${AREA}`, { config: { private: true, broadcast: { self: false } } });
  await new Promise((r) => { const t = setTimeout(r, 8000); ch.subscribe((st) => { if (st === "SUBSCRIBED") { clearTimeout(t); r(); } }); });
  const SPEED = 12;
  const t0 = Date.now();
  let jumpAt = null; // Date.now() when they're thrown 2 km
  const spot = (now) => {
    if (jumpAt && now >= jumpAt) return { lng: start.lng + 700 / M_LNG, lat: start.lat + 200 / 110574, heading: 90, moving: false };
    const s = Math.min(SPEED * ((now - t0) / 1000), 330);
    return { lng: start.lng + s / M_LNG, lat: start.lat, heading: 90, moving: s < 330 };
  };
  const send = (now) => { const p = spot(now); return ch.send({ type: "broadcast", event: "pos", payload: { id: driver.id, name: "x", look: {}, ...p, mode: "car", t: now } }); };
  let talking = true;
  const talk = (async () => {
    while (talking) {
      // A real network: mostly about a second apart, sometimes late, sometimes two arrive together
      const r = rnd();
      if (r < 0.15) {
        const a = Date.now();
        await wait(400 + rnd() * 400);
        await send(a); // sent then, arriving late
        await send(Date.now());
      } else await send(Date.now());
      await wait(600 + rnd() * 900);
    }
  })();
  const drawn = await until(() => game.evaluate((id) => window.__lootaOthersAt().some((o) => o.id === id), driver.id), 40000, 300);
  check("the driver is drawn", !!drawn);

  // Record where they're drawn, every frame, for 16 s while they drive
  await wait(2500);
  const frames = await game.evaluate((id) => new Promise((done) => {
    const out = [];
    const end = performance.now() + 16000;
    const step = () => {
      const o = window.__lootaOthersAt().find((x) => x.id === id);
      if (o) out.push([performance.now(), o.lng, o.lat]);
      if (performance.now() < end) requestAnimationFrame(step); else done(out);
    };
    requestAnimationFrame(step);
  }), driver.id);
  const speeds = [];
  for (let i = 1; i < frames.length; i++) {
    const dt = (frames[i][0] - frames[i - 1][0]) / 1000;
    if (dt <= 0) continue;
    const d = Math.hypot((frames[i][1] - frames[i - 1][1]) * M_LNG, (frames[i][2] - frames[i - 1][2]) * 110574);
    speeds.push(d / dt);
  }
  // Each third of a second: its average speed (frames vary in length; this is what the eye sees)
  const bins = [];
  for (let i = 0, j = 0; i < frames.length; i = j) {
    while (j < frames.length && frames[j][0] - frames[i][0] < 333) j++;
    if (j >= frames.length) break;
    const d = Math.hypot((frames[j][1] - frames[i][1]) * M_LNG, (frames[j][2] - frames[i][2]) * 110574);
    bins.push(d / ((frames[j][0] - frames[i][0]) / 1000));
  }
  const mean = bins.reduce((a, b) => a + b, 0) / bins.length;
  const sd = Math.sqrt(bins.reduce((a, b) => a + (b - mean) ** 2, 0) / bins.length);
  const stops = bins.filter((v) => v < SPEED * 0.25).length;
  const fastest = Math.max(...bins);
  console.log(`[${LABEL}] ${frames.length} frames; speed per 1/3 s: mean ${mean.toFixed(1)} m/s, spread ${sd.toFixed(1)} (${(sd / mean * 100).toFixed(0)}%), fastest ${fastest.toFixed(1)}, near-stops ${stops} of ${bins.length}`);
  check("1. they cover the ground (about 12 m/s)", mean > SPEED * 0.8 && mean < SPEED * 1.2, `${mean.toFixed(1)} m/s`);
  check("2. smoothly: the speed stays even (spread under 25%)", sd / mean < 0.25, `${(sd / mean * 100).toFixed(0)}%`);
  check("3. no stops while moving", stops === 0, `${stops} of ${bins.length}`);
  check("…never rushing (under 1.6× their speed)", fastest < SPEED * 1.6, `${fastest.toFixed(1)} m/s`);

  // 4. A jump of 700 m: there within a few seconds, without sliding through everything on the way
  jumpAt = Date.now();
  await admin.from("player_positions").update({ lng: start.lng + 700 / M_LNG, lat: start.lat + 200 / 110574, updated_at: new Date().toISOString() }).eq("user_id", driver.id);
  const path = await game.evaluate((id) => new Promise((done) => {
    const out = [];
    const end = performance.now() + 5000;
    const step = () => { const o = window.__lootaOthersAt().find((x) => x.id === id); if (o) out.push([o.lng, o.lat]); if (performance.now() < end) requestAnimationFrame(step); else done(out); };
    requestAnimationFrame(step);
  }), driver.id);
  const target = spot(Date.now());
  const midway = path.filter(([lng, lat]) => { const d = Math.hypot((lng - target.lng) * M_LNG, (lat - target.lat) * 110574); return d > 150 && d < 500; }).length;
  const last = path[path.length - 1];
  const there = last && Math.hypot((last[0] - target.lng) * M_LNG, (last[1] - target.lat) * 110574) < 30;
  check("4. a 700 m jump: drawn there, not slid across the map", there && midway <= 3, `${midway} frames on the way; ${there ? "there" : "not there"}`);

  talking = false;
  await talk;
  check("no page errors", problems.length === 0, problems.join(" / "));
} catch (e) {
  fails++;
  console.log("ERROR", e);
} finally {
  await browser?.close();
  if (sender) await sender.removeAllChannels();
  for (const id of ids) {
    await admin.from("hunter_motion").delete().eq("user_id", id);
    await admin.from("player_vehicles").delete().eq("user_id", id);
    const { error } = await admin.auth.admin.deleteUser(id);
    if (error) console.log("cleanup FAILED", id, error.message);
  }
  console.log(`test accounts deleted; ${fails ? `${fails} FAILED` : "all passed"}`);
  process.exit(fails ? 1 : 0);
}
