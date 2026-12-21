// Full screen and sideways on a phone (owner, 8 Nov 2026: "on mobile, when a user clicks on free roam or joins a hunt,
// can we make the hunt/play page a landscape mode in fullscreen. That way gives users more room to see the screen and
// move"). On an Android phone:
//   1. the lobby's "Play free roam" tapped: the map opens full screen;
//   2. the map reloaded (full screen is lost): one offer to play full screen; tapped, full screen again;
//   3. held sideways in a hunt (a story hunt's nine tools): every tool on the screen, none off the bottom;
// and on an iPhone (no full screen for web pages): held upright, a hint to turn the phone, gone once it's turned.
// The test hunt and player are deleted.   SHOTS=<folder> node scripts/tests/fullscreen-browser-test.mjs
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
const ago = (s) => new Date(Date.now() - s * 1000).toISOString();
const HOME = { lng: 3.3787, lat: 6.5186 };
const ANDROID = "Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130 Mobile Safari/537.36";
const IPHONE = "Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1";
let id = null, huntId = null, browser;
let fails = 0;
const check = (label, ok, extra = "") => { if (!ok) fails++; console.log(`${ok ? "PASS" : "FAIL"}  ${label}${extra ? `  (${extra})` : ""}`); };
async function until(page, fn, ms = 30000) {
  for (let t = 0; t < ms; t += 400) { if (await page.evaluate(fn).catch(() => false)) return true; await wait(400); }
  return false;
}

try {
  const email = `fullscr-${Date.now()}@example.com`, password = `T3st-${Math.random().toString(36).slice(2)}!`;
  const { data } = await admin.auth.admin.createUser({ email, password, email_confirm: true });
  id = data.user.id;
  // An admin (only admins see test hunts: owner, 21 Dec 2026) who can't win anything
  await admin.from("profiles").update({ home_lng: HOME.lng, home_lat: HOME.lat, home_set_at: new Date().toISOString(), is_admin: true, prize_eligible: false }).eq("id", id);
  await admin.from("player_positions").upsert({ user_id: id, lng: HOME.lng, lat: HOME.lat, mode: "walk", energy: 100, updated_at: ago(30) });
  const jar = new Map();
  const c = createServerClient(url, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY, { cookies: {
    getAll: () => [...jar].map(([n, value]) => ({ name: n, value })),
    setAll: (list) => list.forEach(({ name: n, value }) => (value ? jar.set(n, value) : jar.delete(n))) } });
  await c.auth.signInWithPassword({ email, password });
  browser = await puppeteer.launch({ executablePath: "C:/Program Files/Google/Chrome/Application/chrome.exe", headless: true, protocolTimeout: 300000,
    args: ["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"] });
  const problems = [];
  const phone = async (ua, viewport, noFullscreen = false) => {
    const page = await (await browser.createBrowserContext()).newPage();
    await page.emulate({ viewport: { deviceScaleFactor: 2, isMobile: true, hasTouch: true, ...viewport }, userAgent: ua });
    page.on("pageerror", (e) => problems.push(e.message));
    await page.setCookie(...[...jar].map(([n, value]) => ({ name: n, value, domain: "localhost", path: "/" })));
    await page.evaluateOnNewDocument((uid, no) => {
      try { localStorage.setItem(`loota:welcome:${uid}`, "1"); } catch {}
      if (no) delete Element.prototype.requestFullscreen; // an iPhone's Safari: no full screen for pages
      // Android's turning, pretended (a desktop browser can't): allowed only in full screen, and refused while the
      // screen is still changing (the first 300 ms after full screen begins), as a real phone can
      let changedAt = 0;
      window.__turn = { locked: null, calls: 0 };
      document.addEventListener("fullscreenchange", () => {
        changedAt = performance.now();
        if (!document.fullscreenElement) window.__turn.locked = null; // leaving full screen lets go
      });
      try {
        Object.defineProperty(ScreenOrientation.prototype, "lock", { configurable: true, value: async function (o) {
          window.__turn.calls++;
          if (!document.fullscreenElement || performance.now() - changedAt < 300) throw new DOMException("not now", "NotSupportedError");
          window.__turn.locked = o;
        } });
        Object.defineProperty(ScreenOrientation.prototype, "unlock", { configurable: true, value: function () { window.__turn.locked = null; } });
      } catch {}
    }, id, noFullscreen);
    return page;
  };
  const tapText = async (page, re) => {
    const el = await page.evaluateHandle((src) => [...document.querySelectorAll("a, button")].find((x) => new RegExp(src).test(x.textContent ?? "")) ?? null, re.source);
    await el.asElement()?.evaluate((x) => x.scrollIntoView({ block: "center" }));
    await wait(300);
    const box = await el.asElement()?.boundingBox();
    if (!box) return false;
    await page.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2);
    return true;
  };
  const full = (page) => page.evaluate(() => !!document.fullscreenElement);

  // 1. From the lobby
  const android = await phone(ANDROID, { width: 390, height: 844 });
  await android.goto("http://localhost:3000/lobby", { waitUntil: "networkidle2", timeout: 120000 });
  const tapped = await tapText(android, /Play free roam/);
  const onMap = await until(android, () => location.pathname === "/play" && !!document.querySelector("canvas.maplibregl-canvas"), 60000);
  check("Android, the lobby's Play free roam tapped: the map opens full screen", tapped && onMap && (await full(android)), `on the map ${onMap}, full screen ${await full(android)}`);
  const turned = (page) => page.evaluate(() => window.__turn.locked);
  check("…and turned sideways", (await until(android, () => window.__turn.locked === "landscape", 5000)) && true, `locked ${await turned(android)}`);
  await wait(4000);
  check("…and no offer to go full screen (it is already)", !(await android.$("[data-fullscreen-offer]")));

  // 2. Reloaded: the offer
  await android.reload({ waitUntil: "domcontentloaded" });
  const offered = await until(android, () => document.querySelector("[data-fullscreen-offer]")?.getAttribute("data-fullscreen-offer") === "fullscreen", 40000);
  check("reloaded (full screen lost): one offer to play full screen", offered && !(await full(android)));
  await android.screenshot({ path: `${OUT}/fullscreen-offer.png` });
  await tapText(android, /^Full screen$/);
  const again = await until(android, () => !!document.fullscreenElement, 5000);
  check("…tapped: full screen again, and the offer goes", again && !(await android.$("[data-fullscreen-offer]")));
  // The way out (owner, 8 Nov 2026: "how do I go out of fullscreen mode, I went to the lobby, and it was still on landscape")
  await android.evaluate(() => document.querySelector('button[aria-label="Help"]')?.click());
  await until(android, () => !!document.querySelector("[data-fullscreen-switch]"), 5000);
  const label = await android.evaluate(() => document.querySelector("[data-fullscreen-switch]")?.textContent?.trim() ?? "");
  await tapText(android, /Exit full screen/);
  const out = await until(android, () => !document.fullscreenElement, 5000);
  check("the help panel: 'Exit full screen' leaves full screen", label === "⛶ Exit full screen" && out, label);
  await wait(1500); // the screen settles back first
  await tapText(android, /^⛶ Full screen$/);
  check("…and '⛶ Full screen' goes back in", await until(android, () => !!document.fullscreenElement, 5000));
  // Owner, 21 Dec 2026: "When I switch out of fullscreen, I cannot go back to landscape again"
  check("…turned sideways again (held there though the phone first refuses while the screen changes)", !!(await until(android, () => window.__turn.locked === "landscape", 5000)), `locked ${await turned(android)}, ${await android.evaluate(() => window.__turn.calls)} tries`);
  const panel = (open) => android.evaluate(async (want) => {
    const isOpen = () => !!document.querySelector("[data-fullscreen-switch]");
    if (isOpen() !== want) document.querySelector('button[aria-label="Help"]')?.click();
    await new Promise((r) => setTimeout(r, 500));
    return isOpen() === want;
  }, open);
  // Left with the switch: touching the map leaves it so
  await tapText(android, /Exit full screen/);
  await until(android, () => !document.fullscreenElement, 5000);
  await panel(false);
  await android.touchscreen.tap(195, 600); // the map
  await wait(1500);
  check("…left with the switch: a touch on the map doesn't go back in", !(await full(android)));
  // Owner, 21 Dec 2026: "Anytime hunt page is opened, it should turn to landscape immediately" (from the first touch)
  await android.goto("http://localhost:3000/play", { waitUntil: "domcontentloaded" }); // opened straight, no lobby tap
  await until(android, () => !!document.querySelector("canvas.maplibregl-canvas"), 60000);
  await wait(2500);
  check("the map opened straight (a link, a reload): not full screen until touched", !(await full(android)));
  await android.touchscreen.tap(195, 600);
  check("…the first touch anywhere: full screen and sideways", !!(await until(android, () => !!document.fullscreenElement && window.__turn.locked === "landscape", 5000)), `full ${await full(android)}, locked ${await turned(android)}`);
  // Full screen lost another way (Android's back gesture): offered again, and the next touch goes back in
  await android.evaluate(() => document.exitFullscreen());
  const reoffered = await until(android, () => document.querySelector("[data-fullscreen-offer]")?.getAttribute("data-fullscreen-offer") === "fullscreen", 8000);
  check("closed by the back gesture: offered again", !!reoffered && !(await full(android)));
  await android.touchscreen.tap(195, 600);
  check("…the next touch: full screen and sideways again", !!(await until(android, () => !!document.fullscreenElement && window.__turn.locked === "landscape", 5000)), `locked ${await turned(android)}`);
  await panel(false);

  const back = await android.evaluateHandle(() => document.querySelector('a[aria-label="Back to the lobby"]'));
  const bb = await back.asElement()?.boundingBox();
  if (bb) await android.touchscreen.tap(bb.x + bb.width / 2, bb.y + bb.height / 2);
  const lobby = await until(android, () => location.pathname === "/lobby", 30000);
  const left = await until(android, () => !document.fullscreenElement, 10000);
  check("back to the lobby: out of full screen (and no longer held sideways)", lobby && left);
  await android.close();

  // 3. Sideways in a story hunt: every tool on the screen
  const { data: hunt, error } = await admin.from("hunts").insert({ title: "Full screen test (automated)", prize: "Nothing", winners: 1, starts_at: ago(3600), ends_at: new Date(Date.now() + 3600e3).toISOString(), published: true, test_only: true, all_day: true }).select("id").single();
  if (error) throw error;
  huntId = hunt.id;
  await admin.from("hunt_keys").insert({ hunt_id: huntId, n: 1, riddle: "Where?", category: "general", trial_kind: "puzzle", area_lng: 3.39, area_lat: 6.50, area_radius_m: 1500, spot_lng: 3.39, spot_lat: 6.50, exact_m: 300 });
  await admin.from("hunt_players").insert({ hunt_id: huntId, user_id: id });
  const sideways = await phone(ANDROID, { width: 844, height: 390, isLandscape: true });
  await sideways.goto(`http://localhost:3000/play?hunt=${huntId}`, { waitUntil: "domcontentloaded", timeout: 120000 });
  await until(sideways, () => !!document.querySelector('[data-tool="leaderboard"]'), 60000);
  await wait(3000);
  const tools = await sideways.evaluate(() => [...document.querySelectorAll('nav[aria-label="Tools"] button')].map((b) => { const r = b.getBoundingClientRect(); return { bottom: r.bottom, right: r.right, label: b.getAttribute("aria-label") }; }));
  const h = await sideways.evaluate(() => window.innerHeight);
  const off = tools.filter((t) => t.bottom > h || t.right > 844);
  check("held sideways in a hunt: every tool on the screen", tools.length >= 6 && tools.every((t) => t.bottom <= h && t.right <= 844), `${tools.length} tools; lowest at ${Math.round(Math.max(...tools.map((t) => t.bottom)))} of ${h}${off.length ? `; off: ${off.map((t) => t.label).join(", ")}` : ""}`);
  // Owner, 8 Nov 2026: "the joystick blocks, putting it under the leadboard icon or above should be better"
  const place = await sideways.evaluate(() => {
    const box = (el) => { const r = el?.getBoundingClientRect(); return r ? { left: r.left, right: r.right, top: r.top, bottom: r.bottom } : null; };
    const stick = box(document.querySelector('[aria-label^="Joystick"]'));
    const all = [...document.querySelectorAll('nav[aria-label="Tools"] button')].map((b) => ({ label: b.getAttribute("aria-label"), ...box(b) }));
    const hit = stick ? all.filter((t) => t.left < stick.right && t.right > stick.left && t.top < stick.bottom && t.bottom > stick.top).map((t) => t.label) : [];
    return { lamp: box(document.querySelector('[data-tool="lamp"]')), board: box(document.querySelector('[data-tool="leaderboard"]')), stick: !!stick, hit };
  });
  // (The lamp is free roam's: racing in a hunt it isn't in the tools: owner, 8 Nov 2026.)
  check("…no lamp while racing in the hunt; the leaderboard in the far right column", !place.lamp && !!place.board && place.board.right > 800, JSON.stringify({ lamp: place.lamp, board: place.board }));
  check("…and no joystick on the map (owner, 8 Nov 2026: players don't steer; it's only in the key's world)", !place.stick);
  // Owner, 8 Nov 2026: "on the landscape mode, the action button and the toast messages can be below, not blocking the
  // avatar, there is enought space between the joystick and the sprint button"
  const bottom = await sideways.evaluate(() => {
    const box = (el) => { const r = el?.getBoundingClientRect(); return r && r.width ? { left: r.left, right: r.right, top: r.top, bottom: r.bottom } : null; };
    const sprint = box([...document.querySelectorAll("button")].find((b) => b.textContent?.trim() === "SPRINT"));
    const drive = box(document.querySelector("button[data-drive]"));
    const street = box(document.querySelector('[aria-label^="You\'re on"]'));
    const hint = box(document.querySelector('p[role="status"]'));
    return { sprint, drive, street, hint, h: window.innerHeight, mid: window.innerHeight / 2 };
  });
  const clear = (b) => !!b && b.left >= 0 && b.right <= Math.min(bottom.sprint?.left ?? 844, bottom.drive?.left ?? 844) + 2;
  check("sideways: the street name and the messages along the bottom, clear of STOP and SPRINT", (!bottom.street || (clear(bottom.street) && bottom.street.bottom > bottom.h - 30)) && clear(bottom.hint) && bottom.hint.bottom > bottom.h - 30, JSON.stringify({ street: bottom.street, hint: bottom.hint, sprint: bottom.sprint?.left, drive: bottom.drive?.left }));
  check("…clear of the hunter in the middle of the screen", bottom.hint.top > bottom.mid + 40, `messages from ${Math.round(bottom.hint.top)} px; the middle ${bottom.mid}`);
  // Owner, 8 Nov 2026: "The toast font size should be reduce on mobile."
  const sideSize = await sideways.evaluate(() => parseFloat(getComputedStyle(document.querySelector('p[role="status"]')).fontSize));
  check("…in smaller type on a phone (12 px, was 14)", sideSize <= 12.5, `${sideSize} px`);
  for (let i = 0; i < 4; i++) {
    await sideways.evaluate(() => [...document.querySelectorAll("button")].find((b) => /Skip|Not now|^✕$/.test(b.textContent?.trim() ?? ""))?.click());
    await wait(1200);
  }
  await sideways.screenshot({ path: `${OUT}/fullscreen-sideways-hunt.png` });
  await sideways.close();

  // 4. An iPhone held upright: the hint to turn it
  const iphone = await phone(IPHONE, { width: 390, height: 844 }, true);
  await iphone.goto("http://localhost:3000/play", { waitUntil: "domcontentloaded", timeout: 120000 });
  const hint = await until(iphone, () => document.querySelector("[data-fullscreen-offer]")?.getAttribute("data-fullscreen-offer") === "turn", 40000);
  check("iPhone held upright: a hint to turn the phone sideways (no full screen there)", hint);
  const upSize = await iphone.evaluate(() => parseFloat(getComputedStyle(document.querySelector('p[role="status"]')).fontSize));
  check("upright on a phone, the messages in smaller type (about 14 px, was 16)", upSize <= 14, `${upSize} px`);
  await iphone.screenshot({ path: `${OUT}/fullscreen-iphone-hint.png` });
  await iphone.setViewport({ width: 844, height: 390, deviceScaleFactor: 2, isMobile: true, hasTouch: true, isLandscape: true });
  const gone = await until(iphone, () => !document.querySelector("[data-fullscreen-offer]"), 5000);
  check("…turned sideways: the hint goes", gone);
  await iphone.close();
  check("no page errors", problems.length === 0, problems.join(" / "));
} catch (e) {
  fails++;
  console.log("ERROR", e);
} finally {
  await browser?.close();
  if (huntId) await admin.from("hunts").delete().eq("id", huntId);
  if (id) await admin.auth.admin.deleteUser(id);
  console.log(`hunt and test player deleted; ${fails ? `${fails} FAILED` : "all passed"}`);
  process.exit(fails ? 1 : 0);
}
