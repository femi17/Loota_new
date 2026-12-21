// The hunt's numbers in the header (owner, 21 Dec 2026: "the key that shows, the riddle summary the players count is
// not necessary … show the key count … in the header, also, the number of players in the hunt … on both sides of the
// countdown timer"; "a badge of the position on the leaderboard icon"; "for iphone, can it make a ding sound").
// A hunter in a test hunt (admins only), sideways and upright: keys left of the clock, hunters right of it, their place
// on the 🏆 icon, none of it overlapping; in a story hunt the hunt card is off the map until it has something to do; in
// a riddle hunt the card keeps the riddle but not the keys, 👥, 🏆 or ✕; on an iPhone (no vibration) a supply drop
// dings, then the siren. The hunt and the temporary players (admins who can't win prizes) are deleted.
//   SHOTS=<folder> node scripts/tests/hunt-header-browser-test.mjs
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
const ahead = (s) => new Date(Date.now() + s * 1000).toISOString();
const HOME = { lng: 3.3787, lat: 6.5186 };
const ANDROID = "Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130 Mobile Safari/537.36";
const IPHONE = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1";
const STORY = { title: "Test story", logline: "A test.", opensAt: ago(3600), pictures: [],
  chapters: [{ n: 0, title: "The frame", setting: "Lagos", withKey: null, paragraphs: ["Someone has a copy. Be quick."] }, { n: 1, title: "Envelope one", setting: "Lagos", withKey: 0, paragraphs: ["Where the water meets the road."] }] };
const ids = [];
let huntId = null, browser;
let fails = 0;
const check = (label, ok, extra = "") => { if (!ok) fails++; console.log(`${ok ? "PASS" : "FAIL"}  ${label}${extra ? `  (${extra})` : ""}`); };
async function until(page, fn, ms = 30000, ...args) {
  for (let t = 0; t < ms; t += 300) { if (await page.evaluate(fn, ...args).catch(() => false)) return true; await wait(300); }
  return false;
}
async function player(tag, at = HOME) {
  const email = `${tag}-${Date.now()}@example.com`, password = `T3st-${Math.random().toString(36).slice(2)}!`;
  const { data } = await admin.auth.admin.createUser({ email, password, email_confirm: true });
  const id = data.user.id;
  ids.push(id);
  await admin.from("profiles").update({ home_lng: HOME.lng, home_lat: HOME.lat, home_set_at: new Date().toISOString(), is_admin: true, prize_eligible: false }).eq("id", id);
  await admin.from("player_positions").upsert({ user_id: id, lng: at.lng, lat: at.lat, mode: "walk", energy: 100, updated_at: ago(30) });
  return { id, email, password };
}

try {
  const me = await player("header");
  const other = await player("header2", { lng: HOME.lng + 0.1, lat: HOME.lat }); // over 2 km away: not a rival on the card
  const { data: hunt, error } = await admin.from("hunts").insert({ title: "🧪 Hunt header test (automated)", prize: "Nothing", winners: 1, starts_at: ago(3600), ends_at: ahead(3 * 3600), published: true, test_only: true, all_day: true, story: { skeleton: { title: "Test story", chapters: [] } } }).select("id").single(); // a story hunt (the scroll itself is answered below)
  if (error) throw error;
  huntId = hunt.id;
  for (const n of [1, 2, 3]) await admin.from("hunt_keys").insert({ hunt_id: huntId, n, riddle: "Where the yellow buses wait?", category: "general", trial_kind: "puzzle", area_lng: 3.30 + n * 0.02, area_lat: 6.45, area_radius_m: 1500, spot_lng: 3.30 + n * 0.02, spot_lat: 6.45, exact_m: 300 });
  await admin.from("hunt_players").insert([{ hunt_id: huntId, user_id: me.id }, { hunt_id: huntId, user_id: other.id }]);
  const jar = new Map();
  const c = createServerClient(url, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY, { cookies: {
    getAll: () => [...jar].map(([n, value]) => ({ name: n, value })),
    setAll: (list) => list.forEach(({ name: n, value }) => (value ? jar.set(n, value) : jar.delete(n))) } });
  await c.auth.signInWithPassword({ email: me.email, password: me.password });
  browser = await puppeteer.launch({ executablePath: "C:/Program Files/Google/Chrome/Application/chrome.exe", headless: true, protocolTimeout: 300000, args: ["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"] });
  const problems = [];

  async function open({ how, viewport, story, ua = ANDROID, noBuzz = false }) {
    const page = await (await browser.createBrowserContext()).newPage();
    await page.emulate({ viewport: { deviceScaleFactor: 2, isMobile: true, hasTouch: true, ...viewport }, userAgent: ua });
    page.on("pageerror", (e) => problems.push(`${how}: ${e.message}`));
    await page.setRequestInterception(true);
    page.on("request", (r) => {
      if (r.url().includes("/api/hunt/story")) return void r.respond(story ? { status: 200, contentType: "application/json", body: JSON.stringify(STORY) } : { status: 404, body: "" });
      void r.continue();
    });
    await page.setCookie(...[...jar].map(([n, value]) => ({ name: n, value, domain: "localhost", path: "/" })));
    await page.evaluateOnNewDocument((uid, h, nb) => {
      try {
        localStorage.setItem(`loota:welcome:${uid}`, "1");
        localStorage.setItem(`loota:story:${h}:start`, "1");
      } catch {}
      if (nb) Object.defineProperty(Navigator.prototype, "vibrate", { configurable: true, value: undefined });
    }, me.id, huntId, noBuzz);
    await page.goto(`http://localhost:3000/play?hunt=${huntId}`, { waitUntil: "domcontentloaded", timeout: 120000 });
    await until(page, () => !!document.querySelector('[data-tool="leaderboard"]'), 60000);
    await until(page, () => !!document.querySelector("[data-hud-hunters]") && !!document.querySelector("[data-rank]"), 30000);
    await wait(1500);
    return page;
  }
  const look = (page) => page.evaluate(() => {
    const box = (el) => { const r = el?.getBoundingClientRect(); return r ? { l: r.left, r: r.right, t: r.top, b: r.bottom } : null; };
    const card = document.querySelector('section[aria-label="Hunt"]');
    const header = [...document.querySelectorAll('[data-hud-keys], [role="timer"], [data-hud-hunters]')].map(box);
    const coins = box([...document.querySelectorAll("button")].find((b) => /coins/.test(b.getAttribute("aria-label") ?? "")));
    const energy = box(document.querySelector('[aria-label^="Energy"]'));
    const strip = document.querySelector("[data-hud-strip]");
    const narrow = innerWidth < 560;
    return {
      keys: document.querySelector("[data-hud-keys]")?.getAttribute("data-hud-keys") ?? null,
      hunters: document.querySelector("[data-hud-hunters]")?.getAttribute("data-hud-hunters") ?? null,
      rank: document.querySelector("[data-rank]")?.textContent?.trim() ?? null,
      order: narrow ? !!strip && strip.offsetParent !== null && /0\/3/.test(strip.textContent) && /2/.test(strip.textContent) : header.length === 3 && header[0].r <= header[1].l && header[1].r <= header[2].l,
      clear: narrow ? !!strip && (!coins || box(strip).t >= coins.b - 2) && header[0].r - header[0].l === 0 : header.every((b) => b && b.l >= 0 && b.r <= innerWidth && (!coins || b.r <= coins.l) && (!energy || b.l >= energy.r)),
      card: !!card && card.offsetParent !== null,
      cardText: card && card.offsetParent !== null ? card.innerText.replace(/\n+/g, " | ") : "",
      cardBoard: !!card?.querySelector('button[aria-label="Leaderboard"]'),
      cardHide: !!card?.querySelector('button[aria-label^="Hide the hunt"]'),
      cardHunters: !!card?.querySelector("[data-hunters]"),
    };
  });

  // A story hunt, sideways and upright
  for (const [how, viewport] of [["sideways", { width: 844, height: 390, isLandscape: true }], ["upright", { width: 390, height: 844 }]]) {
    const page = await open({ how: `story ${how}`, viewport, story: true });
    const s = await look(page);
    check(`story hunt, ${how}: keys 0/3 left of the clock, 2 hunters right of it`, s.keys === "0/3" && s.hunters === "2" && s.order, JSON.stringify(s));
    check(`story hunt, ${how}: the header's numbers fit between the energy and the coins`, s.clear);
    check(`story hunt, ${how}: your place on the 🏆 icon`, /^\d+(st|nd|rd|th)$/.test(s.rank ?? ""), s.rank ?? "none");
    check(`story hunt, ${how}: no hunt card on the map (nothing to do yet)`, !s.card, s.cardText);
    await page.screenshot({ path: `${OUT}/header-story-${how}.png` });
    await page.close();
  }

  // A riddle hunt (no story): the card keeps the riddle, without the keys, 👥, 🏆 or ✕
  await admin.from("hunts").update({ story: null }).eq("id", huntId);
  {
    const page = await open({ how: "riddle", viewport: { width: 844, height: 390, isLandscape: true }, story: false });
    const s = await look(page);
    check("riddle hunt: the card shows the riddle", s.card && /yellow buses wait/.test(s.cardText), s.cardText);
    check("riddle hunt: no keys line, 👥, 🏆 or ✕ on the card", !/Key \d of/.test(s.cardText) && !s.cardBoard && !s.cardHide && !s.cardHunters, s.cardText);
    check("riddle hunt: the header has the numbers", s.keys === "0/3" && s.hunters === "2");
    await page.screenshot({ path: `${OUT}/header-riddle.png` });
    // A key taken: the header says 1/3
    await admin.from("hunt_players").update({ keys_held: 1 }).eq("hunt_id", huntId).eq("user_id", me.id);
    await page.reload({ waitUntil: "domcontentloaded" });
    const one = await until(page, () => document.querySelector("[data-hud-keys]")?.getAttribute("data-hud-keys") === "1/3", 45000);
    check("a key held: the header says 1/3", one);
    await admin.from("hunt_players").update({ keys_held: 0 }).eq("hunt_id", huntId).eq("user_id", me.id);
    await page.close();
  }

  // An iPhone: a supply drop dings, then the siren
  {
    const page = await open({ how: "iphone", viewport: { width: 844, height: 390, isLandscape: true }, story: true, ua: IPHONE, noBuzz: true });
    await page.evaluate(() => { window.__lootaCues = []; });
    await admin.from("hunt_drops").insert({ hunt_id: huntId, wonder: "master_key", kinds: ["algebra", "vowels", "countries"], lng: HOME.lng + 0.01, lat: HOME.lat, place_name: "Test Road", announced_at: ago(5), lands_at: ahead(100), ends_at: ahead(700), made_by: "admin" });
    await until(page, () => (window.__lootaCues ?? []).includes("ding"), 60000);
    await wait(1800);
    const cues = await page.evaluate(() => (window.__lootaCues ?? []).filter((c) => c === "ding" || c === "siren"));
    check("iPhone: a supply drop dings, then the siren", cues.join(",") === "ding,siren", cues.join(","));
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
    await admin.from("hunt_drops").delete().eq("hunt_id", huntId);
    await admin.from("hunt_players").delete().eq("hunt_id", huntId);
    await admin.from("hunt_keys").delete().eq("hunt_id", huntId);
    await admin.from("hunts").delete().eq("id", huntId);
  }
  for (const id of ids) await admin.auth.admin.deleteUser(id);
  console.log(`hunt and test players deleted; ${fails ? `${fails} FAILED` : "all passed"}`);
  process.exit(fails ? 1 : 0);
}
