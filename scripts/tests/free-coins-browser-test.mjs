// Free coins while the shop runs on Paystack's test keys (owner, 20 Dec 2026: "add a free on the wallet on the
// dashboard, and also let them know instead of using the card, they should just click on success"). As a temporary
// player (deleted after):
//   1. the lobby's wallet: "+ FREE", and it opens the coin shop on the map;
//   2. the shop: "Free coins", the prices crossed out with FREE, and "just tap Success";
//   3. the map's wallet: FREE;
//   4. Paystack's window: tick Success, tap Pay, and the coins arrive.
//   SHOTS=<folder> BASE=http://localhost:3001 node scripts/tests/free-coins-browser-test.mjs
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
const until = async (fn, ms = 30000) => { for (let t = 0; t < ms; t += 500) { const v = await fn().catch(() => null); if (v) return v; await wait(500); } return null; };
let uid = null, browser;
try {
  const email = `freecoins-${Date.now()}@example.com`, password = `T3st-${Math.random().toString(36).slice(2)}!`;
  const { data, error } = await admin.auth.admin.createUser({ email, password, email_confirm: true });
  if (error || !data?.user) throw new Error(`couldn't create the test player: ${error?.message ?? "no user"}`);
  uid = data.user.id;
  // A home in Yaba, Lagos, so the lobby and map open
  await admin.from("profiles").update({ home_lng: 3.3792, home_lat: 6.5095, home_set_at: new Date().toISOString(), coins: 500, prize_eligible: false }).eq("id", uid);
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

  // 1. The lobby's wallet
  await page.goto(`${BASE}/lobby`, { waitUntil: "domcontentloaded", timeout: 120000 });
  const wallet = await until(() => page.evaluate(() => { const a = document.querySelector('header a[href="/play?coins=1"]'); return a ? a.textContent : null; }));
  check("1. the lobby's wallet says FREE", !!wallet && /FREE/.test(wallet), wallet ?? "none");
  await page.screenshot({ path: `${OUT}/free-coins-1-lobby.png` });
  await page.evaluate(() => document.querySelector('header a[href="/play?coins=1"]').click());

  // 2. The shop opens on the map
  const shop = await until(() => page.evaluate(() => { const d = document.querySelector('[role="dialog"][aria-label="Buy coins"]'); return d ? d.textContent : null; }), 90000);
  check("2. tapping it opens the coin shop on the map", !!shop);
  if (shop) {
    check("…titled Free coins", /Free coins/.test(shop));
    check("…says tick Success, tap Pay, no card", /tick Success/.test(shop) && /tap Pay/.test(shop) && /no card/i.test(shop));
    const free = await page.evaluate(() => [...document.querySelectorAll('[aria-label="Buy coins"] li')].filter((li) => li.querySelector("s") && /FREE/.test(li.textContent)).length);
    check("…every pack: price crossed out, FREE", free === 5, `${free} of 5`);
  }
  check("…and the address is clean again", !(await page.evaluate(() => location.search.includes("coins="))));
  await wait(1500);
  await page.screenshot({ path: `${OUT}/free-coins-2-shop.png` });

  // 3. The map's wallet
  await page.evaluate(() => document.querySelector('[aria-label="Buy coins"] [aria-label="Close"]').click());
  const mapWallet = await until(() => page.evaluate(() => { const b = document.querySelector('button[title="Coins: get more free"]'); return b ? b.textContent : null; }));
  check("3. the map's wallet says FREE", !!mapWallet && /FREE/.test(mapWallet), mapWallet ?? "none");
  await page.screenshot({ path: `${OUT}/free-coins-3-map.png` });

  // 4. Paystack's window: Success
  await page.evaluate(() => document.querySelector('button[title="Coins: get more free"]').click());
  await until(() => page.evaluate(() => !!document.querySelector('[aria-label="Buy coins"]')));
  await page.evaluate(() => [...document.querySelectorAll('[aria-label="Buy coins"] li button')][0].click());
  const frame = await until(async () => page.frames().find((f) => /paystack/.test(f.url()) && f.url().includes("checkout")) ?? null, 45000);
  check("4. Paystack's window opens", !!frame, frame?.url().slice(0, 60) ?? "none");
  let success = null;
  if (frame) {
    success = await until(() => frame.evaluate(() => {
      const el = [...document.querySelectorAll("button, a, [role=button], li, div")].find((e) => e.children.length < 4 && /^\s*Success\s*$/i.test(e.textContent ?? ""));
      if (!el) return null;
      el.setAttribute("data-success", "1");
      return true;
    }), 45000);
    await page.screenshot({ path: `${OUT}/free-coins-4-paystack.png` });
    check("…with a Success button", !!success);
    if (success) {
      await frame.evaluate(() => document.querySelector("[data-success]").click());
      await wait(800);
      const pay = await until(() => frame.evaluate(() => { const b = [...document.querySelectorAll("button")].find((x) => /^\s*Pay\b/i.test(x.textContent ?? "") && !x.disabled); if (!b) return null; b.click(); return b.textContent.trim(); }), 20000);
      check("…then Pay", !!pay, pay ?? "no Pay button");
      const thanks = await until(() => page.evaluate(() => { const s = document.querySelector('[aria-label="Buy coins"] [role="status"]'); return s && /coins!/.test(s.textContent) ? s.textContent : null; }), 90000);
      await page.screenshot({ path: `${OUT}/free-coins-5-paid.png` });
      const { data: p } = await admin.from("profiles").select("coins").eq("id", uid).single();
      check("…tapping it: the coins arrive", !!thanks && p.coins === 1000, `${thanks ?? "no message"}; balance ${p.coins}`);
    }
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
