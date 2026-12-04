// The welcome video, part 1 (owner, 4 Dec 2026: "record a video in broadcast, that makes the user ride on the bicycle…
// with a voice over script welcomes the user to loota"), on the game at localhost:3000 and the live database. A throwaway
// hunter ("YourName") on a bicycle in a throwaway hunt sets off from Yaba by themselves (their own game, a phone); the
// owner's broadcast follows them in daylight (?sky=day). Only that page's own frames are kept (Chrome's screencast of the
// page: never the screen), with their times, in OUT/frames. Part 2 (welcome-compose.mjs) makes the video. Deleted after.
//   OUT=<folder> SECONDS=70 node scripts/video/welcome-record.mjs
import { createRequire } from "node:module";
import { mkdir, writeFile } from "node:fs/promises";
import puppeteer from "puppeteer-core";
const app = createRequire(new URL("../../package.json", import.meta.url));
const { createClient } = app("@supabase/supabase-js");
const { createServerClient } = app("@supabase/ssr");
process.loadEnvFile(new URL("../../.env.local", import.meta.url));
const OUT = process.env.OUT;
const SECONDS = Number(process.env.SECONDS ?? 70);
// The hunter's game on the development server (it lets a script tap the map); the broadcast on a production build (smoother)
const GAME = process.env.GAME ?? "http://localhost:3000";
const SHOW = process.env.SHOW ?? "http://localhost:3001";
const ZOOM = process.env.ZOOM ?? "18.5";
if (!OUT) throw new Error("OUT=<folder>");
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const admin = createClient(url, process.env.SUPABASE_SECRET_KEY, { auth: { persistSession: false } });
const ago = (s) => new Date(Date.now() - s * 1000).toISOString();
// Where they ride from and to: START / TARGET as "lng,lat" (default: Yaba, 7 km north-west up Ikorodu Road)
const point = (v, d) => { const [lng, lat] = (v ?? d).split(",").map(Number); return { lng, lat }; };
const start = point(process.env.START, "3.3787,6.5186");
const target = point(process.env.TARGET, "3.3560,6.5800");
const ids = [];
let huntId = null, browser, browser2;
const launch = () => puppeteer.launch({ executablePath: "C:/Program Files/Google/Chrome/Application/chrome.exe", headless: true, protocolTimeout: 600000, args: ["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"] });
const user = async (tag) => {
  const email = `welcome-${tag}-${Date.now()}@example.com`, password = `T3st-${Math.random().toString(36).slice(2)}!`;
  const { data } = await admin.auth.admin.createUser({ email, password, email_confirm: true });
  ids.push(data.user.id);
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
const open = async (b, jar, origin, path, viewport, uid) => {
  const page = await (await b.createBrowserContext()).newPage();
  await page.setViewport(viewport);
  page.on("pageerror", (e) => console.log("page error:", e.message));
  await page.setCookie(...[...jar].map(([n, value]) => ({ name: n, value, domain: "localhost", path: "/" })));
  if (uid) await page.evaluateOnNewDocument((id) => { try { localStorage.setItem(`loota:welcome:${id}`, "1"); } catch {} }, uid);
  await page.goto(`${origin}${path}`, { waitUntil: "domcontentloaded", timeout: 120000 });
  return page;
};

try {
  await mkdir(`${OUT}/frames`, { recursive: true });
  const owner = await user("owner");
  await admin.from("profiles").update({ is_admin: true }).eq("id", owner.id);
  const hunter = await user("hunter");
  const name = process.env.NAME ?? "YourName";
  const look = { skin: "#8D5524", hair: "afro", hairColour: "#1B120C", top: "hoodie", topColour: "#F4B41A", bottomsColour: "#1D2A44", extra: "cap" };
  const { error: pe } = await admin.from("profiles").update({ username: name, avatar: look, home_lng: start.lng, home_lat: start.lat, home_set_at: new Date().toISOString() }).eq("id", hunter.id);
  if (pe) console.log("profile:", pe.message);
  await admin.from("player_positions").upsert({ user_id: hunter.id, lng: start.lng, lat: start.lat, mode: "bicycle", energy: 100, updated_at: ago(20) });
  await admin.from("player_vehicles").insert({ user_id: hunter.id, kind: "bicycle", lng: start.lng, lat: start.lat, in_use: true, fuel: 100, tyre: 100, engine: 100, light: true, helmet: true, registered: true, insured: true });
  const { data: hunt, error } = await admin.from("hunts").insert({ title: "Welcome to Loota", prize: "₦100,000", winners: 1, starts_at: ago(3600), ends_at: new Date(Date.now() + 3600e3).toISOString(), published: true, all_day: true }).select("id").single();
  if (error) throw error;
  huntId = hunt.id;
  await admin.from("hunt_keys").insert({ hunt_id: huntId, n: 1, riddle: "Where?", category: "general", trial_kind: "sentries", area_lng: 3.30, area_lat: 6.60, area_radius_m: 500, spot_lng: 3.30, spot_lat: 6.60 });
  await admin.from("hunt_players").insert({ hunt_id: huntId, user_id: hunter.id, joined_at: ago(60) });
  // No roadside stops on the way (a traveller already met, for the next hour)
  await admin.from("road_events").insert({ user_id: hunter.id, kind: "traveller", npc: "Probe", resolved_at: new Date(Date.now() + 3600e3).toISOString(), created_at: new Date(Date.now() + 3600e3).toISOString() });

  browser = await launch();
  browser2 = await launch();
  const game = await open(browser, await signedIn(hunter), GAME, `/play?hunt=${huntId}`, { width: 320, height: 568, deviceScaleFactor: 1, isMobile: true, hasTouch: true }, hunter.id); // (small: less work beside the broadcast)
  // The opening scene (the Masquerade's welcome): skipped
  for (let i = 0; i < 30; i++) {
    await wait(1000);
    const skipped = await game.evaluate(() => { const b = [...document.querySelectorAll("button")].find((x) => /^Skip/.test(x.textContent?.trim() ?? "")); b?.click(); return !!b; });
    if (skipped || (await game.evaluate(() => !!window.__lootaMap))) break;
  }
  const ready = await game.waitForFunction(() => !!window.__lootaMap, { timeout: 120000 }).then(() => true).catch(() => false);
  if (!ready) { await game.screenshot({ path: `${OUT}/game-not-ready.png` }); throw new Error(`the game didn't load: ${game.url()}`); }
  await wait(8000);
  await game.evaluate((t) => {
    const m = window.__lootaMap;
    m.fire("click", { lngLat: t, point: m.project([t.lng, t.lat]), originalEvent: { target: m.getCanvas() } });
  }, target);
  let moving = false;
  for (let i = 0; i < 160 && !moving; i++) { await wait(500); moving = ((await game.evaluate(() => window.__lootaPos?.().v ?? 0)) > 1); }
  console.log("riding:", moving);
  const show = await open(browser2, await signedIn(owner), SHOW, `/broadcast?hunt=${huntId}&sky=day&zoom=${ZOOM}`, { width: 1280, height: 720, deviceScaleFactor: Number(process.env.DPR ?? 1.5) });
  await wait(15000);
  await show.evaluate((n) => [...document.querySelectorAll("button")].find((x) => x.textContent?.includes(n))?.click(), name);
  await wait(12000);
  // Clean for the video: the controls and the news ticker along the bottom go (the map's credits stay)
  const hidden = await show.evaluate(() => {
    let n = 0;
    for (const el of document.querySelectorAll("body *")) {
      if (el.closest(".maplibregl-ctrl-attrib, .maplibregl-ctrl, canvas")) continue;
      const r = el.getBoundingClientRect();
      const style = getComputedStyle(el);
      if (r.top > innerHeight - 140 && r.height > 0 && r.height < 120 && (style.position === "absolute" || style.position === "fixed")) { el.style.visibility = "hidden"; n++; }
    }
    return n;
  });
  console.log("hidden along the bottom:", hidden);
  await show.screenshot({ path: `${OUT}/still-start.png` });

  // The page's own frames, with their times
  const cdp = await show.createCDPSession();
  const index = [];
  let n = 0;
  cdp.on("Page.screencastFrame", async ({ data, metadata, sessionId }) => {
    const file = `${String(n++).padStart(5, "0")}.jpg`;
    index.push({ file, t: metadata.timestamp });
    void writeFile(`${OUT}/frames/${file}`, Buffer.from(data, "base64"));
    await cdp.send("Page.screencastFrameAck", { sessionId }).catch(() => undefined);
  });
  await cdp.send("Page.startScreencast", { format: "jpeg", quality: 85, maxWidth: 1920, maxHeight: 1080, everyNthFrame: Number(process.env.NTH ?? 2) });
  for (let s = 0; s < SECONDS; s += 10) {
    await wait(10000);
    console.log(`${s + 10} s: ${n} frames`);
  }
  await cdp.send("Page.stopScreencast");
  await wait(1000);
  await writeFile(`${OUT}/frames/index.json`, JSON.stringify(index));
  const gaps = index.slice(1).map((f, k) => f.t - index[k].t).sort((a, b) => a - b);
  console.log(`frame gaps: median ${Math.round(gaps[gaps.length >> 1] * 1000)} ms, worst ${Math.round(gaps[gaps.length - 1] * 1000)} ms, over 100 ms: ${gaps.filter((g) => g > 0.1).length}`);
  
  await show.screenshot({ path: `${OUT}/still-end.png` });
  const span = index.length > 1 ? index[index.length - 1].t - index[0].t : 0;
  console.log(`${index.length} frames over ${span.toFixed(1)} s (${(index.length / span).toFixed(1)} a second)`);
} catch (e) {
  console.log("FAILED", e);
} finally {
  await browser?.close();
  await browser2?.close();
  if (huntId) {
    await admin.from("hunt_players").delete().eq("hunt_id", huntId);
    await admin.from("hunt_keys").delete().eq("hunt_id", huntId);
    await admin.from("hunts").delete().eq("id", huntId);
  }
  for (const id of ids) {
    await admin.from("road_events").delete().eq("user_id", id);
    await admin.from("player_vehicles").delete().eq("user_id", id);
    await admin.from("player_positions").delete().eq("user_id", id);
    await admin.auth.admin.deleteUser(id);
  }
  console.log("throwaway hunt and accounts deleted");
  process.exit(0);
}
