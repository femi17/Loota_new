// The bag button counts Wonders, and the bag closes when a Wonder works (owner, 23 Dec 2026: "only relics, make the gear
// icon show the number badge, we have wonders there too… when a wonder is activated, the modal should close").
// A player in free roam with 2 Wonders and no relics:
//   1. the bag button's badge says 2 (it used to count relics only);
//   2. a Wonder the server refuses (no hunt) leaves the bag open, saying why;
//   3. a Wonder that works (the server's answer faked, the row marked used) closes the bag;
//   4. the badge drops to 1.
// The account is deleted.   BASE=http://localhost:3001 node scripts/tests/bag-wonders-browser-test.mjs
import { createRequire } from "node:module";
import puppeteer from "puppeteer-core";
const app = createRequire(new URL("../../package.json", import.meta.url));
const { createClient } = app("@supabase/supabase-js");
const { createServerClient } = app("@supabase/ssr");
process.loadEnvFile(new URL("../../.env.local", import.meta.url));
const BASE = process.env.BASE ?? "http://localhost:3000";
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const admin = createClient(url, process.env.SUPABASE_SECRET_KEY, { auth: { persistSession: false } });
const HOME = { lng: 3.3787, lat: 6.5186 };
let fails = 0;
const check = (label, ok, extra = "") => { if (!ok) fails++; console.log(`${ok ? "PASS" : "FAIL"}  ${label}${extra ? `  (${extra})` : ""}`); };
const until = async (fn, ms = 20000, step = 300) => { for (let t = 0; t < ms; t += step) { const v = await fn(); if (v) return v; await wait(step); } return null; };
let id, browser;
try {
  const email = `bagwonder-${Date.now()}@example.com`, password = `T3st-${Math.random().toString(36).slice(2)}!`;
  const { data, error } = await admin.auth.admin.createUser({ email, password, email_confirm: true });
  if (error) throw error;
  id = data.user.id;
  await admin.from("profiles").update({ username: `BagW${Date.now() % 1000}`, is_admin: true, prize_eligible: false, home_lng: HOME.lng, home_lat: HOME.lat, home_set_at: new Date().toISOString() }).eq("id", id);
  await admin.from("player_positions").upsert({ user_id: id, lng: HOME.lng, lat: HOME.lat, mode: "walk", energy: 100, updated_at: new Date(Date.now() - 20000).toISOString() });
  const w1 = (await admin.from("player_wonders").insert({ user_id: id, wonder: "phantom_cloak" }).select("id").single()).data.id;
  const w2 = (await admin.from("player_wonders").insert({ user_id: id, wonder: "eye_of_the_djinn" }).select("id").single()).data.id;
  const jar = new Map();
  const c = createServerClient(url, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY, { cookies: { getAll: () => [...jar].map(([n, value]) => ({ name: n, value })), setAll: (l) => l.forEach(({ name: n, value }) => (value ? jar.set(n, value) : jar.delete(n))) } });
  await c.auth.signInWithPassword({ email, password });
  browser = await puppeteer.launch({ executablePath: "C:/Program Files/Google/Chrome/Application/chrome.exe", headless: true, protocolTimeout: 300000, args: ["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"] });
  const page = await (await browser.createBrowserContext()).newPage();
  await page.setViewport({ width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  const problems = [];
  page.on("pageerror", (e) => problems.push(e.message));
  await page.setRequestInterception(true);
  let fakeOk = false;
  page.on("request", async (r) => {
    const u = r.url();
    if (fakeOk && u.includes("/rpc/use_wonder") && r.method() === "POST") {
      const body = JSON.parse(r.postData() ?? "{}");
      await admin.from("player_wonders").update({ used_at: new Date().toISOString() }).eq("id", body.p_wonder);
      return r.respond({ status: 200, contentType: "application/json", headers: { "access-control-allow-origin": "*" }, body: JSON.stringify({ ok: true, wonder: "eye_of_the_djinn", message: "Test: the Eye opens." }) });
    }
    r.continue();
  });
  await page.setCookie(...[...jar].map(([n, value]) => ({ name: n, value, domain: "localhost", path: "/" })));
  await page.evaluateOnNewDocument((uid) => { try { localStorage.setItem(`loota:welcome:${uid}`, "1"); } catch {} }, id);
  await page.goto(`${BASE}/play`, { waitUntil: "domcontentloaded", timeout: 180000 });
  const bagBtn = () => page.evaluate(() => {
    const b = [...document.querySelectorAll("button")].find((x) => (x.getAttribute("aria-label") ?? "").startsWith("Inventory"));
    return b ? { label: b.getAttribute("aria-label"), badge: b.querySelector("[data-bag-badge]")?.textContent ?? null } : null;
  });
  const b1 = await until(async () => { const v = await bagBtn(); return v?.badge ? v : null; }, 150000, 1000);
  check("1. the bag button's badge counts the 2 Wonders", b1?.badge === "2", JSON.stringify(b1));
  const bagOpen = () => page.evaluate(() => !!document.querySelector('[aria-label="Your Wonders"]') || [...document.querySelectorAll('[role="tab"]')].some((t) => t.textContent?.includes("Wonders")));
  const openBag = async () => {
    await page.evaluate(() => [...document.querySelectorAll("button")].find((x) => (x.getAttribute("aria-label") ?? "").startsWith("Inventory"))?.click());
    await until(bagOpen, 10000);
    await page.evaluate(() => [...document.querySelectorAll('[role="tab"]')].find((t) => t.textContent?.includes("Wonders"))?.click());
    await until(() => page.evaluate(() => document.querySelectorAll('[aria-label="Your Wonders"] li button').length > 0), 10000);
  };
  const tapTwice = async () => {
    for (let i = 0; i < 2; i++) {
      await page.evaluate(() => [...document.querySelectorAll('[aria-label="Your Wonders"] li button')].find((b) => !b.disabled)?.click());
      await wait(500);
    }
  };
  await openBag();
  await tapTwice();
  await wait(3000);
  const stillOpen = await bagOpen();
  const said = await page.evaluate(() => document.querySelector('[aria-label="Your Wonders"]')?.closest('[role="dialog"], section, div')?.parentElement?.textContent?.slice(0, 2000) ?? "");
  check("2. a refused Wonder leaves the bag open", stillOpen);
  console.log("   bag text after refusal:", said.replace(/\s+/g, " ").slice(0, 300));
  fakeOk = true;
  await tapTwice();
  const closed = await until(async () => !(await bagOpen()), 10000);
  check("3. a Wonder that works closes the bag", !!closed);
  const b2 = await until(async () => { const v = await bagBtn(); return v?.badge === "1" ? v : null; }, 15000);
  check("4. the badge drops to 1", !!b2, JSON.stringify(await bagBtn()));
  await page.screenshot({ path: `${(await import("node:os")).tmpdir()}/bag-wonders.png` });
  check("no page errors", problems.length === 0, problems.join(" | "));
  void w1; void w2;
} catch (e) {
  fails++; console.error(e);
} finally {
  await browser?.close();
  if (id) { await admin.from("player_wonders").delete().eq("user_id", id); await admin.auth.admin.deleteUser(id); }
  const { data: users } = await admin.auth.admin.listUsers({ perPage: 1000 });
  console.log(`@example.com accounts left: ${users?.users?.filter((u) => u.email?.endsWith("@example.com")).length ?? "?"}`);
  console.log(fails ? `${fails} FAILED` : "ALL PASSED");
  process.exit(fails ? 1 : 0);
}
