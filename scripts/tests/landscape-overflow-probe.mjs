// Probe: on a sideways Android phone, does anything make /play taller than the screen (owner, 21 Dec 2026: "The screen
// now scrolls vertically on fullscreen… the stop button is partially cut off")? Free roam, a way drawn (STOP shows).
// Prints the page's height against the screen's, and every element that reaches below the screen. Player deleted.
import { createRequire } from "node:module";
import puppeteer from "puppeteer-core";
import fs from "node:fs";
const app = createRequire(new URL("../../package.json", import.meta.url));
const { createClient } = app("@supabase/supabase-js");
const { createServerClient } = app("@supabase/ssr");
process.loadEnvFile(new URL("../../.env.local", import.meta.url));
const OUT = process.env.SHOTS ?? (await import("node:os")).tmpdir();
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const admin = createClient(url, process.env.SUPABASE_SECRET_KEY, { auth: { persistSession: false } });
const ANDROID = "Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130 Mobile Safari/537.36";
const HOME = { lng: 3.3787, lat: 6.5186 };
const W = Number(process.env.W ?? 800), H = Number(process.env.H ?? 360);
let id = null, browser, huntId = null;
const ago = (s) => new Date(Date.now() - s * 1000).toISOString();
const ahead = (s) => new Date(Date.now() + s * 1000).toISOString();
async function until(page, fn, ms = 60000) { for (let t = 0; t < ms; t += 400) { if (await page.evaluate(fn).catch(() => false)) return true; await wait(400); } return false; }
try {
  const email = `overflow-${Date.now()}@example.com`, password = `T3st-${Math.random().toString(36).slice(2)}!`;
  const { data } = await admin.auth.admin.createUser({ email, password, email_confirm: true });
  id = data.user.id;
  await admin.from("profiles").update({ home_lng: HOME.lng, home_lat: HOME.lat, home_set_at: new Date().toISOString(), is_admin: true, prize_eligible: false }).eq("id", id);
  await admin.from("player_positions").upsert({ user_id: id, lng: HOME.lng, lat: HOME.lat, mode: "walk", energy: 100, updated_at: new Date().toISOString() });
  if (process.env.HUNT) {
    // A test hunt (admins only, never emailed: test_only and "(automated)"), deleted at the end
    const { data: hunt, error } = await admin.from("hunts").insert({ title: "🧪 Overflow probe (automated)", prize: "Nothing", winners: 1, starts_at: ago(3600), ends_at: ahead(3600), published: true, test_only: true, all_day: true }).select("id").single();
    if (error) throw error;
    huntId = hunt.id;
    await admin.from("hunt_keys").insert({ hunt_id: huntId, n: 1, riddle: "Where?", category: "general", trial_kind: "puzzle", area_lng: 3.39, area_lat: 6.50, area_radius_m: 1500, spot_lng: 3.39, spot_lat: 6.50, exact_m: 300 });
    await admin.from("hunt_players").insert({ hunt_id: huntId, user_id: id });
  }
  const jar = new Map();
  const c = createServerClient(url, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY, { cookies: { getAll: () => [...jar].map(([n, value]) => ({ name: n, value })), setAll: (l) => l.forEach(({ name: n, value }) => (value ? jar.set(n, value) : jar.delete(n))) } });
  await c.auth.signInWithPassword({ email, password });
  browser = await puppeteer.launch({ executablePath: "C:/Program Files/Google/Chrome/Application/chrome.exe", headless: true, args: ["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"] });
  const page = await browser.newPage();
  await page.setUserAgent(ANDROID);
  await page.setViewport({ width: W, height: H, deviceScaleFactor: 2, isMobile: true, hasTouch: true, isLandscape: true });
  await page.setCookie(...[...jar].map(([n, value]) => ({ name: n, value, domain: "localhost", path: "/" })));
  await page.evaluateOnNewDocument((uid, h) => { try { localStorage.setItem(`loota:welcome:${uid}`, "1"); if (h) { localStorage.setItem(`loota:riddle-seen:${h}`, "1"); localStorage.setItem(`loota:story:${h}:start`, "1"); } } catch {} }, id, huntId);
  await page.goto(`http://localhost:3000/play${huntId ? `?hunt=${huntId}` : ""}`, { waitUntil: "domcontentloaded", timeout: 120000 });
  await until(page, () => !!document.querySelector('[data-tool="directions"]') && !!window.__lootaRoad?.(), 90000);
  await wait(5000);
  await page.touchscreen.tap(W / 2, H / 2); // the first touch: full screen, sideways
  await wait(1500);
  await page.evaluate(() => document.querySelector('[role="dialog"] button[aria-label="Close"]')?.click());
  const to = { lng: 3.3855, lat: 6.5209 };
  await page.evaluate((t) => window.__lootaMap.fire("click", { lngLat: t, point: window.__lootaMap.project([t.lng, t.lat]), originalEvent: { target: window.__lootaMap.getCanvas() } }), to);
  await until(page, () => document.querySelector("button[data-drive]")?.getAttribute("data-drive") === "on", 30000);
  await wait(2000);
  await fs.promises.mkdir(OUT, { recursive: true });
  const r = await page.evaluate(() => {
    const vh = window.innerHeight;
    const out = [];
    for (const el of document.querySelectorAll("body *")) {
      const b = el.getBoundingClientRect();
      if (b.height === 0 || b.width === 0) continue;
      const cs = getComputedStyle(el);
      if (cs.visibility === "hidden" || cs.display === "none") continue;
      if (b.bottom > vh + 1) out.push({ tag: el.tagName.toLowerCase(), cls: (el.className?.baseVal ?? el.className ?? "").toString().slice(0, 90), id: el.id, top: Math.round(b.top), bottom: Math.round(b.bottom), pos: cs.position, text: (el.innerText ?? "").slice(0, 40).replace(/\s+/g, " ") });
    }
    const stop = document.querySelector("button[data-drive]")?.getBoundingClientRect();
    const hb = document.querySelector("p[role=status]")?.getBoundingClientRect(); const sb = document.querySelector("button[data-drive]")?.parentElement?.parentElement?.querySelectorAll("button") ?? [];
    const covers = hb && stop ? !(hb.right <= stop.left - 4 || hb.left >= stop.right || hb.bottom <= stop.top || hb.top >= stop.bottom + 8) : null;
    console.log("hint", hb && [Math.round(hb.left), Math.round(hb.right), Math.round(hb.top), Math.round(hb.bottom)], "stop", stop && [Math.round(stop.left), Math.round(stop.right)]);
    return { vh, vw: window.innerWidth, docH: document.documentElement.scrollHeight, bodyH: document.body.scrollHeight, scrollY: window.scrollY, fs: !!document.fullscreenElement,
      stop: stop && { top: Math.round(stop.top), bottom: Math.round(stop.bottom), left: Math.round(stop.left), right: Math.round(stop.right) }, hint: hb && { left: Math.round(hb.left), right: Math.round(hb.right), top: Math.round(hb.top) }, hintCoversStop: covers, out: out.slice(0, 25), bodyKids: [...document.body.children].map((k) => `${k.tagName.toLowerCase()}.${(k.className ?? "").toString().slice(0, 40)} h=${Math.round(k.getBoundingClientRect().height)}`) };
  });
  console.log(JSON.stringify(r, null, 1));
  // The keyboard: the answer box focused, the screen shortened as a phone's keyboard does, then back
  const root = () => page.evaluate(() => { const el = document.querySelector(".loota-shell"); const st = document.querySelector("button[data-drive]")?.getBoundingClientRect(); const cs = el && getComputedStyle(el); return { shell: el ? `${cs.position} ${cs.overflowY} ${Math.round(el.getBoundingClientRect().height)}px` : "missing", scrollTop: el?.scrollTop, scrollH: el?.scrollHeight, clientH: el?.clientHeight, winY: window.scrollY, vvTop: Math.round(window.visualViewport?.offsetTop ?? 0), stopBottom: st && Math.round(st.bottom) }; });
  console.log("before keyboard", JSON.stringify(await root()));
  const focused = await page.evaluate(() => { const i = document.querySelector("input[type=text], input:not([type]), input[type=search], textarea"); i?.focus(); return !!i; });
  await page.setViewport({ width: W, height: 140, deviceScaleFactor: 2, isMobile: true, hasTouch: true, isLandscape: true });
  await wait(800);
  console.log("keyboard up (input " + focused + ")", JSON.stringify(await root()));
  await page.evaluate(() => document.activeElement?.blur());
  await page.setViewport({ width: W, height: H, deviceScaleFactor: 2, isMobile: true, hasTouch: true, isLandscape: true });
  await wait(1200);
  console.log("keyboard down", JSON.stringify(await root()));
  await page.screenshot({ path: `${OUT}/overflow-after-keyboard.png` });
  await page.screenshot({ path: `${OUT}/overflow-${W}x${H}${huntId ? "-hunt" : ""}.png` });
} catch (e) { console.log("ERROR", e); } finally {
  await browser?.close();
  if (huntId) {
    await admin.from("hunts").update({ published: false }).eq("id", huntId);
    await admin.from("hunt_players").delete().eq("hunt_id", huntId);
    await admin.from("hunt_keys").delete().eq("hunt_id", huntId);
    await admin.from("hunts").delete().eq("id", huntId);
  }
  if (id) await admin.auth.admin.deleteUser(id);
  console.log("player deleted");
}
