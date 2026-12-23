// Three cards down the left on a phone, and the hunter lower on the screen (owner, 23 Dec 2026: "the toast notification
// that shows on the left screen on mobile. We can limit that to 3 not to overcrowd the screen. Also, on mobile, can you
// move the avatar backward a little more… there is little room to see the front"). On a phone in free roam (the Eye's
// answers faked in the browser, the Radar and a warning switched on by development-only hooks; nothing is used up):
//   1. the Eye, the Radar and "A hunt is live": three, all open;
//   2. a warning opens too: still three open, the last one ("A hunt is live") waits as an icon;
//   3. tapping its icon opens it, in place of the last one open (the Radar, now an icon);
//   4. the hunter stands about 73% of the way down held upright, about 62% held sideways.
// The account is deleted.   BASE=http://localhost:3001 node scripts/tests/left-cards-browser-test.mjs
import { createRequire } from "node:module";
import puppeteer from "puppeteer-core";
const app = createRequire(new URL("../../package.json", import.meta.url));
const { createClient } = app("@supabase/supabase-js");
const { createServerClient } = app("@supabase/ssr");
process.loadEnvFile(new URL("../../.env.local", import.meta.url));
const BASE = process.env.BASE ?? "http://localhost:3000";
const OUT = process.env.SHOTS ?? (await import("node:os")).tmpdir();
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const admin = createClient(url, process.env.SUPABASE_SECRET_KEY, { auth: { persistSession: false } });
const HOME = { lng: 3.3787, lat: 6.5186 };
let fails = 0;
const check = (label, ok, extra = "") => { if (!ok) fails++; console.log(`${ok ? "PASS" : "FAIL"}  ${label}${extra ? `  (${extra})` : ""}`); };
const until = async (fn, ms = 20000, step = 300) => { for (let t = 0; t < ms; t += step) { const v = await fn(); if (v) return v; await wait(step); } return null; };
const HUNTERS = Array.from({ length: 6 }, (_, i) => ({ id: `00000000-0000-4000-8000-${String(i).padStart(12, "0")}`, name: `Hunter${i + 1}`, keysHeld: i, coins: 100 * i, lng: HOME.lng + 0.002 * Math.cos(i), lat: HOME.lat + 0.002 * Math.sin(i), chasing: null }));
let id, browser;
try {
  // ("A hunt is live" needs a live hunt the player may join: the admins' test hunt counts for an admin)
  const email = `leftcards-${Date.now()}@example.com`, password = `T3st-${Math.random().toString(36).slice(2)}!`;
  const { data, error } = await admin.auth.admin.createUser({ email, password, email_confirm: true });
  if (error) throw error;
  id = data.user.id;
  await admin.from("profiles").update({ username: `Cards${Date.now() % 1000}`, is_admin: true, prize_eligible: false, home_lng: HOME.lng, home_lat: HOME.lat, home_set_at: new Date().toISOString() }).eq("id", id);
  await admin.from("player_positions").upsert({ user_id: id, lng: HOME.lng, lat: HOME.lat, mode: "walk", energy: 100, updated_at: new Date(Date.now() - 20000).toISOString() });
  const jar = new Map();
  const c = createServerClient(url, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY, { cookies: { getAll: () => [...jar].map(([n, value]) => ({ name: n, value })), setAll: (l) => l.forEach(({ name: n, value }) => (value ? jar.set(n, value) : jar.delete(n))) } });
  await c.auth.signInWithPassword({ email, password });
  browser = await puppeteer.launch({ executablePath: "C:/Program Files/Google/Chrome/Application/chrome.exe", headless: true, protocolTimeout: 300000, args: ["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"] });
  const page = await (await browser.createBrowserContext()).newPage();
  await page.setViewport({ width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  const problems = [];
  page.on("pageerror", (e) => problems.push(e.message));
  await page.setRequestInterception(true);
  const seen = { eye: 0, news: [] };
  const eyeUntil = new Date(Date.now() + 10 * 60_000).toISOString();
  page.on("request", async (r) => {
    const u = r.url();
    const cors = { "access-control-allow-origin": "*" };
    if (u.includes("/rpc/eye_view") && r.method() === "POST") { seen.eye++; } if (u.includes("/rpc/eye_view") && r.method() === "POST") return r.respond({ status: 200, contentType: "application/json", headers: cors, body: JSON.stringify(HUNTERS) });
    if (u.includes("/rpc/wonder_news") && r.method() === "POST") {
      try {
        const res = await fetch(u, { method: "POST", headers: r.headers(), body: r.postData() });
        const j = await res.json();
        seen.news.push(res.status + ":" + (j && typeof j === "object" && !Array.isArray(j) ? "obj" : typeof j));
        if (j && typeof j === "object") j.eyeUntil = eyeUntil;
        return r.respond({ status: 200, contentType: "application/json", headers: cors, body: JSON.stringify(j) });
      } catch (e) { seen.news.push("err:" + e.message); return r.continue(); }
    }
    r.continue();
  });
  await page.setCookie(...[...jar].map(([n, value]) => ({ name: n, value, domain: "localhost", path: "/" })));
  await page.evaluateOnNewDocument((uid) => { try { localStorage.setItem(`loota:welcome:${uid}`, "1"); } catch {} }, id);
  await page.goto(`${BASE}/play`, { waitUntil: "domcontentloaded", timeout: 180000 });
  const t0 = Date.now();
  const eyeOk = await until(() => page.evaluate(() => !!document.querySelector("[data-eye-card]")).catch(() => false), 150000, 1000);
  console.log("eye card:", !!eyeOk, "after", Math.round((Date.now() - t0) / 1000), "s; eye_view calls", seen.eye, "; wonder_news", seen.news.slice(0, 6).join(","));
  await page.evaluate(() => window.__lootaRadarFor(600));

  const state = () => page.evaluate(() => {
    const on = (q) => { const el = document.querySelector(q); return !!el && el.getBoundingClientRect().height > 0; };
    const open = { eye: on("[data-eye-card]"), radar: on('[aria-label="Radar"]'), invite: on('[aria-label="A hunt is live"]'), warning: on('[role="alert"]') };
    const pills = [...document.querySelectorAll("[data-notice-pill]")].map((b) => b.getAttribute("data-notice-pill"));
    return { open, count: Object.values(open).filter(Boolean).length, pills };
  });
  const s1 = await until(async () => { const s = await state(); return s.open.eye && s.open.radar && s.open.invite ? s : null; }, 20000, 500);
  check("1. the Eye, the Radar and A hunt is live: all three open", !!s1 && s1.count === 3 && s1.pills.length === 0, JSON.stringify(s1 ?? (await state())));
  await page.screenshot({ path: `${OUT}/left-cards-1.png` });

  // 2. A warning (a status card): it opens (a new one shows for a few seconds; tapping its icon keeps it open)
  await page.evaluate(() => window.__lootaAdvice("Test warning"));
  await until(() => page.evaluate(() => !!document.querySelector('[data-pill="advice"]')), 5000, 200);
  // (a new warning opens by itself for 4 seconds, then folds; tapping its icon after that keeps it open)
  await until(() => page.$eval('[data-pill="advice"]', (b) => b.getAttribute("aria-expanded") !== "true"), 8000, 200);
  await page.click('[data-pill="advice"]');
  const s2 = await until(async () => { const s = await state(); return s.open.warning ? s : null; }, 5000, 200);
  check("2. a warning opens too: still three open", !!s2 && s2.count === 3, JSON.stringify(s2));
  check("…the last one (A hunt is live) waits as an icon", !!s2 && !s2.open.invite && s2.pills.includes("invite"), JSON.stringify(s2?.pills));
  await page.screenshot({ path: `${OUT}/left-cards-2.png` });

  // 3. Its icon opens it, in place of the last one open
  await page.click('[data-notice-pill="invite"]');
  const s3 = await until(async () => { const s = await state(); return s.open.invite ? s : null; }, 5000, 200);
  check("3. tapping its icon opens it: still three", !!s3 && s3.count === 3, JSON.stringify(s3));
  check("…the Radar waits as an icon now", !!s3 && !s3.open.radar && s3.pills.includes("radar"), JSON.stringify(s3?.pills));

  // 4. Where the hunter stands on the screen
  const spot = () => page.evaluate(() => { const p = window.__lootaPos(); const xy = window.__lootaMap.project([p.lng, p.lat]); return Math.round((xy.y / window.innerHeight) * 100); });
  await wait(1500);
  const upright = await spot();
  check("4. held upright: the hunter about 73% of the way down (was 67%)", Math.abs(upright - 73) <= 2, `${upright}%`);
  await page.setViewport({ width: 844, height: 390, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  await wait(2500);
  const sideways = await spot();
  check("…held sideways: about 62% (was the middle)", Math.abs(sideways - 62) <= 2, `${sideways}%`);
  // Held sideways the warning shows in full and counts: the one tapped open (A hunt is live) and the Eye, the Radar an icon
  const s4 = await state();
  check("5. held sideways: still three open, the Radar an icon", s4.count === 3 && s4.open.warning && s4.open.invite && !s4.open.radar && s4.pills.includes("radar"), JSON.stringify(s4));
  const pill = await page.$eval('[data-notice-pill="radar"]', (b) => { const r = b.getBoundingClientRect(); return r.width > 0 && r.top >= 0 && r.bottom <= innerHeight; }).catch(() => false);
  check("…its icon is on the screen", pill);
  await page.screenshot({ path: `${OUT}/left-cards-3.png` });
  check("no page errors", problems.length === 0, problems.join(" / "));
} catch (e) {
  fails++;
  console.log("FAIL  error:", e?.message ?? e);
} finally {
  await browser?.close();
  if (id) { const { error } = await admin.auth.admin.deleteUser(id); console.log(error ? `cleanup FAILED: ${error.message}` : "test account deleted"); }
  console.log(fails ? `\n${fails} check(s) failed` : "\nall checks passed");
  process.exit(fails ? 1 : 0);
}
