// The broadcast's layout (owner, 22 Dec 2026): "the supply drop hint on the broadcast… covers the notification at the
// bottom left… it can also be a notification and have an icon that shows its countdown… the hunt countdown timer should
// be placed at the top center like the play page… Should [the riddle] be a scrolling marquee at the bottom of the page".
// On the Christmas hunt's broadcast (nothing published or changed), as a temporary owner. The page's own copy of the
// show's state gets a supply drop and a few moments added in the browser (no drop is made: players would see it), and
// the hunt's real riddles are fed to it (the route is empty until the hunt starts):
//   1. the hunt's clock at the top in the middle, clear of the title strip and the leaderboard;
//   2. the riddle as a crawl along the very bottom, the whole width, moving;
//   3. the moments, the controls and the map's credits all above the crawl;
//   4. the supply drop as a notice under the leaderboard, its countdown on a ring, clear of everything else.
// The account is deleted.   SHOTS=<folder> BASE=http://localhost:3001 node scripts/tests/broadcast-layout-browser-test.mjs
import { createRequire } from "node:module";
import puppeteer from "puppeteer-core";
const app = createRequire(new URL("../../package.json", import.meta.url));
const { createClient } = app("@supabase/supabase-js");
const { createServerClient } = app("@supabase/ssr");
process.loadEnvFile(new URL("../../.env.local", import.meta.url));
const OUT = process.env.SHOTS ?? (await import("node:os")).tmpdir();
const BASE = process.env.BASE ?? "http://localhost:3000";
const HUNT = process.env.HUNT ?? "ad70e72d-3dda-4125-b3f6-73f90e3e35e6";
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const admin = createClient(url, process.env.SUPABASE_SECRET_KEY, { auth: { persistSession: false } });
let fails = 0;
const check = (label, ok, extra = "") => { if (!ok) fails++; console.log(`${ok ? "PASS" : "FAIL"}  ${label}${extra ? `  (${extra})` : ""}`); };
const until = async (fn, ms = 30000) => { for (let t = 0; t < ms; t += 500) { const v = await fn(); if (v) return v; await wait(500); } return null; };
const apart = (a, b) => !a || !b || a.right <= b.left || b.right <= a.left || a.bottom <= b.top || b.bottom <= a.top;
let ownerId = null, browser;
try {
  const email = `blayout-${Date.now()}@example.com`, password = `T3st-${Math.random().toString(36).slice(2)}!`;
  const { data } = await admin.auth.admin.createUser({ email, password, email_confirm: true });
  ownerId = data.user.id;
  await admin.from("profiles").update({ is_admin: true, prize_eligible: false }).eq("id", ownerId);
  const jar = new Map();
  const c = createServerClient(url, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY, { cookies: {
    getAll: () => [...jar].map(([n, value]) => ({ name: n, value })),
    setAll: (list) => list.forEach(({ name: n, value }) => (value ? jar.set(n, value) : jar.delete(n))) } });
  await c.auth.signInWithPassword({ email, password });

  // The hunt's real riddles, as the route gives them once it starts
  const { data: h } = await admin.from("hunts").select("story").eq("id", HUNT).single();
  const riddles = {};
  for (const ch of h.story.skeleton.chapters) if (ch.n >= 1) riddles[ch.n] = { title: ch.title, paragraphs: (h.story.chapters?.[ch.n]?.text ?? "").split(/\n\s*\n/).map((p) => p.trim()).filter(Boolean).slice(0, -1) };

  browser = await puppeteer.launch({ executablePath: "C:/Program Files/Google/Chrome/Application/chrome.exe", headless: true, protocolTimeout: 300000, args: ["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"] });
  const show = await (await browser.createBrowserContext()).newPage();
  await show.setViewport({ width: 1920, height: 1080 });
  const problems = [];
  show.on("pageerror", (e) => problems.push(e.message));
  await show.setRequestInterception(true);
  const t0 = Date.now();
  show.on("request", async (r) => {
    if (r.url().includes("/api/broadcast/riddles")) return r.respond({ status: 200, contentType: "application/json", body: JSON.stringify({ riddles }) });
    if (r.url().includes("/rpc/broadcast_state") && r.method() === "POST") {
      try {
        const res = await fetch(r.url(), { method: "POST", headers: r.headers(), body: r.postData() });
        const s = await res.json();
        if (s && s.hunt) {
          s.drop = { id: 990001, wonder: "master_key", lng: 3.3792, lat: 6.5244, place: "Test Road", landsAt: new Date(t0 - 30_000).toISOString(), endsAt: new Date(t0 + 300_000).toISOString(), claimedAt: null, claimedBy: null, racers: [{ name: "Ada", solved: 2 }, { name: "Tunde", solved: 1 }] };
          const at = new Date().toISOString();
          s.events = [
            { at, kind: "test", who: null, whoId: null, text: "Ada opened the chest at Key 1" },
            { at, kind: "test", who: null, whoId: null, text: "Tunde took a bus to Yaba" },
            { at, kind: "test", who: null, whoId: null, text: "A supply drop is falling near Test Road" },
            ...(s.events ?? []),
          ];
        }
        return r.respond({ status: res.status, contentType: "application/json", headers: { "access-control-allow-origin": "*" }, body: JSON.stringify(s) });
      } catch {
        return r.continue();
      }
    }
    r.continue();
  });
  await show.setCookie(...[...jar].map(([n, value]) => ({ name: n, value, domain: "localhost", path: "/" })));
  await show.goto(`${BASE}/broadcast?hunt=${HUNT}`, { waitUntil: "domcontentloaded", timeout: 180000 });

  const rect = (sel) => show.evaluate((q) => { const el = document.querySelector(q); if (!el) return null; const b = el.getBoundingClientRect(); return { left: b.left, right: b.right, top: b.top, bottom: b.bottom, width: b.width, height: b.height }; }, sel);
  await until(() => show.evaluate(() => !!document.querySelector("[data-riddle]") && !!document.querySelector("[data-drop-shown]")), 90000);
  await wait(2500);

  // 1. The clock
  const clock = await rect("[data-broadcast-clock]");
  const timer = await show.evaluate(() => document.querySelector("[data-broadcast-clock] [role=timer]")?.getAttribute("aria-label") ?? null);
  check("1. the hunt's clock at the top in the middle", clock && Math.abs((clock.left + clock.right) / 2 - 960) < 4 && clock.top < 20, clock ? `centre ${Math.round((clock.left + clock.right) / 2)}, top ${Math.round(clock.top)}` : "none");
  check("…counting down (with keys and hunters beside it)", !!timer, timer ?? "");
  const title = await show.evaluate(() => { const el = document.querySelector("h1")?.closest("div.absolute"); if (!el) return null; const b = el.getBoundingClientRect(); return { left: b.left, right: b.right, top: b.top, bottom: b.bottom }; });
  const board = await rect('[aria-label="Leaderboard"]');
  check("…clear of the title strip and the leaderboard", apart(clock, title) && apart(clock, board));

  // 2. The crawl
  const crawl = await rect("[data-riddle]");
  check("2. the riddle along the very bottom, the whole width", crawl && crawl.left === 0 && Math.round(crawl.width) === 1920 && Math.round(crawl.bottom) === 1080, crawl ? `${Math.round(crawl.width)}×${Math.round(crawl.height)} at ${Math.round(crawl.top)}` : "none");
  const x1 = await show.evaluate(() => new DOMMatrix(getComputedStyle(document.querySelector("[data-crawl-secs]")).transform).m41);
  await wait(1500);
  const x2 = await show.evaluate(() => new DOMMatrix(getComputedStyle(document.querySelector("[data-crawl-secs]")).transform).m41);
  check("…moving right to left", x2 < x1 - 40, `${Math.round(x1)} → ${Math.round(x2)} px`);
  const crawlText = await show.evaluate(() => document.querySelector("[data-riddle]").textContent);
  check("…whose riddle, which key, and the line for home", /is solving/.test(crawlText) && /Key \d+ of \d+/.test(crawlText) && /solve it from home/i.test(crawlText));

  // 3. Above it
  const ticker = await rect("[data-ticker]");
  const controls = await rect('[aria-label="Whole field"]');
  const credits = await rect(".maplibregl-ctrl-bottom-right");
  check("3. the moments above the crawl", ticker && ticker.bottom <= crawl.top, ticker ? `ticker bottom ${Math.round(ticker.bottom)}, crawl top ${Math.round(crawl.top)}` : "no moments");
  check("…the controls above it", controls && controls.bottom <= crawl.top);
  const attrib = await rect(".maplibregl-ctrl-attrib");
  const sound = await rect("[data-narrator]");
  check("…the credits icon clear of the buttons", apart(attrib, sound) && apart(attrib, controls), attrib ? `icon ${Math.round(attrib.top)}–${Math.round(attrib.bottom)}, buttons end ${Math.round(sound?.bottom ?? 0)}` : "none");
  check("…the map's credits above it", !credits || credits.height === 0 || credits.bottom <= crawl.top, credits ? `bottom ${Math.round(credits.bottom)}` : "none");

  // 4. The drop
  const drop = await rect("[data-drop-shown]");
  const left = await show.evaluate(() => document.querySelector("[data-drop-left]")?.textContent ?? null);
  const ring = await show.evaluate(() => !!document.querySelector("[data-drop-shown] svg circle[stroke-dasharray]"));
  check("4. the drop as a notice under the leaderboard, on the right", drop && board && drop.top >= board.bottom && drop.right > 1800, drop ? `at ${Math.round(drop.left)},${Math.round(drop.top)} ${Math.round(drop.width)}×${Math.round(drop.height)}` : "none");
  check("…its countdown on a ring round the icon", ring && /^\d+:\d\d$/.test(left ?? ""), left ?? "");
  check("…compact", drop && drop.height <= 80);
  check("…clear of the moments, the crawl and the clock", apart(drop, ticker) && apart(drop, crawl) && apart(drop, clock));
  await show.screenshot({ path: `${OUT}/broadcast-layout-1-field.png` });

  // Following a hunter: the crawl names them
  const name = await show.evaluate(() => { const b = document.querySelector("ol [data-rank] button:not([disabled])"); const n = b?.querySelector(".truncate")?.textContent ?? null; b?.click(); return n; });
  if (name) {
    const ok = await until(() => show.evaluate((n) => document.querySelector("[data-riddle]")?.textContent.includes(`${n} is solving`) || null, name), 30000);
    check("following a hunter: the crawl names them", !!ok, name);
    await wait(2500);
    await show.screenshot({ path: `${OUT}/broadcast-layout-2-follow.png` });
  }
  check("no page errors", problems.length === 0, problems.slice(0, 2).join(" | "));
} catch (e) {
  fails++;
  console.log("ERROR", e?.message ?? e);
} finally {
  await browser?.close();
  if (ownerId) await admin.auth.admin.deleteUser(ownerId);
  console.log(fails ? `${fails} failed` : "all passed");
  process.exit(fails ? 1 : 0);
}
