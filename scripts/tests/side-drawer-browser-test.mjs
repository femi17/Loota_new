// The side icons' panels (owner, 21 Dec 2026: "when an icon is clicked, it should open a left slide modal, and if it is
// clicked back it closes, or if another icon is clicked, the first closes and the new opens"). On an Android phone held
// sideways and upright, in a test hunt (admins only): each icon opens its panel as a drawer on the left, alone, clear of
// the icons; the same icon again closes it; another icon swaps it. The hunt and the temporary player (an admin who can't
// win prizes) are deleted.   SHOTS=<folder> node scripts/tests/side-drawer-browser-test.mjs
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
let id = null, huntId = null, browser;
let fails = 0;
const check = (label, ok, extra = "") => { if (!ok) fails++; console.log(`${ok ? "PASS" : "FAIL"}  ${label}${extra ? `  (${extra})` : ""}`); };
async function until(page, fn, ms = 30000, ...args) {
  for (let t = 0; t < ms; t += 300) { if (await page.evaluate(fn, ...args).catch(() => false)) return true; await wait(300); }
  return false;
}
// The icon, and the drawer it opens
const TOOLS = [
  ["Help", "help"],
  ['[data-tool="directions"]', "directions"],
  ['[data-tool="travel"]', "vehicles"],
  ['[data-tool="transit"]', "transit"],
  ['[data-tool="radio"]', "radio"],
  ['[data-tool="leaderboard"]', "leaderboard"],
];
const sel = (s) => (s.startsWith("[") ? s : `button[aria-label="${s}"]`);

try {
  const email = `drawer-${Date.now()}@example.com`, password = `T3st-${Math.random().toString(36).slice(2)}!`;
  const { data } = await admin.auth.admin.createUser({ email, password, email_confirm: true });
  id = data.user.id;
  await admin.from("profiles").update({ home_lng: HOME.lng, home_lat: HOME.lat, home_set_at: new Date().toISOString(), is_admin: true, prize_eligible: false }).eq("id", id);
  await admin.from("player_positions").upsert({ user_id: id, lng: HOME.lng, lat: HOME.lat, mode: "walk", energy: 100, updated_at: ago(30) });
  const { data: hunt, error } = await admin.from("hunts").insert({ title: "🧪 Side drawer test (automated)", prize: "Nothing", winners: 1, starts_at: ago(3600), ends_at: new Date(Date.now() + 3600e3).toISOString(), published: true, test_only: true, all_day: true }).select("id").single();
  if (error) throw error;
  huntId = hunt.id;
  await admin.from("hunt_keys").insert({ hunt_id: huntId, n: 1, riddle: "Where?", category: "general", trial_kind: "puzzle", area_lng: 3.39, area_lat: 6.50, area_radius_m: 1500, spot_lng: 3.39, spot_lat: 6.50, exact_m: 300 });
  await admin.from("hunt_players").insert({ hunt_id: huntId, user_id: id });
  const jar = new Map();
  const c = createServerClient(url, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY, { cookies: {
    getAll: () => [...jar].map(([n, value]) => ({ name: n, value })),
    setAll: (list) => list.forEach(({ name: n, value }) => (value ? jar.set(n, value) : jar.delete(n))) } });
  await c.auth.signInWithPassword({ email, password });
  browser = await puppeteer.launch({ executablePath: "C:/Program Files/Google/Chrome/Application/chrome.exe", headless: true, protocolTimeout: 300000, args: ["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"] });
  const problems = [];

  for (const [how, viewport] of [["sideways", { width: 844, height: 390, isLandscape: true }], ["upright", { width: 390, height: 844 }]]) {
    const page = await (await browser.createBrowserContext()).newPage();
    await page.emulate({ viewport: { deviceScaleFactor: 2, isMobile: true, hasTouch: true, ...viewport }, userAgent: ANDROID });
    page.on("pageerror", (e) => problems.push(`${how}: ${e.message}`));
    await page.setCookie(...[...jar].map(([n, value]) => ({ name: n, value, domain: "localhost", path: "/" })));
    await page.evaluateOnNewDocument((uid) => { try { localStorage.setItem(`loota:welcome:${uid}`, "1"); } catch {} }, id);
    await page.goto(`http://localhost:3000/play?hunt=${huntId}`, { waitUntil: "domcontentloaded", timeout: 120000 });
    await until(page, () => !!document.querySelector('[data-tool="leaderboard"]'), 60000);
    await wait(3000);
    const state = () => page.evaluate(() => {
      const ds = [...document.querySelectorAll("[data-drawer]")];
      const d = ds[0]?.getBoundingClientRect();
      const tools = [...document.querySelectorAll('nav[aria-label="Tools"] button')].map((b) => b.getBoundingClientRect());
      return { open: ds.map((x) => x.getAttribute("data-drawer")), left: d?.left ?? null, right: d?.right ?? null, top: d?.top ?? null, bottom: d?.bottom ?? null, toolsLeft: Math.min(...tools.map((r) => r.left)), h: innerHeight };
    });
    const tap = async (s) => { await page.evaluate((q) => document.querySelector(q)?.click(), sel(s)); await wait(700); };

    // Each icon: its drawer alone, on the left, full height, clear of the icons
    for (const [icon, drawer] of TOOLS) {
      await tap(icon);
      await until(page, (d) => !!document.querySelector(`[data-drawer="${d}"]`), 8000, drawer);
      const s = await state();
      check(`${how}: ${drawer} opens as the only drawer, on the left, clear of the icons`,
        s.open.length === 1 && s.open[0] === drawer && Math.abs(s.left) < 1 && s.top <= 1 && s.bottom >= s.h - 1 && s.right <= s.toolsLeft,
        JSON.stringify(s));
      if (how === "sideways") await page.screenshot({ path: `${OUT}/drawer-${how}-${drawer}.png` });
    }
    // The open one's icon again closes it
    await tap('[data-tool="leaderboard"]');
    check(`${how}: the leaderboard's icon again closes it`, (await state()).open.length === 0);
    // Another icon swaps
    await tap('[data-tool="radio"]');
    await tap('[data-tool="directions"]');
    const swapped = await state();
    check(`${how}: radio open, then directions tapped: only directions`, swapped.open.length === 1 && swapped.open[0] === "directions", swapped.open.join(", "));
    // Its own ✕ closes it
    await page.evaluate(() => document.querySelector('[data-drawer] button[aria-label="Close"]')?.click());
    await wait(500);
    check(`${how}: its ✕ closes it`, (await state()).open.length === 0);
    await page.close();
  }
  check("no page errors", problems.length === 0, problems.join(" / "));
} catch (e) {
  fails++;
  console.log("ERROR", e);
} finally {
  await browser?.close();
  if (huntId) {
    await admin.from("hunts").update({ published: false }).eq("id", huntId);
    await admin.from("hunt_players").delete().eq("hunt_id", huntId);
    await admin.from("hunt_keys").delete().eq("hunt_id", huntId);
    await admin.from("hunts").delete().eq("id", huntId);
  }
  if (id) await admin.auth.admin.deleteUser(id);
  console.log(`hunt and test player deleted; ${fails ? `${fails} FAILED` : "all passed"}`);
  process.exit(fails ? 1 : 0);
}
