// "Watch live" (owner, 4 Dec 2026: "how do we promote the live streaming on Youtube, so even if people are not playing
// they can watch live"), on the game at localhost:3000 and the live database. A throwaway hunt (published, starting
// first so the home page shows it):
//  - Owner tools: a link that isn't a stream is refused; a YouTube link is saved;
//  - the database refuses a link elsewhere even when written directly;
//  - lobby (a player): the hunt card has "Watch live on YouTube", opening the link in a new tab;
//  - home page (signed out): the "Watch live" button under the hunt strip;
//  - clearing the link in Owner tools removes the button.
// Everything is deleted.   SHOTS=<folder> node scripts/tests/watch-live-test.mjs
import { createRequire } from "node:module";
import puppeteer from "puppeteer-core";
const app = createRequire(new URL("../../package.json", import.meta.url));
const { createClient } = app("@supabase/supabase-js");
const { createServerClient } = app("@supabase/ssr");
process.loadEnvFile(new URL("../../.env.local", import.meta.url));
const OUT = process.env.SHOTS ?? (await import("node:os")).tmpdir();
const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const admin = createClient(url, process.env.SUPABASE_SECRET_KEY, { auth: { persistSession: false } });
const GAME = "http://localhost:3000";
const STREAM = "https://www.youtube.com/live/abcDEF12345";
const ago = (s) => new Date(Date.now() - s * 1000).toISOString();
const soon = (s) => new Date(Date.now() + s * 1000).toISOString();
const users = [];
let huntId = null, browser;
let fails = 0;
const check = (label, ok, extra = "") => {
  if (!ok) fails++;
  console.log(`${ok ? "PASS" : "FAIL"}  ${label}${extra ? `  (${extra})` : ""}`);
};
async function hunter(tag, isAdmin = false) {
  const name = `${tag}${Date.now().toString().slice(-7)}`;
  const email = `watch-${name}@example.com`, password = `T3st-${Math.random().toString(36).slice(2)}!`;
  const { data, error } = await admin.auth.admin.createUser({ email, password, email_confirm: true, user_metadata: { username: name } });
  if (error) throw error;
  users.push(data.user.id);
  await admin.from("profiles").update({ is_admin: isAdmin, home_lng: 3.38, home_lat: 6.52, home_set_at: new Date().toISOString() }).eq("id", data.user.id);
  const jar = new Map();
  const c = createServerClient(url, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY, { cookies: {
    getAll: () => [...jar].map(([n, value]) => ({ name: n, value })),
    setAll: (list) => list.forEach(({ name: n, value }) => (value ? jar.set(n, value) : jar.delete(n))) } });
  await c.auth.signInWithPassword({ email, password });
  return { id: data.user.id, name, jar };
}
const cookies = (u) => [...u.jar].map(([n, value]) => ({ name: n, value, domain: "localhost", path: "/" }));

try {
  const owner = await hunter("WOwner", true);
  const player = await hunter("WPlayer");
  const { data: h, error } = await admin.from("hunts")
    .insert({ title: "Watch live test (automated)", prize: "₦20,000 each to 5 winners", winners: 5, starts_at: "2020-01-01T00:00:00Z", ends_at: soon(3600), published: true, all_day: true, questions_per_trial: 2, seconds_per_question: 12, created_by: owner.id })
    .select("id").single();
  if (error) throw error;
  huntId = h.id;
  await admin.from("hunt_keys").insert({ hunt_id: huntId, n: 1, riddle: "Test riddle.", category: "maths", area_lng: 3.5, area_lat: 6.6, area_radius_m: 800, spot_lng: 3.5, spot_lat: 6.6 });

  const direct = await admin.from("hunts").update({ stream_url: "https://evil.example.com/live" }).eq("id", huntId);
  check("the database refuses a link that isn't YouTube, Facebook or TikTok", direct.error?.code === "23514", direct.error?.code);
  const ok = await admin.from("hunts").update({ stream_url: STREAM }).eq("id", huntId);
  check("…and takes a YouTube link", !ok.error, ok.error?.message);
  await admin.from("hunts").update({ stream_url: null }).eq("id", huntId);

  browser = await puppeteer.launch({ executablePath: "C:/Program Files/Google/Chrome/Application/chrome.exe", headless: true, protocolTimeout: 300000 });
  const problems = [];
  const o = await browser.newPage();
  o.on("pageerror", (e) => problems.push(e.message));
  await o.setViewport({ width: 1280, height: 900 });
  await o.setCookie(...cookies(owner));
  const save = async (value) => {
    await o.goto(`${GAME}/admin`, { waitUntil: "networkidle2", timeout: 120000 });
    const field = `#stream-${huntId}`;
    await o.waitForSelector(field, { timeout: 30000 });
    await o.$eval(field, (el) => { el.type = "text"; el.value = ""; });
    if (value) await o.type(field, value);
    await Promise.all([o.waitForNavigation({ waitUntil: "networkidle2", timeout: 60000 }), o.$eval(field, (el) => el.form.requestSubmit())]);
    return decodeURIComponent(new URL(o.url()).search);
  };
  const bad = await save("https://example.com/not-a-stream");
  const { data: r1 } = await admin.from("hunts").select("stream_url").eq("id", huntId).single();
  check("Owner tools: a link that isn't a stream is refused", /Paste the full link/.test(bad) && r1.stream_url === null, bad);
  const good = await save(STREAM);
  const { data: r2 } = await admin.from("hunts").select("stream_url").eq("id", huntId).single();
  check("Owner tools: a YouTube link is saved", /Live stream link saved/.test(good) && r2.stream_url === STREAM, good);
  await o.screenshot({ path: `${OUT}/watch-admin.png` });
  await o.close();

  // The lobby
  const p = await browser.newPage();
  p.on("pageerror", (e) => problems.push(e.message));
  await p.setViewport({ width: 390, height: 844, isMobile: true, hasTouch: true });
  await p.setCookie(...cookies(player));
  await p.goto(`${GAME}/lobby`, { waitUntil: "networkidle2", timeout: 120000 });
  const links = await p.$$eval("[data-watch-live]", (as) => as.map((a) => ({ href: a.href, target: a.target, text: a.textContent })));
  const mine = links.find((l) => l.href === STREAM);
  check("lobby: the hunt card has \"Watch live on YouTube\", opening in a new tab", !!mine && mine.target === "_blank" && /Watch live on YouTube/.test(mine.text), JSON.stringify(links));
  await p.evaluate(() => document.querySelector("[data-watch-live]")?.scrollIntoView({ block: "center" }));
  await p.screenshot({ path: `${OUT}/watch-lobby.png` });
  await p.close();

  // The home page, signed out
  const g = await (await browser.createBrowserContext()).newPage();
  g.on("pageerror", (e) => problems.push(e.message));
  await g.setViewport({ width: 390, height: 844, isMobile: true, hasTouch: true });
  await g.goto(`${GAME}/`, { waitUntil: "networkidle2", timeout: 120000 });
  const home = await g.$eval("[data-watch-live]", (a) => ({ href: a.href, text: a.textContent })).catch(() => null);
  check("home page (signed out): a Watch live button under the hunt", new URL(g.url()).pathname === "/" && home?.href === STREAM && /Watch (it )?live on YouTube/.test(home.text), JSON.stringify(home));
  await g.evaluate(() => document.querySelector("[data-watch-live]")?.scrollIntoView({ block: "center" }));
  await g.screenshot({ path: `${OUT}/watch-home.png` });

  // Clearing it
  const o2 = await browser.newPage();
  await o2.setViewport({ width: 1280, height: 900 });
  await o2.setCookie(...cookies(owner));
  await o2.goto(`${GAME}/admin`, { waitUntil: "networkidle2", timeout: 120000 });
  await o2.$eval(`#stream-${huntId}`, (el) => { el.value = ""; });
  await Promise.all([o2.waitForNavigation({ waitUntil: "networkidle2", timeout: 60000 }), o2.$eval(`#stream-${huntId}`, (el) => el.form.requestSubmit())]);
  await o2.close();
  await g.goto(`${GAME}/`, { waitUntil: "networkidle2", timeout: 120000 });
  check("cleared in Owner tools: the button goes", (await g.$("[data-watch-live]")) === null);
  check("no page errors", problems.length === 0, problems.join(" | "));
} catch (e) {
  fails++;
  console.log("FAIL  ", e);
} finally {
  await browser?.close();
  if (huntId) {
    await admin.from("hunt_players").delete().eq("hunt_id", huntId);
    await admin.from("hunt_keys").delete().eq("hunt_id", huntId);
    await admin.from("hunts").delete().eq("id", huntId);
  }
  for (const id of users) await admin.auth.admin.deleteUser(id);
  console.log(`test hunt and players deleted; ${fails ? `${fails} FAILED` : "all passed"}`);
  process.exit(fails ? 1 : 0);
}
