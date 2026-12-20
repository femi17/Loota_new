// Full screen as a switch (owner, 20 Dec 2026, from a test player: "return the full screen mode, but make it like a
// toggle, so users have a choice to toggle on or off"). As a temporary player on a phone-sized screen (deleted after):
//   1. off to start: the map has the switch, and the page isn't full screen;
//   2. tap it: full screen, upright (never turned sideways), and the choice is remembered;
//   3. tap again: out of full screen, and remembered off;
//   4. switched on, then the lobby's Play button: full screen again; switched off: it stays a normal page;
//   5. phones only: no switch on a tablet or a computer.
//   SHOTS=<folder> BASE=http://localhost:3001 node scripts/tests/fullscreen-toggle-browser-test.mjs
import { createRequire } from "node:module";
import puppeteer from "puppeteer-core";
const app = createRequire(new URL("../../package.json", import.meta.url));
const { createClient } = app("@supabase/supabase-js");
const { createServerClient } = app("@supabase/ssr");
process.loadEnvFile(new URL("../../.env.local", import.meta.url));
const OUT = process.env.SHOTS ?? (await import("node:os")).tmpdir();
const BASE = process.env.BASE ?? "http://localhost:3000";
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const admin = createClient(url, process.env.SUPABASE_SECRET_KEY, { auth: { persistSession: false } });
let fails = 0;
const check = (label, ok, extra = "") => { if (!ok) fails++; console.log(`${ok ? "PASS" : "FAIL"}  ${label}${extra ? `  (${extra})` : ""}`); };
const until = async (fn, ms = 30000) => { for (let t = 0; t < ms; t += 300) { const v = await fn().catch(() => null); if (v) return v; await wait(300); } return null; };
let uid = null, browser;
try {
  const email = `fstoggle-${Date.now()}@example.com`, password = `T3st-${Math.random().toString(36).slice(2)}!`;
  const { data, error } = await admin.auth.admin.createUser({ email, password, email_confirm: true });
  if (error || !data?.user) throw new Error(`couldn't create the test player: ${error?.message ?? "no user"}`);
  uid = data.user.id;
  await admin.from("profiles").update({ home_lng: 3.3792, home_lat: 6.5095, home_set_at: new Date().toISOString(), prize_eligible: false }).eq("id", uid);
  const jar = new Map();
  const c = createServerClient(url, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY, { cookies: {
    getAll: () => [...jar].map(([n, value]) => ({ name: n, value })),
    setAll: (list) => list.forEach(({ name: n, value }) => (value ? jar.set(n, value) : jar.delete(n))) } });
  await c.auth.signInWithPassword({ email, password });

  browser = await puppeteer.launch({ executablePath: "C:/Program Files/Google/Chrome/Application/chrome.exe", headless: true, protocolTimeout: 300000, args: ["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"] });
  const page = await (await browser.createBrowserContext()).newPage();
  await page.setViewport({ width: 412, height: 915, isMobile: true, hasTouch: true });
  const problems = [];
  page.on("pageerror", (e) => problems.push(e.message));
  await page.setCookie(...[...jar].map(([n, value]) => ({ name: n, value, domain: "localhost", path: "/" })));
  const state = () => page.evaluate(() => ({
    full: !!document.fullscreenElement,
    chosen: localStorage.getItem("loota:fullscreen"),
    button: document.querySelector('[data-tool="fullscreen"]')?.getAttribute("aria-pressed") ?? null,
    upright: matchMedia("(orientation: portrait)").matches,
  }));

  // 1. Off to start
  await page.goto(`${BASE}/play`, { waitUntil: "domcontentloaded", timeout: 120000 });
  const sw = await until(() => page.$('[data-tool="fullscreen"]'), 90000);
  check("1. the map has the full screen switch", !!sw);
  let s = await state();
  check("…off to start", !s.full && s.button === "false" && s.chosen === null, JSON.stringify(s));
  await page.screenshot({ path: `${OUT}/fullscreen-1-off.png` });

  // 2. On
  await page.click('[data-tool="fullscreen"]');
  s = await until(async () => { const v = await state(); return v.full && v.button === "true" ? v : null; }, 10000) ?? (await state());
  check("2. tap: full screen", s.full && s.button === "true", JSON.stringify(s));
  check("…upright, not turned sideways", s.upright);
  check("…and remembered on", s.chosen === "on");
  await page.screenshot({ path: `${OUT}/fullscreen-2-on.png` });

  // 3. Off
  await page.click('[data-tool="fullscreen"]');
  s = await until(async () => { const v = await state(); return !v.full && v.button === "false" ? v : null; }, 10000) ?? (await state());
  check("3. tap again: out of full screen", !s.full && s.button === "false", JSON.stringify(s));
  check("…and remembered off", s.chosen === "off");

  // 4. The lobby's Play button follows the choice
  await page.evaluate(() => localStorage.setItem("loota:fullscreen", "on"));
  await page.goto(`${BASE}/lobby`, { waitUntil: "networkidle2", timeout: 120000 });
  await page.click('a[href="/play"]');
  s = await until(async () => { const v = await state(); return v.full ? v : null; }, 15000) ?? (await state());
  check("4. switched on: the lobby's Play goes full screen", s.full, JSON.stringify(s));
  await until(() => page.$('[data-tool="fullscreen"]'), 90000);
  s = await state();
  check("…and the map's switch shows on", s.button === "true", JSON.stringify(s));
  await page.evaluate(() => localStorage.setItem("loota:fullscreen", "off"));
  await page.goto(`${BASE}/lobby`, { waitUntil: "networkidle2", timeout: 120000 });
  await page.click('a[href="/play"]');
  await wait(3000);
  s = await state();
  check("…switched off: a normal page", !s.full, JSON.stringify(s));

  // 5. Phones only
  for (const [label, view] of [["a tablet", { width: 820, height: 1180, isMobile: true, hasTouch: true }], ["a computer", { width: 1440, height: 900 }]]) {
    const other = await page.browserContext().newPage();
    await other.setViewport(view);
    await other.goto(`${BASE}/play`, { waitUntil: "domcontentloaded", timeout: 120000 });
    const tools = await until(() => other.$('[data-tool="directions"]'), 90000);
    const sw = await other.$('[data-tool="fullscreen"]');
    check(`5. ${label}: no full screen switch`, !!tools && !sw);
    await other.close();
  }
  check("no page errors", problems.length === 0, problems.slice(0, 2).join(" | "));
} catch (e) {
  fails++;
  console.log("ERROR", e?.message ?? e);
} finally {
  await browser?.close();
  if (uid) await admin.auth.admin.deleteUser(uid);
  console.log(fails ? `${fails} FAILED` : "ALL PASSED");
}
