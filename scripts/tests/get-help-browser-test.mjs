// "Get help" (owner, 23 Dec 2026: "just the get help button. the issue should be sent to the support@playloota.com"):
// a test hunter in the admins' test hunt opens ?, taps Get help, writes what went wrong, ticks "stuck" and sends.
//   1. Get help is at the top of the ? drawer, in a hunt;
//   2. sending shows "Sent";
//   3. the request is kept with who, the hunt, the key, where on the map and the phone (test accounts are never emailed);
//   4. a sixth in an hour is refused.
// The account, its place in the hunt and its requests are deleted.   BASE=http://localhost:3001 node scripts/tests/get-help-browser-test.mjs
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
const TEST_HUNT = "70bfcb4c-3bc0-4d15-a54b-6bd564681ba3";
const HOME = { lng: 3.3787, lat: 6.5186 };
let fails = 0;
const check = (label, ok, extra = "") => { if (!ok) fails++; console.log(`${ok ? "PASS" : "FAIL"}  ${label}${extra ? `  (${extra})` : ""}`); };
const until = async (fn, ms = 20000, step = 300) => { for (let t = 0; t < ms; t += step) { const v = await fn(); if (v) return v; await wait(step); } return null; };
let id, browser;
try {
  const email = `gethelp-${Date.now()}@example.com`, password = `T3st-${Math.random().toString(36).slice(2)}!`;
  const { data, error } = await admin.auth.admin.createUser({ email, password, email_confirm: true });
  if (error) throw error;
  id = data.user.id;
  await admin.from("profiles").update({ username: `Helper${Date.now() % 1000}`, is_admin: true, prize_eligible: false, home_lng: HOME.lng, home_lat: HOME.lat, home_set_at: new Date().toISOString() }).eq("id", id);
  await admin.from("player_positions").upsert({ user_id: id, lng: HOME.lng, lat: HOME.lat, mode: "walk", energy: 100, updated_at: new Date(Date.now() - 20000).toISOString() });
  { const { error: e } = await admin.from("hunt_players").insert({ hunt_id: TEST_HUNT, user_id: id }); if (e) throw e; }
  const jar = new Map();
  const c = createServerClient(url, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY, { cookies: { getAll: () => [...jar].map(([n, value]) => ({ name: n, value })), setAll: (l) => l.forEach(({ name: n, value }) => (value ? jar.set(n, value) : jar.delete(n))) } });
  await c.auth.signInWithPassword({ email, password });
  browser = await puppeteer.launch({ executablePath: "C:/Program Files/Google/Chrome/Application/chrome.exe", headless: true, protocolTimeout: 300000, args: ["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"] });
  const page = await (await browser.createBrowserContext()).newPage();
  await page.setViewport({ width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  const problems = [];
  page.on("pageerror", (e) => problems.push(e.message));
  await page.setCookie(...[...jar].map(([n, value]) => ({ name: n, value, domain: "localhost", path: "/" })));
  await page.evaluateOnNewDocument((uid) => { try { localStorage.setItem(`loota:welcome:${uid}`, "1"); } catch {} }, id);
  await page.goto(`${BASE}/play?hunt=${TEST_HUNT}`, { waitUntil: "domcontentloaded", timeout: 180000 });
  const help = await until(() => page.evaluate(() => !!document.querySelector('nav[aria-label="Tools"] button[aria-label="Help"]')), 150000, 1000);
  if (!help) throw new Error("no Help button");
  await wait(3000);
  // (a supply drop's banner may sit over the tools for a few seconds: tap the button itself)
  await page.evaluate(() => document.querySelector('nav[aria-label="Tools"] button[aria-label="Help"]').click());
  await wait(1500);
  await page.screenshot({ path: `${OUT}/get-help-open.png` });
  await page.waitForSelector("[data-get-help]", { timeout: 10000 });
  const first = await page.evaluate(() => {
    const drawer = document.querySelector('[data-drawer="help"]');
    const b = document.querySelector("[data-get-help]").getBoundingClientRect();
    return { inDrawer: !!drawer?.contains(document.querySelector("[data-get-help]")), top: Math.round(b.top) };
  });
  check("1. Get help is at the top of the ? drawer", first.inDrawer && first.top < 200, JSON.stringify(first));
  await page.click("[data-get-help]");
  await page.waitForSelector("[data-help-form] textarea");
  const stuckBox = await page.$('[data-help-form] input[name="stuck"]');
  check("…in a hunt it asks if they're stuck", !!stuckBox);
  await page.type("[data-help-form] textarea", "The chest at the key won't open after the trial");
  await stuckBox?.click();
  await page.screenshot({ path: `${OUT}/get-help-form.png` });
  await page.click('[data-help-form] button[type="submit"]');
  const sent = await until(() => page.evaluate(() => !!document.querySelector("[data-help-sent]")), 15000, 300);
  check("2. sending shows Sent", !!sent);
  await page.screenshot({ path: `${OUT}/get-help-sent.png` });

  const { data: rows } = await admin.from("help_requests").select("*").eq("user_id", id);
  const r = rows?.[0];
  check(
    "3. kept: the words (spaces typed, not taken by the game), stuck, the hunt, Key 1, the map spot, the phone, not emailed",
    !!r && r.message === "The chest at the key won't open after the trial" && r.stuck && r.hunt_id === TEST_HUNT && r.key_n === 1 && Math.abs(r.lng - HOME.lng) < 0.01 && /Chrome|Safari|Mozilla/.test(r.device) && /390×844/.test(r.device) && r.emailed === false,
    JSON.stringify(r && { message: r.message, stuck: r.stuck, hunt: r.hunt_id === TEST_HUNT, key: r.key_n, lng: r.lng, device: r.device?.slice(-30), emailed: r.emailed }),
  );
  // 4. Five an hour: four more go, the sixth is refused
  const codes = await page.evaluate(async () => {
    const out = [];
    for (let i = 0; i < 5; i++) out.push((await fetch("/api/help", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ message: `again ${i}` }) })).status);
    return out;
  });
  check("4. four more go, the sixth in an hour is refused", JSON.stringify(codes) === "[200,200,200,200,429]", JSON.stringify(codes));
  check("no page errors", problems.length === 0, problems.join(" / "));
} catch (e) {
  fails++;
  console.log("FAIL  error:", e?.message ?? e);
} finally {
  await browser?.close();
  if (id) {
    await admin.from("help_requests").delete().eq("user_id", id);
    await admin.from("hunt_players").delete().eq("hunt_id", TEST_HUNT).eq("user_id", id);
    const { error } = await admin.auth.admin.deleteUser(id);
    console.log(error ? `cleanup FAILED: ${error.message}` : "test account deleted");
  }
  console.log(fails ? `\n${fails} check(s) failed` : "\nall checks passed");
  process.exit(fails ? 1 : 0);
}
