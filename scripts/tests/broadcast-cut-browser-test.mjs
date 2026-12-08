// The cut to another hunter on the broadcast (owner, 8 Dec 2026: "when we switch between users, the maps takes a while
// to load making it to look like it is broken, and it begins to clear one after the other"): two hunters 12 km apart;
// clicking each name puts up the "Now following" card over the map at once, with their name, and it goes again once the
// map round them is drawn (and never stays more than 6 s). Screenshots: the card, and the map after it.
// The hunt, the hunters and the owner account are deleted.
//   SHOTS=<folder> node scripts/tests/broadcast-cut-browser-test.mjs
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
const ago = (s) => new Date(Date.now() - s * 1000).toISOString();
const ids = [];
let huntId = null, browser;
let fails = 0;
const check = (label, ok, extra = "") => { if (!ok) fails++; console.log(`${ok ? "PASS" : "FAIL"}  ${label}${extra ? `  (${extra})` : ""}`); };
const user = async (tag) => {
  const email = `bcut-${tag}-${Date.now()}@example.com`, password = `T3st-${Math.random().toString(36).slice(2)}!`;
  const { data } = await admin.auth.admin.createUser({ email, password, email_confirm: true });
  ids.push(data.user.id);
  return { id: data.user.id, email, password };
};

try {
  const owner = await user("owner");
  await admin.from("profiles").update({ is_admin: true }).eq("id", owner.id);
  const a = await user("ada"), b = await user("bayo");
  const names = { [a.id]: `Ada${Date.now() % 1000}`, [b.id]: `Bayo${Date.now() % 1000}` };
  for (const [id, name] of Object.entries(names)) await admin.from("profiles").update({ username: name }).eq("id", id);
  await admin.from("player_positions").upsert([
    { user_id: a.id, lng: 3.3787, lat: 6.5186, mode: "walk", energy: 80, updated_at: ago(5) }, // Yaba
    { user_id: b.id, lng: 3.4690, lat: 6.4400, mode: "motorbike", energy: 80, updated_at: ago(5) }, // Lekki, 12 km away
  ]);
  const { data: hunt, error } = await admin.from("hunts").insert({ title: "Broadcast cut test (automated)", prize: "₦1", winners: 1, starts_at: ago(3600), ends_at: new Date(Date.now() + 3600e3).toISOString(), published: true, all_day: true }).select("id").single();
  if (error) throw error;
  huntId = hunt.id;
  await admin.from("hunt_keys").insert({ hunt_id: huntId, n: 1, riddle: "Where?", category: "general", trial_kind: "sentries", area_lng: 3.38, area_lat: 6.52, area_radius_m: 1500, spot_lng: 3.38, spot_lat: 6.52, exact_m: 120 });
  await admin.from("hunt_players").insert([{ hunt_id: huntId, user_id: a.id, joined_at: ago(600) }, { hunt_id: huntId, user_id: b.id, joined_at: ago(500) }]);

  const jar = new Map();
  const c = createServerClient(url, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY, { cookies: {
    getAll: () => [...jar].map(([n, value]) => ({ name: n, value })),
    setAll: (list) => list.forEach(({ name: n, value }) => (value ? jar.set(n, value) : jar.delete(n))) } });
  await c.auth.signInWithPassword({ email: owner.email, password: owner.password });
  browser = await puppeteer.launch({ executablePath: "C:/Program Files/Google/Chrome/Application/chrome.exe", headless: true, protocolTimeout: 300000,
    args: ["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"] });
  const page = await browser.newPage();
  const problems = [];
  page.on("pageerror", (e) => problems.push(e.message));
  await page.setViewport({ width: 1600, height: 900 });
  const host = new URL(BASE).hostname;
  await page.setCookie(...[...jar].map(([n, value]) => ({ name: n, value, domain: host, path: "/" })));
  await page.goto(`${BASE}/broadcast?hunt=${huntId}`, { waitUntil: "domcontentloaded", timeout: 180000 });
  let text = "";
  for (let t = 0; t < 120 && !/Leaderboard/.test(text); t++) { await wait(500); text = await page.evaluate(() => document.body.innerText); }
  // The auto camera off, so only our clicks cut
  await page.evaluate(() => { const btn = document.querySelector('button[aria-label^="Auto camera"]'); if (btn?.getAttribute("aria-pressed") === "true") btn.click(); });
  await wait(6000);

  for (const [i, who] of [a, b, a].entries()) {
    const name = names[who.id];
    const t0 = Date.now();
    await page.evaluate((n) => [...document.querySelectorAll("button")].find((x) => x.textContent?.includes(n))?.click(), name);
    let up = null, shot = false, gone = null;
    for (let k = 0; k < 160; k++) {
      const s = await page.evaluate(() => {
        const el = document.querySelector("[data-cover]");
        return el ? { state: el.getAttribute("data-cover"), text: el.textContent ?? "", opacity: getComputedStyle(el).opacity } : null;
      });
      if (s && up === null) up = { ms: Date.now() - t0, ...s };
      if (s?.state === "up" && !shot && Date.now() - t0 > 300) {
        await page.screenshot({ path: `${OUT}/broadcast-cut-${i + 1}-card.png` });
        shot = true;
      }
      if (up && !s) { gone = Date.now() - t0; break; }
      await wait(50);
    }
    check(`cut ${i + 1} to ${name}: the card comes up at once`, !!up && up.ms < 600, up ? `${up.ms} ms` : "never");
    check(`…with their name, keys and how they travel`, !!up && up.text.includes(name) && /Now following/i.test(up.text) && /0 of 1 key/.test(up.text) && /(on foot|motorbike)/.test(up.text), up?.text);
    check(`…and goes once the map is drawn (within 6½ s)`, gone !== null && gone > 1000 && gone < 6900, gone ? `${gone} ms` : "still up");
    const drawn = await page.evaluate(() => window.__broadcastShown?.().zoom ?? null);
    check(`…the camera there, at the follow zoom`, drawn !== null && drawn > 16, `zoom ${drawn?.toFixed(1)}`);
    await page.screenshot({ path: `${OUT}/broadcast-cut-${i + 1}-after.png` });
    await wait(1500);
  }
  check("no errors on the page", problems.length === 0, problems.slice(0, 3).join(" / "));
} catch (e) {
  fails++;
  console.log("FAIL ", e.message);
} finally {
  await browser?.close();
  if (huntId) {
    await admin.from("hunt_events").delete().eq("hunt_id", huntId);
    await admin.from("hunts").delete().eq("id", huntId);
  }
  for (const id of ids) {
    await admin.from("player_positions").delete().eq("user_id", id);
    await admin.auth.admin.deleteUser(id);
  }
  console.log(fails ? `${fails} failed` : "all passed");
  process.exitCode = fails ? 1 : 0;
}
