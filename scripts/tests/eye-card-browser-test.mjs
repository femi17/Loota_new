// The Eye of the Djinn, one hunter at a time (owner, 23 Dec 2026: "what if we have 50 users, how do we display them
// on the toast?… run through each user, one at a time showing the state or street name they are in and the number of
// keys they have, and the total coins"). On a phone in free roam, with the Eye's answers faked in the browser (no Wonder
// is used, no hunt is touched): 50 hunters around.
//   1. one hunter on the card, "1 of 50", the leader first (most keys, then most coins);
//   2. where they are in words (street, area, state), their keys and their coins;
//   3. the next one comes up by itself (12 s each with 50: everyone in the Eye's 10 minutes), ▶ and ◀ at once;
//   4. the card stays put and the same size from one to the next (nothing jumps about);
//   5. on the map, the one on the card is the gold dot.
// The account is deleted.   BASE=http://localhost:3001 node scripts/tests/eye-card-browser-test.mjs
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
// 50 hunters: keys 0–6, coins rising; the leader is the one with 6 keys and the most coins (Hunter49)
const HUNTERS = Array.from({ length: 50 }, (_, i) => ({
  id: `00000000-0000-4000-8000-${String(i).padStart(12, "0")}`,
  name: `Hunter${String(i + 1).padStart(2, "0")}`,
  keysHeld: i % 7,
  coins: 1000 + i * 37,
  lng: HOME.lng + 0.002 * Math.cos(i),
  lat: HOME.lat + 0.002 * Math.sin(i * 1.3),
  chasing: null,
}));
const ORDER = [...HUNTERS].sort((a, b) => b.keysHeld - a.keysHeld || b.coins - a.coins || a.name.localeCompare(b.name)).map((h) => h.name);
let id, browser;
try {
  const email = `eyecard-${Date.now()}@example.com`, password = `T3st-${Math.random().toString(36).slice(2)}!`;
  const { data, error } = await admin.auth.admin.createUser({ email, password, email_confirm: true });
  if (error) throw error;
  id = data.user.id;
  await admin.from("profiles").update({ username: `EyeCard${Date.now() % 1000}`, is_admin: true, prize_eligible: false, home_lng: HOME.lng, home_lat: HOME.lat, home_set_at: new Date().toISOString() }).eq("id", id);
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
  const eyeUntil = new Date(Date.now() + 10 * 60_000).toISOString();
  page.on("request", async (r) => {
    const u = r.url();
    const cors = { "access-control-allow-origin": "*" };
    if (u.includes("/rpc/eye_view") && r.method() === "POST") return r.respond({ status: 200, contentType: "application/json", headers: cors, body: JSON.stringify(HUNTERS) });
    if (u.includes("/rpc/wonder_news") && r.method() === "POST") {
      try {
        const res = await fetch(u, { method: "POST", headers: r.headers(), body: r.postData() });
        const j = await res.json();
        if (j && typeof j === "object") j.eyeUntil = eyeUntil;
        return r.respond({ status: 200, contentType: "application/json", headers: cors, body: JSON.stringify(j) });
      } catch { return r.continue(); }
    }
    r.continue();
  });
  await page.setCookie(...[...jar].map(([n, value]) => ({ name: n, value, domain: "localhost", path: "/" })));
  await page.evaluateOnNewDocument((uid) => { try { localStorage.setItem(`loota:welcome:${uid}`, "1"); } catch {} }, id);
  await page.goto(`${BASE}/play`, { waitUntil: "domcontentloaded", timeout: 180000 });
  const card = () => page.evaluate(() => {
    const el = document.querySelector("[data-eye-card]");
    if (!el) return null;
    const b = el.getBoundingClientRect();
    const t = (q) => el.querySelector(q)?.textContent?.trim() ?? null;
    return { x: Math.round(b.left), y: Math.round(b.top), w: Math.round(b.width), h: Math.round(b.height), count: t("[data-eye-count]"), name: t("[data-eye-name]"), keys: t("[data-eye-keys]"), where: t("[data-eye-where]"), coins: t("[data-eye-coins]") };
  });
  const first = await until(async () => { const v = await card(); return v?.name ? v : null; }, 150000, 1000);
  check("1. one hunter on the card, 1 of 50", first?.count === "1 of 50", first?.count ?? "no card");
  check("…the leader first (most keys, then most coins)", first?.name === ORDER[0], `${first?.name} (want ${ORDER[0]})`);
  const leader = HUNTERS.find((h) => h.name === ORDER[0]);
  check("2. their keys", first?.keys === `🗝 ${leader.keysHeld} keys`, first?.keys);
  check("…their coins", first?.coins === `🪙 ${leader.coins.toLocaleString("en-US")} coins`, first?.coins);
  const placed = await until(async () => { const v = await card(); return v?.where && !/Looking/.test(v.where) ? v : null; }, 15000, 500);
  check("…where they are, in words (street, area, state)", !!placed && placed.where.split(",").length >= 2, placed?.where ?? "still looking");
  await page.screenshot({ path: `${OUT}/eye-card-1.png` });

  // 3. By itself after 12 s; then ▶ and ◀
  const t0 = Date.now();
  const second = await until(async () => { const v = await card(); return v?.count === "2 of 50" ? v : null; }, 20000, 250);
  const took = (Date.now() - t0) / 1000;
  check("3. the next one comes up by itself (12 s each with 50)", !!second && second.name === ORDER[1], `${second?.name ?? "none"} after ≤${took.toFixed(1)} s more`);
  await page.click("[data-eye-next]");
  const third = await until(async () => { const v = await card(); return v?.count === "3 of 50" ? v : null; }, 3000, 100);
  check("…▶ shows the next at once", !!third && third.name === ORDER[2], third?.name ?? "no change");
  await page.click('[aria-label="The hunter before"]');
  const back = await until(async () => { const v = await card(); return v?.count === "2 of 50" ? v : null; }, 3000, 100);
  check("…◀ goes back", !!back && back.name === ORDER[1], back?.name ?? "no change");

  // 4. The card doesn't move or change size from one to the next
  const boxes = [first, second, third, back].filter(Boolean);
  check("4. the card stays put and the same size", boxes.length === 4 && boxes.every((b) => b.x === first.x && b.y === first.y && b.w === first.w && b.h === first.h), boxes.map((b) => `${b.x},${b.y} ${b.w}×${b.h}`).join(" / "));

  // 5. The gold dot on the map is the one on the card
  const focus = await page.evaluate(() => {
    const src = window.__lootaMap?.getSource("eye");
    const data = src?.serialize?.().data;
    const f = (data?.features ?? []).filter((x) => x.properties?.focus === 1);
    return f.map((x) => x.properties.label);
  });
  check("5. on the map, the one on the card is the gold dot", focus.length === 1 && focus[0].startsWith(`${ORDER[1]} ·`), JSON.stringify(focus));
  await page.screenshot({ path: `${OUT}/eye-card-2.png` });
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
