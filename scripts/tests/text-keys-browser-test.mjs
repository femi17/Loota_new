// The game's own keyboard for search and chat boxes (owner, 22 Dec 2026: "When the address icon pops up. can we use a
// built in keyboard instead, because keyboard on landscape covers the whole screen, we can just build the keyboard, in
// the modal, also do this for where keyboard input is necessary too. Like when you click on buses icon etc"). On an
// Android phone held sideways, in free roam in Lagos (no hunt):
//   1. 📍 Directions: the phone's keyboard stays shut (inputmode none), the game's keyboard is in the drawer under the box;
//      typing a place works (sentence case), 123 types numbers, ⌫ deletes, the places found show above the keys and
//      everything fits on the screen; Go picks the first place and the route starts;
//   2. ⌄ puts the keys away, tapping the box brings them back; ⌨ hands the box to the phone's own keyboard;
//   3. the bus/taxi panel's taxi box and the radio's station finder get the same keys, inside their drawers;
//   4. upright too.
// The temporary player (an admin who can't win prizes) is deleted.   SHOTS=<folder> node scripts/tests/text-keys-browser-test.mjs
import { createRequire } from "node:module";
import puppeteer from "puppeteer-core";
const app = createRequire(new URL("../../package.json", import.meta.url));
const { createClient } = app("@supabase/supabase-js");
const { createServerClient } = app("@supabase/ssr");
process.loadEnvFile(new URL("../../.env.local", import.meta.url));
const OUT = process.env.SHOTS ?? (await import("node:os")).tmpdir();
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const admin = createClient(url, process.env.SUPABASE_SECRET_KEY, { auth: { persistSession: false } });
const HOME = { lng: 3.3787, lat: 6.5186 }; // Lagos
const ANDROID = "Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130 Mobile Safari/537.36";
let id = null, browser;
let fails = 0;
const check = (label, ok, extra = "") => { if (!ok) fails++; console.log(`${ok ? "PASS" : "FAIL"}  ${label}${extra ? `  (${extra})` : ""}`); };
async function until(page, fn, ms = 30000, ...args) {
  for (let t = 0; t < ms; t += 300) { if (await page.evaluate(fn, ...args).catch(() => false)) return true; await wait(300); }
  return false;
}

try {
  const email = `textkeys-${Date.now()}@example.com`, password = `T3st-${Math.random().toString(36).slice(2)}!`;
  const { data } = await admin.auth.admin.createUser({ email, password, email_confirm: true });
  id = data.user.id;
  await admin.from("profiles").update({ is_admin: true, prize_eligible: false, username: `Keys${Date.now() % 1000}`, home_lng: HOME.lng, home_lat: HOME.lat, home_set_at: new Date().toISOString() }).eq("id", id);
  await admin.from("player_positions").upsert({ user_id: id, lng: HOME.lng, lat: HOME.lat, mode: "walk", energy: 100, updated_at: new Date().toISOString() });
  const jar = new Map();
  const c = createServerClient(url, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY, { cookies: {
    getAll: () => [...jar].map(([n, value]) => ({ name: n, value })),
    setAll: (list) => list.forEach(({ name: n, value }) => (value ? jar.set(n, value) : jar.delete(n))) } });
  await c.auth.signInWithPassword({ email, password });

  browser = await puppeteer.launch({ executablePath: "C:/Program Files/Google/Chrome/Application/chrome.exe", headless: true, protocolTimeout: 300000, args: ["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"] });
  const problems = [];
  const page = await (await browser.createBrowserContext()).newPage();
  const screen = (width, height) => page.emulate({ viewport: { deviceScaleFactor: 2, isMobile: true, hasTouch: true, width, height, isLandscape: width > height }, userAgent: ANDROID });
  await screen(844, 390);
  page.on("pageerror", (e) => problems.push(e.message));
  await page.setCookie(...[...jar].map(([n, value]) => ({ name: n, value, domain: "localhost", path: "/" })));
  await page.evaluateOnNewDocument((uid) => {
    document.addEventListener("DOMContentLoaded", () => { const s = document.createElement("style"); s.textContent = "nextjs-portal{display:none!important}"; document.head.append(s); });
    try { localStorage.setItem(`loota:welcome:${uid}`, "1"); } catch {}
  }, id);
  await page.goto("http://localhost:3000/play", { waitUntil: "domcontentloaded", timeout: 120000 });
  await until(page, () => !!document.querySelector('button[aria-label="Get directions"]'), 90000);
  await wait(4000);

  const typeKeys = async (keys) => { for (const k of keys) { await page.evaluate((k) => document.querySelector(`[data-game-keys] [data-key="${CSS.escape(k)}"]`)?.click(), k); await wait(60); } };
  const box = (scope) => page.evaluate((s) => { const b = document.querySelector(`${s} input[data-keys="text"]`); return b ? { value: b.value, mode: b.inputMode, focused: document.activeElement === b } : null; }, scope);
  const keysIn = (scope) => page.evaluate((s) => {
    const k = document.querySelector(`${s} [data-game-keys]`);
    if (!k) return null;
    const r = k.getBoundingClientRect(), d = document.querySelector(s).getBoundingClientRect();
    return { mode: k.getAttribute("data-game-keys"), inside: r.left >= d.left - 1 && r.right <= d.right + 1, onScreen: r.top >= 0 && r.bottom <= innerHeight + 1, top: Math.round(r.top), bottom: Math.round(r.bottom), h: innerHeight };
  }, scope);

  const seen = (scope) => page.evaluate((s) => { const b = document.activeElement, k = document.querySelector(`${s} [data-game-keys]`); if (!(b instanceof HTMLInputElement) || !k) return null; const r = b.getBoundingClientRect(), kr = k.getBoundingClientRect(); return { boxTop: Math.round(r.top), boxBottom: Math.round(r.bottom), keysTop: Math.round(kr.top), ok: r.top >= 0 && r.bottom <= kr.top + 1 }; }, scope);
  // ---- 1. Directions
  await page.evaluate(() => document.querySelector('button[aria-label="Get directions"]')?.click());
  const D = '[data-drawer="directions"]';
  check("Directions opens", await until(page, (s) => !!document.querySelector(s), 10000, D));
  await wait(600);
  const b1 = await box(D);
  check("the phone's keyboard stays shut (inputmode none), the box ready to type", b1?.mode === "none" && b1?.focused, JSON.stringify(b1));
  const k1 = await keysIn(D);
  check("the game's keyboard is in the drawer, on the screen", k1?.mode === "text" && k1.inside && k1.onScreen, JSON.stringify(k1));
  check("…the box shows above the keys", !!(await seen(D))?.ok, JSON.stringify(await seen(D)));
  await typeKeys(["I", "K", "E", "J", "A", " ", "C", "I", "T", "Y"]);
  check("typing works, in sentence case", (await box(D))?.value === "Ikeja city", (await box(D))?.value);
  await typeKeys(["back", "back", "back", "back", "back"]);
  check("⌫ deletes", (await box(D))?.value === "Ikeja", (await box(D))?.value);
  await typeKeys(["numbers"]);
  check("123: the numbers page", await page.evaluate(() => !!document.querySelector('[data-game-keys] [data-key="7"]') && !document.querySelector('[data-game-keys] [data-key="Q"]')));
  await typeKeys(["1", "back", "numbers"]);
  check("…types numbers, and ABC comes back", (await box(D))?.value === "Ikeja" && (await page.evaluate(() => !!document.querySelector('[data-game-keys] [data-key="Q"]'))));
  const found = await until(page, (s) => document.querySelectorAll(`${s} [role="listbox"] button`).length > 0, 20000, D);
  check("the places found show", found);
  const order = await page.evaluate((s) => {
    const list = document.querySelector(`${s} [role="listbox"]`)?.getBoundingClientRect(), keys = document.querySelector(`${s} [data-game-keys]`)?.getBoundingClientRect(), input = document.querySelector(`${s} input`)?.getBoundingClientRect();
    return list && keys && input ? { listAboveKeys: list.top < keys.top, boxOnScreen: input.top >= 0 && input.bottom <= innerHeight, firstPlaceOnScreen: list.top + 40 <= keys.top, wholeListAboveKeys: list.bottom <= keys.top + 1, listUnderBox: list.top >= input.bottom - 1, list: [Math.round(list.top), Math.round(list.bottom)], keysTop: Math.round(keys.top) } : null;
  }, D);
  check("…above the keys, with the box and the first place on the screen", !!order && order.listAboveKeys && order.boxOnScreen && order.firstPlaceOnScreen, JSON.stringify(order));
  check("…the whole list between the box and the keys (none of it under the keys)", !!order && order.wholeListAboveKeys && order.listUnderBox, JSON.stringify(order));
  await page.screenshot({ path: `${OUT}/text-keys-1-directions.png` });
  if (found) {
    await typeKeys(["enter"]);
    check("Go picks the first place: the drawer closes and the route starts", await until(page, (s) => !document.querySelector(s) && !!document.querySelector('[role="status"][aria-label="Directions"], [data-guide]'), 20000, D));
  }

  // ---- 2. ⌄ and ⌨
  await page.evaluate(() => document.querySelector('button[aria-label="Get directions"]')?.click());
  await until(page, (s) => !!document.querySelector(`${s} [data-game-keys]`), 10000, D);
  await typeKeys(["hide"]);
  await wait(300);
  check("⌄ puts the keys away", !(await keysIn(D)));
  await page.evaluate((s) => document.querySelector(`${s} input`)?.focus(), D);
  check("tapping the box brings them back", await until(page, (s) => !!document.querySelector(`${s} [data-game-keys]`), 5000, D));
  await typeKeys(["phone"]);
  await wait(500);
  const b2 = await box(D);
  check("⌨ hands the box to the phone's keyboard (and the game's keys go)", b2?.mode === "text" && !(await keysIn(D)), JSON.stringify(b2));
  await page.evaluate(() => document.querySelector('[data-drawer="directions"] button[aria-label="Close"]')?.click());
  await wait(500);

  // ---- 3. The bus/taxi panel's taxi box, and the radio's station finder
  await page.evaluate(() => document.querySelector('button[data-tool="transit"]')?.click());
  const T = '[data-drawer]';
  const taxi = await until(page, () => [...document.querySelectorAll('[data-drawer] input[data-keys="text"]')].length > 0, 15000);
  check("the bus/taxi panel has a text box with the game's keys", taxi);
  if (taxi) {
    await page.evaluate(() => { const all = [...document.querySelectorAll('[data-drawer] input[data-keys="text"]')]; all[all.length - 1].focus(); });
    await wait(400);
    const kt = await keysIn(T);
    check("…tap it: the keys show in the panel, on the screen", kt?.mode === "text" && kt.inside && kt.onScreen, JSON.stringify(kt));
    await typeKeys(["Y", "A", "B", "A"]);
    const typed = await page.evaluate(() => document.activeElement?.value ?? null);
    check("…and type into it", typed === "Yaba", String(typed));
    const st = await seen(T);
    check("…the taxi box shows above the keys, not under them", !!st?.ok, JSON.stringify(st));
    const tf = await until(page, () => [...document.querySelectorAll('[data-drawer] [role="listbox"] button')].length > 0, 20000);
    check("…the taxi places found show", tf);
    await wait(500);
    const to = await page.evaluate(() => {
      const b = document.activeElement, list = b?.closest("[data-keys-scope]")?.querySelector('[role="listbox"]'), keys = b?.closest("[data-keys-scope]")?.querySelector("[data-game-keys]");
      if (!(b instanceof HTMLInputElement) || !list || !keys) return null;
      const r = b.getBoundingClientRect(), l = list.getBoundingClientRect(), k = keys.getBoundingClientRect();
      return { box: [Math.round(r.top), Math.round(r.bottom)], list: [Math.round(l.top), Math.round(l.bottom)], keysTop: Math.round(k.top), ok: r.top >= 0 && l.top >= r.bottom - 1 && l.bottom <= k.top + 1 && l.height >= 60 };
    });
    check("…the taxi places sit between the box and the keys, none under the keys", !!to?.ok, JSON.stringify(to));
    await page.screenshot({ path: `${OUT}/text-keys-2b-taxi-places.png` });
    await page.screenshot({ path: `${OUT}/text-keys-2-taxi.png` });
  }
  await page.evaluate(() => document.querySelector('button[data-tool="transit"]')?.click());
  await wait(600);
  await page.evaluate(() => document.querySelector('button[data-tool="radio"]')?.click());
  const R = '[data-drawer="radio"]';
  if (await until(page, (s) => !!document.querySelector(`${s} input[data-keys="text"]`), 10000, R)) {
    check("the radio's finder: no keys until it's tapped", !(await keysIn(R)));
    await page.evaluate((s) => document.querySelector(`${s} input[data-keys="text"]`)?.focus(), R);
    await wait(400);
    const kr = await keysIn(R);
    check("…tapped: the keys in the radio panel, on the screen", kr?.mode === "text" && kr.inside && kr.onScreen, JSON.stringify(kr));
    await typeKeys(["C", "O", "O", "L"]);
    check("…typing finds stations", (await box(R))?.value === "Cool", (await box(R))?.value);
    check("…the finder shows above the keys", !!(await seen(R))?.ok, JSON.stringify(await seen(R)));
    await page.screenshot({ path: `${OUT}/text-keys-3-radio.png` });
  } else console.log("(the radio has 8 stations or fewer here: no finder to test)");
  await page.evaluate(() => document.querySelector('button[data-tool="radio"]')?.click());
  await wait(500);

  // ---- 4. Upright
  await screen(390, 844);
  await wait(1500);
  await page.evaluate(() => document.querySelector('button[aria-label="Get directions"]')?.click());
  await until(page, (s) => !!document.querySelector(`${s} [data-game-keys]`), 10000, D);
  const k4 = await keysIn(D);
  check("upright: the keys in the drawer, on the screen", k4?.mode === "text" && k4.inside && k4.onScreen, JSON.stringify(k4));
  await page.screenshot({ path: `${OUT}/text-keys-4-upright.png` });
  check("no page errors", problems.length === 0, problems.slice(0, 3).join(" | "));
} catch (e) {
  fails++;
  console.log("ERROR", e);
} finally {
  await browser?.close();
  if (id) {
    await admin.from("player_positions").delete().eq("user_id", id);
    await admin.auth.admin.deleteUser(id);
  }
  console.log(fails ? `${fails} FAILED` : "ALL PASS");
}
