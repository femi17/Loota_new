// The lobby, hunt first (owner, 18 Dec 2026: "Hunt should be placed priority on, free roam, can be on the right as a
// sidebar, that way the picture and the details about the hunt shows there"): the next open hunt is the big first card
// with its story pictures, countdown, prize and Join (never pressed here); Free roam sits in the sidebar (right on a
// desktop, below on a phone). Once in a live hunt (one key found), that hunt is the big card ("Key 2 of 3", Continue
// the hunt). Fits a phone. A throwaway hunt and the test player are deleted.
//   SHOTS=<folder> node scripts/tests/lobby-browser-test.mjs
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
let id = null, hunt = null, browser;
let fails = 0;
const check = (label, ok, extra = "") => { if (!ok) fails++; console.log(`${ok ? "PASS" : "FAIL"}  ${label}${extra ? `  (${extra})` : ""}`); };
const spot = { lng: 3.3787, lat: 6.5186 };

try {
  const email = `lobby-${Date.now()}@example.com`, password = `T3st-${Math.random().toString(36).slice(2)}!`;
  const { data } = await admin.auth.admin.createUser({ email, password, email_confirm: true });
  id = data.user.id;
  await admin.from("profiles").update({ home_lng: spot.lng, home_lat: spot.lat, home_set_at: new Date().toISOString() }).eq("id", id);
  const jar = new Map();
  const c = createServerClient(url, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY, { cookies: {
    getAll: () => [...jar].map(([n, value]) => ({ name: n, value })),
    setAll: (list) => list.forEach(({ name: n, value }) => (value ? jar.set(n, value) : jar.delete(n))) } });
  await c.auth.signInWithPassword({ email, password });

  browser = await puppeteer.launch({ executablePath: "C:/Program Files/Google/Chrome/Application/chrome.exe", headless: true, protocolTimeout: 300000,
    args: ["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"] });
  const page = await browser.newPage();
  await page.setViewport({ width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  const problems = [];
  page.on("pageerror", (e) => problems.push(e.message));
  await page.setCookie(...[...jar].map(([n, value]) => ({ name: n, value, domain: "localhost", path: "/" })));
  const look = () => page.evaluate(() => {
    const first = document.querySelector('main section[aria-label="The hunt"], main section[aria-label="Free roam"]');
    const side = document.querySelector('main aside');
    const r = (el) => el?.getBoundingClientRect() ?? null;
    return {
      first: first?.getAttribute("aria-label") ?? "",
      firstText: first?.textContent ?? "",
      pictures: first?.querySelectorAll("img").length ?? 0,
      play: first?.querySelector('a[href^="/play"]')?.getAttribute("href") ?? "",
      join: first?.querySelector('form button[type="submit"]')?.textContent ?? "",
      roam: side?.querySelector('section[aria-label="Free roam"] a[href="/play"]')?.textContent ?? "",
      sideBeside: (r(side)?.left ?? 0) > (r(first)?.right ?? 1e9) - 1,
      sideBelow: (r(side)?.top ?? 0) >= (r(first)?.bottom ?? 1e9) - 1,
      hunts: [...document.querySelectorAll('section[aria-label="Hunts"] article h3')].map((h) => h.textContent),
      wide: document.documentElement.scrollWidth > window.innerWidth,
    };
  });

  // 1. In no hunt, with an open hunt published: that hunt first and big, Free roam in the sidebar
  await page.goto("http://localhost:3000/lobby", { waitUntil: "networkidle2", timeout: 120000 });
  const before = await look();
  check("not in a hunt: the first card is the next hunt, with Join (not pressed)", before.first === "The hunt" && /Join/.test(before.join), `${before.first}: ${before.firstText.slice(0, 80)}`);
  check("…its story pictures and details (countdown, prize, keys)", before.pictures >= 1 && /Starts in|Ends in/.test(before.firstText) && /Prize/.test(before.firstText) && /Keys/.test(before.firstText), `${before.pictures} pictures`);
  check("…Free roam in the sidebar, below the hunt on a phone", /Play free roam/.test(before.roam) && before.sideBelow, before.roam);
  check("…fits a phone (no sideways scroll)", !before.wide);
  const shown = await page.waitForFunction(() => { const i = document.querySelector('section[aria-label="The hunt"] img'); return !!i && i.complete && i.naturalWidth > 0; }, { timeout: 20000 }).then(() => true, () => false);
  check("…its first picture loads on a phone", shown);
  const guide = await page.evaluate(() => [...document.querySelectorAll('section[aria-label="The hunt"] nav[aria-label="How it works"] a')].map((a) => a.getAttribute("href")));
  check("…How to play and Hunt rules links on the hunt's card", guide.join() === "/how-to-play,/rules", guide.join());
  await page.screenshot({ path: `${OUT}/lobby-1-phone.png`, fullPage: true });
  // The guide opens from the lobby and reads on a phone
  await page.click('section[aria-label="The hunt"] a[href="/how-to-play"]');
  await page.waitForFunction(() => location.pathname === "/how-to-play" && document.querySelector("h1")?.textContent === "How to play", { timeout: 30000 }).catch(() => {});
  const howTo = await page.evaluate(() => ({ path: location.pathname, h2: [...document.querySelectorAll("main h2")].map((h) => h.textContent), wide: document.documentElement.scrollWidth > innerWidth + 1 }));
  check("How to play opens from the lobby, with its steps, and fits a phone", howTo.path === "/how-to-play" && howTo.h2.length >= 6 && !howTo.wide, howTo.h2.join(" | "));
  await page.screenshot({ path: `${OUT}/how-to-play-phone.png`, fullPage: true });
  await page.goto("http://localhost:3000/lobby", { waitUntil: "networkidle2", timeout: 120000 });
  await page.setViewport({ width: 1440, height: 900, deviceScaleFactor: 1 });
  await page.goto("http://localhost:3000/lobby", { waitUntil: "networkidle2", timeout: 120000 });
  const desk = await look();
  check("on a desktop: Free roam is a sidebar on the right of the hunt", desk.sideBeside, JSON.stringify(desk.sideBeside));
  await page.screenshot({ path: `${OUT}/lobby-1-desktop.png` });
  await page.setViewport({ width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true });

  // 2. In a live hunt with one key: that hunt first
  const { data: h, error } = await admin.from("hunts").insert({ title: "Lobby test (automated)", prize: "none", winners: 1, starts_at: ago(3600), ends_at: new Date(Date.now() + 86400e3).toISOString(), published: true, all_day: true }).select("id").single();
  if (error) throw error;
  hunt = h.id;
  for (const n of [1, 2, 3]) {
    const { error: e } = await admin.from("hunt_keys").insert({ hunt_id: hunt, n, riddle: "Where?", category: "general", trial_kind: "puzzle", area_lng: spot.lng, area_lat: spot.lat, area_radius_m: 1500, spot_lng: spot.lng, spot_lat: spot.lat, exact_m: 300 });
    if (e) throw e;
  }
  await admin.from("hunt_players").insert({ hunt_id: hunt, user_id: id, keys_held: 1 });
  await page.goto("http://localhost:3000/lobby", { waitUntil: "networkidle2", timeout: 120000 });
  const after = await look();
  check("in a live hunt: the first card is that hunt, with Continue the hunt", after.first === "The hunt" && /Lobby test \(automated\)/.test(after.firstText) && /Continue the hunt/.test(after.firstText) && after.play === `/play?hunt=${hunt}`, `${after.first}: ${after.play}`);
  check("…where you are in it (Key 2 of 3)", /Key 2 of 3/.test(after.firstText), after.firstText.slice(0, 160));
  check("…Free roam in the sidebar", /Play free roam/.test(after.roam), after.roam);
  check("…and your hunt isn't listed again below", !after.hunts.includes("Lobby test (automated)"), after.hunts.join(" | "));
  check("…fits a phone", !after.wide);
  await page.screenshot({ path: `${OUT}/lobby-2-in-hunt.png`, fullPage: true });
  check("no page errors", problems.length === 0, problems.join(" / "));
} catch (e) {
  fails++;
  console.log("ERROR", e);
} finally {
  await browser?.close();
  if (hunt) await admin.from("hunts").delete().eq("id", hunt);
  if (id) await admin.auth.admin.deleteUser(id);
  console.log(`hunt and test player deleted; ${fails ? `${fails} FAILED` : "all passed"}`);
}
