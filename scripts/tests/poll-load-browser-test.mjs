// How hard one moving player leans on the server, and that the map stays smooth (owner, 21 Dec 2026: the database froze in
// busy moments under the game's questions; "make sure this would [not] cause any screen or map lagging. Make sure to
// confirm the fix before committing"). A tired walker in free roam in Yaba walks to the Akoka Road bus stop (about 800 m),
// then on to the park beside it (a place to rest). All the way:
//   - every question the page sends the server, by name (per minute);
//   - the map's frames: the average rate, the slowest second, the frames over 50 ms;
//   - each time a place or stop button comes or goes (Take a bus, Rest at…, Eat at…), and how far from the stop or park:
//     at each, "Take a bus" and then "Rest at Park" must come on arrival, as soon as with the old code.
// Then the tab is hidden for 30 s (another in front): which questions still go (the walk's own saves must), and the
// world's news is asked again at once on the return.
// Run it on the old code and the new to compare:  LABEL=new SHOTS=<folder> node scripts/tests/poll-load-browser-test.mjs
// It writes <SHOTS>/poll-<LABEL>.json. No hunt is made; the test player (an admin, never a prize winner) is deleted.
import { createRequire } from "node:module";
import { writeFileSync } from "node:fs";
import puppeteer from "puppeteer-core";
const app = createRequire(new URL("../../package.json", import.meta.url));
const { createClient } = app("@supabase/supabase-js");
const { createServerClient } = app("@supabase/ssr");
process.loadEnvFile(new URL("../../.env.local", import.meta.url));
const OUT = process.env.SHOTS ?? (await import("node:os")).tmpdir();
const LABEL = process.env.LABEL ?? "run";
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const admin = createClient(url, process.env.SUPABASE_SECRET_KEY, { auth: { persistSession: false } });
const ago = (s) => new Date(Date.now() - s * 1000).toISOString();
let id = null, browser;
let fails = 0;
const check = (label, ok, extra = "") => { if (!ok) fails++; console.log(`${ok ? "PASS" : "FAIL"}  ${label}${extra ? `  (${extra})` : ""}`); };
const HOME = { lng: 3.3787, lat: 6.5186 }; // Yaba
const STOP = { lng: 3.385494, lat: 6.520889 }; // Akoka Road bus stop
const PARK = { lng: 3.38617, lat: 6.518066 }; // Park (a place to rest), 330 m on
const metres = (a, b) => Math.hypot((a.lng - b.lng) * 110400, (a.lat - b.lat) * 110574);

async function until(page, fn, arg, ms = 30000) {
  for (let t = 0; t < ms; t += 400) { if (await page.evaluate(fn, arg).catch(() => false)) return true; await wait(400); }
  return false;
}

try {
  const email = `pollload-${Date.now()}@example.com`, password = `T3st-${Math.random().toString(36).slice(2)}!`;
  const { data } = await admin.auth.admin.createUser({ email, password, email_confirm: true });
  id = data.user.id;
  await admin.from("profiles").update({ home_lng: HOME.lng, home_lat: HOME.lat, home_set_at: new Date().toISOString(), is_admin: true, prize_eligible: false }).eq("id", id);
  await admin.from("player_positions").upsert({ user_id: id, lng: HOME.lng, lat: HOME.lat, mode: "walk", energy: 50, updated_at: ago(30) });
  // No road events in this test (one "just happened").
  await admin.from("road_events").insert({ user_id: id, kind: "traveller", npc: "Probe", resolved_at: new Date(Date.now() + 3600e3).toISOString(), created_at: new Date(Date.now() + 3600e3).toISOString() });
  const jar = new Map();
  const c = createServerClient(url, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY, { cookies: {
    getAll: () => [...jar].map(([n, value]) => ({ name: n, value })),
    setAll: (list) => list.forEach(({ name: n, value }) => (value ? jar.set(n, value) : jar.delete(n))) } });
  await c.auth.signInWithPassword({ email, password });
  browser = await puppeteer.launch({ executablePath: "C:/Program Files/Google/Chrome/Application/chrome.exe", headless: true, protocolTimeout: 300000, args: ["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"] });
  const page = await browser.newPage();
  await page.setViewport({ width: 844, height: 390, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  const problems = [];
  page.on("pageerror", (e) => problems.push(e.message));
  // Every question to the server: its name and when
  const asked = [];
  page.on("request", (r) => {
    const m = r.url().match(/\/rest\/v1\/(?:rpc\/)?([a-z_0-9]+)/);
    if (m && r.url().startsWith(url)) asked.push({ t: Date.now(), name: m[1] });
  });
  await page.setCookie(...[...jar].map(([n, value]) => ({ name: n, value, domain: "localhost", path: "/" })));
  await page.evaluateOnNewDocument((uid) => {
    try { localStorage.setItem(`loota:welcome:${uid}`, "1"); } catch {}
    // The map's frames, and the buttons for places and stops (sampled four times a second, with where the hunter is)
    window.__frames = [];
    window.__samples = [];
    let last = 0;
    const tick = (t) => { if (last) window.__frames.push([Date.now(), t - last]); last = t; requestAnimationFrame(tick); };
    requestAnimationFrame(tick);
    const WANT = /take a (bus|train)|fly from here|eat at|rest at|jerry can|tyre|mechanic/i;
    setInterval(() => {
      if (!window.__lootaPos) return;
      const labels = [...document.querySelectorAll("button")]
        .filter((b) => b.offsetParent !== null)
        .map((b) => `${b.innerText} ${b.getAttribute("aria-label") ?? ""}`.trim().replace(/\s+/g, " "))
        .filter((s) => s && s.length < 60 && WANT.test(s));
      window.__samples.push({ t: Date.now(), pos: window.__lootaPos(), labels: [...new Set(labels)].sort() });
    }, 250);
  }, id);
  await page.goto("http://localhost:3000/play", { waitUntil: "domcontentloaded", timeout: 120000 });
  await until(page, () => !!document.querySelector('[data-tool="directions"]') && !!window.__lootaRoad?.(), null, 90000);
  await wait(6000); // the roads around loaded
  await page.evaluate(() => document.querySelector('[role="dialog"] button[aria-label="Close"]')?.click());
  await page.evaluate(() => [...document.querySelectorAll("button")].find((b) => /^skip$/i.test(b.innerText.trim()))?.click());

  // Each leg: the way by the map's own click event; walked till there (within 30 m, or stopped), then 8 s standing
  const legs = [];
  let t0 = 0, p0 = null;
  for (const [name, to] of [["the bus stop", STOP], ["the park", PARK]]) {
    await page.evaluate((t) => window.__lootaMap.fire("click", { lngLat: t, point: window.__lootaMap.project([t.lng, t.lat]), originalEvent: { target: window.__lootaMap.getCanvas() } }), to);
    const going = await until(page, () => document.querySelector("button[data-drive]")?.getAttribute("data-drive") === "on", null, 30000);
    check(`sets off for ${name}`, going);
    if (!t0) {
      t0 = Date.now();
      p0 = await page.evaluate(() => window.__lootaPos());
      await page.evaluate(() => { window.__frames = []; window.__samples = []; });
    }
    let arrivedAt = 0;
    for (let i = 0; i < 300 && !arrivedAt; i++) {
      await wait(1000);
      const st = await page.evaluate(() => ({ pos: window.__lootaPos(), drive: document.querySelector("button[data-drive]")?.getAttribute("data-drive") ?? null }));
      if (metres(st.pos, to) < 30 || st.drive !== "on") arrivedAt = Date.now();
    }
    await wait(8000);
    legs.push({ name, to, arrivedAt, pos: await page.evaluate(() => window.__lootaPos()) });
  }
  const t1 = Date.now();
  const p1 = await page.evaluate(() => window.__lootaPos());
  const { frames, samples } = await page.evaluate(() => ({ frames: window.__frames, samples: window.__samples }));
  await page.screenshot({ path: `${OUT}/poll-${LABEL}.png` });

  // The questions while shown, per minute
  const shown = asked.filter((a) => a.t >= t0 && a.t <= t1);
  const perMin = {};
  for (const a of shown) perMin[a.name] = (perMin[a.name] ?? 0) + 1;
  for (const k of Object.keys(perMin)) perMin[k] = +(perMin[k] * 60_000 / (t1 - t0)).toFixed(1);
  const total = +(shown.length * 60_000 / (t1 - t0)).toFixed(1);

  // The frames
  const dts = frames.map((f) => f[1]);
  const avgFps = dts.length ? 1000 / (dts.reduce((s, d) => s + d, 0) / dts.length) : 0;
  const bySecond = new Map();
  for (const [at] of frames) { const s = Math.floor(at / 1000); bySecond.set(s, (bySecond.get(s) ?? 0) + 1); }
  const secs = [...bySecond.values()].slice(1, -1);
  const worstSecond = secs.length ? Math.min(...secs) : 0;
  const longFrames = dts.filter((d) => d > 50).length;
  // When the slow frames came (seconds into the walk, and how long each)
  const slowAt = frames.filter((f) => f[1] > 50).map((f) => `${Math.round((f[0] - t0) / 100) / 10}s:${Math.round(f[1])}ms`);
  const sorted = [...dts].sort((a, b) => a - b);
  const p95 = sorted.length ? sorted[Math.floor(sorted.length * 0.95)] : 0;

  // The place and stop buttons: each change, when, and how far from the bus stop and the park
  const changes = [];
  let prev = null;
  for (const s of samples) {
    const key = s.labels.join(" | ");
    if (key !== prev) changes.push({ s: Math.round((s.t - t0) / 100) / 10, toStop: Math.round(metres(s.pos, STOP)), toPark: Math.round(metres(s.pos, PARK)), labels: s.labels });
    prev = key;
  }
  // How long after reaching each the button came (from the samples)
  const cameAfter = (leg, re) => {
    const first = samples.find((s) => s.t >= leg.arrivedAt - 15000 && s.labels.some((l) => re.test(l)));
    return first ? Math.round((first.t - leg.arrivedAt) / 100) / 10 : null;
  };
  const busAfter = cameAfter(legs[0], /take a bus/i), restAfter = cameAfter(legs[1], /rest at/i);
  console.log(`legs: ${legs.map((l) => `${l.name} ${Math.round(metres(l.pos, l.to))} m off`).join(", ")}; "Take a bus" ${busAfter} s after arriving, "Rest at" ${restAfter} s`);
  const walked = Math.round(Math.hypot((p1.lng - p0.lng) * 110400, (p1.lat - p0.lat) * 110574));
  console.log(`walked ${walked} m (straight line) in ${Math.round((t1 - t0) / 1000)} s`);
  console.log(`questions: ${total}/min`, JSON.stringify(Object.fromEntries(Object.entries(perMin).sort((a, b) => b[1] - a[1]))));
  console.log(`frames: ${avgFps.toFixed(1)} fps on average, slowest second ${worstSecond}, p95 ${p95.toFixed(1)} ms, ${longFrames} over 50 ms ${slowAt.join(" ")}`);
  console.log("buttons along the way:", JSON.stringify(changes));

  // Hidden: walking back to the bus stop, another tab in front for 30 s
  await page.evaluate((t) => window.__lootaMap.fire("click", { lngLat: t, point: window.__lootaMap.project([t.lng, t.lat]), originalEvent: { target: window.__lootaMap.getCanvas() } }), STOP);
  await until(page, () => document.querySelector("button[data-drive]")?.getAttribute("data-drive") === "on", null, 30000);
  const other = await browser.newPage();
  await other.goto("about:blank");
  await other.bringToFront();
  await wait(1500);
  const state = await page.evaluate(() => document.visibilityState);
  const h0 = Date.now();
  await wait(30_000);
  const h1 = Date.now();
  const hiddenAsked = {};
  for (const a of asked.filter((x) => x.t >= h0 && x.t <= h1)) hiddenAsked[a.name] = (hiddenAsked[a.name] ?? 0) + 1;
  console.log(`hidden (${state}) for 30 s, questions:`, JSON.stringify(hiddenAsked));
  await page.bringToFront();
  const back = Date.now();
  await wait(3000);
  const newsBack = asked.some((a) => a.name === "world_news" && a.t >= back && a.t <= back + 3000);

  writeFileSync(`${OUT}/poll-${LABEL}.json`, JSON.stringify({ label: LABEL, busAfter, restAfter, walked, seconds: (t1 - t0) / 1000, total, perMin, avgFps, worstSecond, p95, longFrames, changes, hidden: { state, asked: hiddenAsked }, newsBack }, null, 2));
  check("it walked to the bus stop and the park", legs.every((l) => metres(l.pos, l.to) < 80), legs.map((l) => `${Math.round(metres(l.pos, l.to))} m`).join(", "));
  check('at the bus stop: "Take a bus" came within 4 s of arriving', busAfter !== null && busAfter <= 4, String(busAfter));
  check('at the park: "Rest at…" came within 4 s of arriving', restAfter !== null && restAfter <= 4, String(restAfter));
  check("no page errors", problems.length === 0, problems.join(" / "));
  if (process.env.EXPECT_NEW) {
    check("hidden: the world's news waits (not asked)", state === "hidden" && !hiddenAsked.world_news, JSON.stringify(hiddenAsked));
    check("hidden: the walk is still saved (save_position / motion_put)", (hiddenAsked.save_position ?? 0) + (hiddenAsked.motion_put ?? 0) > 0, JSON.stringify(hiddenAsked));
    check("back on the game: the world's news asked at once", newsBack);
  }
} catch (e) {
  fails++;
  console.log("ERROR", e);
} finally {
  await browser?.close();
  if (id) {
    await admin.from("road_events").delete().eq("user_id", id);
    await admin.auth.admin.deleteUser(id);
  }
  console.log(`test player deleted; ${fails ? `${fails} FAILED` : "all passed"}`);
  process.exit(fails ? 1 : 0);
}
