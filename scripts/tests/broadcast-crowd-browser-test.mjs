// Hunters meeting at one place on the broadcast (owner, 10 Dec 2026: "limit the number of users we can show on the screen
// at once… when they meet at a location", "build the group tag, but we can still show 10 users on the screen without
// issues right?"): 15 hunters within a few metres of a key, 35 more spread over Lagos (a big hunt: those beyond the top 30
// come slim). Following one of the 15: the nearest 10 others are drawn in 3D (their own look, whatever their place) and
// stand apart; the name tags left that would overlap fold into the followed hunter's tag ("+4"). The whole field: the
// crowd at the key is one "👥 … hunters here" tag, not 15 on top of each other. Everything made is deleted.
//   SHOTS=<folder> node scripts/tests/broadcast-crowd-browser-test.mjs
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
const stamp = Date.now() % 1000;
const user = async (tag) => {
  const email = `bcrowd-${tag}-${Date.now()}@example.com`, password = `T3st-${Math.random().toString(36).slice(2)}!`;
  const { data, error } = await admin.auth.admin.createUser({ email, password, email_confirm: true });
  if (!data?.user) throw new Error(`user ${tag}: ${error?.message}`);
  ids.push(data.user.id);
  return { id: data.user.id, email, password };
};

try {
  const owner = await user("owner");
  await admin.from("profiles").update({ is_admin: true }).eq("id", owner.id);
  const all = [];
  for (let i = 0; i < 50; i += 10) all.push(...(await Promise.all(Array.from({ length: 10 }, (_, k) => user(`h${i + k}`)))));
  const key = [3.3792, 6.5244]; // Yaba
  const { data: hunt, error } = await admin.from("hunts").insert({ title: "Crowd test (automated)", prize: "₦1", winners: 1, starts_at: ago(3600), ends_at: new Date(Date.now() + 3600e3).toISOString(), published: true, all_day: true }).select("id").single();
  if (error) throw error;
  huntId = hunt.id;
  await admin.from("hunt_keys").insert({ hunt_id: huntId, n: 1, riddle: "Where?", category: "general", trial_kind: "sentries", area_lng: key[0], area_lat: key[1], area_radius_m: 1500, spot_lng: key[0], spot_lat: key[1], exact_m: 120 });
  // The crowd at the key: 8 leaders (2 keys) and 7 at the bottom of the board (none: slim, unless the server sends them
  // in full for being near the one followed); 35 others spread out with a key each
  const rows = all.map((u, i) => {
    const atKey = i < 8 || i >= 43;
    const a = i * 2.4;
    return { u, i, keys: i < 8 ? 2 : i < 43 ? 1 : 0, lng: atKey ? key[0] + Math.sin(a) * 0.00004 : 3.30 + ((i * 7919) % 1000) / 1000 * 0.2, lat: atKey ? key[1] + Math.cos(a) * 0.00004 : 6.45 + ((i * 104729) % 1000) / 1000 * 0.1 };
  });
  await admin.from("profiles").upsert(rows.map((r) => ({ id: r.u.id, username: `C${stamp}_${r.i}` })));
  await admin.from("player_positions").upsert(rows.map((r) => ({ user_id: r.u.id, lng: r.lng, lat: r.lat, mode: "walk", energy: 80, updated_at: ago(5) })));
  await admin.from("hunt_players").insert(rows.map((r) => ({ hunt_id: huntId, user_id: r.u.id, joined_at: ago(3000 - r.i), keys_held: r.keys, last_key_at: r.keys ? ago(1000 - r.i) : null })));
  const atKey = rows.filter((r) => r.i < 8 || r.i >= 43);
  const star = rows[49]; // the last on the board

  // The server: the ones near the followed hunter come in full
  const oc = createClient(url, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY, { auth: { persistSession: false } });
  await oc.auth.signInWithPassword({ email: owner.email, password: owner.password });
  const { data: st } = await oc.rpc("broadcast_state", { p_hunt: huntId, p_follow: star.u.id });
  const fullAtKey = st.hunters.filter((h) => atKey.some((r) => r.u.id === h.id) && !h.slim && h.id !== star.u.id);
  const fullBottom = fullAtKey.filter((h) => rows.find((r) => r.u.id === h.id).i >= 43).length;
  check("the server: those nearest the followed hunter in full (their look), though far down the board", fullAtKey.length >= 10 && fullBottom >= 2, `${fullAtKey.length} at the key in full, ${fullBottom} of them from the bottom`);

  const jar = new Map();
  const c = createServerClient(url, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY, { cookies: {
    getAll: () => [...jar].map(([n, value]) => ({ name: n, value })),
    setAll: (l) => l.forEach(({ name: n, value }) => (value ? jar.set(n, value) : jar.delete(n))) } });
  await c.auth.signInWithPassword({ email: owner.email, password: owner.password });
  browser = await puppeteer.launch({ executablePath: "C:/Program Files/Google/Chrome/Application/chrome.exe", headless: true, protocolTimeout: 300000,
    args: ["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"] });
  const page = await browser.newPage();
  const problems = [];
  page.on("pageerror", (e) => problems.push(e.message));
  await page.setViewport({ width: 1600, height: 900 });
  await page.setCookie(...[...jar].map(([n, value]) => ({ name: n, value, domain: new URL(BASE).hostname, path: "/" })));
  await page.goto(`${BASE}/broadcast?hunt=${huntId}`, { waitUntil: "domcontentloaded", timeout: 180000 });
  let text = "";
  for (let t = 0; t < 120 && !/Leaderboard/.test(text); t++) { await wait(500); text = await page.evaluate(() => document.body.innerText); }
  await page.evaluate(() => { const b = document.querySelector('button[aria-label^="Auto camera"]'); if (b?.getAttribute("aria-pressed") === "true") b.click(); });

  // Following one of the crowd
  await page.evaluate((id) => window.__broadcastFollow(id), star.u.id);
  let near = [];
  for (let t = 0; t < 40 && near.length < 10; t++) { await wait(500); near = await page.evaluate(() => window.__broadcastShown?.().near ?? []); }
  await wait(4000);
  near = await page.evaluate(() => window.__broadcastShown?.().near ?? []);
  const atKeyIds = new Set(atKey.map((r) => r.u.id));
  check("following one at the key: the 10 others nearest in 3D", near.length === 10 && near.every((id) => atKeyIds.has(id)) && !near.includes(star.u.id), `${near.length} in 3D`);
  const tags = await page.evaluate(() => [...document.querySelectorAll(".loota-hunter-marker")].filter((m) => m.style.display !== "none" && getComputedStyle(m.querySelector(".name")).display !== "none").map((m) => m.querySelector(".name").textContent));
  const starTag = tags.find((x) => x.startsWith(`C${stamp}_${star.i} `)) ?? "";
  // The other 4 (14 at the key less the 10 in 3D): plain dots if slim, else folded into the followed one's tag ("👥 +n")
  const folded = Number(starTag.match(/👥 \+(\d+)$/)?.[1] ?? 0);
  check("…those in 3D have their name plate, not a tag as well; the rest with tags fold into the followed one's", folded <= 4 && !tags.some((x) => atKey.some((r) => r.u.id !== star.u.id && x.startsWith(`C${stamp}_${r.i} `))), `${starTag} | ${tags.length} tags shown`);
  await page.screenshot({ path: `${OUT}/broadcast-crowd-1-follow.png` });

  // The whole field: the crowd at the key in one tag
  await page.evaluate(() => document.querySelector('button[aria-label="Whole field"]')?.click());
  await wait(6000);
  const field = await page.evaluate(() => [...document.querySelectorAll(".loota-hunter-marker")].filter((m) => getComputedStyle(m.querySelector(".name")).display !== "none").map((m) => m.querySelector(".name").textContent));
  const group = field.find((x) => x.startsWith("👥 ")) ?? "";
  const crowdIn = Number(group.match(/👥 (\d+) hunters here/)?.[1] ?? 0);
  check("the whole field: the crowd at the key is one group tag", crowdIn >= 2 && crowdIn <= 15 && /· C\d+_\d+(, C\d+_\d+)?( \+\d+)?$/.test(group), group);
  const loose = field.filter((x) => atKey.some((r) => x.startsWith(`C${stamp}_${r.i} `))).length;
  check("…not 15 tags on top of each other", loose + (group ? 1 : 0) <= 2, `${loose} loose tags at the key`);
  await page.screenshot({ path: `${OUT}/broadcast-crowd-2-field.png` });
  check("no errors on the page", problems.length === 0, problems.slice(0, 3).join(" / "));
} catch (e) {
  fails++;
  console.log("ERROR", e);
} finally {
  await browser?.close();
  if (huntId) {
    await admin.from("hunt_events").delete().eq("hunt_id", huntId);
    await admin.from("hunt_players").delete().eq("hunt_id", huntId);
    await admin.from("hunts").delete().eq("id", huntId);
  }
  await admin.from("player_positions").delete().in("user_id", ids);
  for (const id of ids) await admin.auth.admin.deleteUser(id);
  console.log(`hunt and ${ids.length} test accounts deleted; ${fails ? `${fails} FAILED` : "all passed"}`);
  process.exit(fails ? 1 : 0);
}
