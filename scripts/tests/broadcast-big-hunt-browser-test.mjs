// The broadcast in a big hunt (owner, 9 Dec 2026: "If we have 1000 users, do we display all the list on the leaderboard
// on the broadcast page?", "Yes, do that"): N hunters (1,000 unless N= says) spread over Lagos.
//   - broadcast_state: everyone (the board's count), everything only for the top 30 and the one followed; how long it
//     takes and how big it is, against everything for everyone (the one-argument call no longer does that: timed as
//     the top 30's share × N for comparison, printed only);
//   - broadcast_motion: only the top 30 and the one followed;
//   - the page: name tags only for the top 30, the rest one layer of plain dots; the board the top 5 and "+ … more";
//     following someone far down (as the auto camera's spotlight does): their full look comes, their row on the board
//     with their place.
// The hunt, its players and every test account are deleted.
//   SHOTS=<folder> N=1000 node scripts/tests/broadcast-big-hunt-browser-test.mjs
import { createRequire } from "node:module";
import puppeteer from "puppeteer-core";
const app = createRequire(new URL("../../package.json", import.meta.url));
const { createClient } = app("@supabase/supabase-js");
const { createServerClient } = app("@supabase/ssr");
process.loadEnvFile(new URL("../../.env.local", import.meta.url));
const OUT = process.env.SHOTS ?? (await import("node:os")).tmpdir();
const BASE = process.env.BASE ?? "http://localhost:3000";
const N = Number(process.env.N ?? 1000);
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const admin = createClient(url, process.env.SUPABASE_SECRET_KEY, { auth: { persistSession: false } });
const ago = (s) => new Date(Date.now() - s * 1000).toISOString();
const ids = [];
let huntId = null, browser;
let fails = 0;
const check = (label, ok, extra = "") => { if (!ok) fails++; console.log(`${ok ? "PASS" : "FAIL"}  ${label}${extra ? `  (${extra})` : ""}`); };
const stamp = Date.now();
const user = async (tag) => {
  const email = `bbig-${tag}-${stamp}@example.com`, password = `T3st-${Math.random().toString(36).slice(2)}!`;
  for (let tries = 0; ; tries++) {
    const { data, error } = await admin.auth.admin.createUser({ email, password, email_confirm: true });
    if (data?.user) {
      ids.push(data.user.id);
      return { id: data.user.id, email, password };
    }
    if (tries > 4) throw new Error(`user ${tag}: ${error?.message}`);
    await wait(500 * (tries + 1));
  }
};

try {
  const owner = await user("owner");
  await admin.from("profiles").update({ is_admin: true }).eq("id", owner.id);
  console.log(`making ${N} hunters…`);
  const hunters = [];
  for (let i = 0; i < N; i += 20) hunters.push(...(await Promise.all(Array.from({ length: Math.min(20, N - i) }, (_, k) => user(`h${i + k}`)))));
  const { data: hunt, error } = await admin.from("hunts").insert({ title: "Big hunt test (automated)", prize: "₦1", winners: 1, starts_at: ago(3600), ends_at: new Date(Date.now() + 3600e3).toISOString(), published: true, all_day: true }).select("id").single();
  if (error) throw error;
  huntId = hunt.id;
  for (let n = 1; n <= 5; n++) await admin.from("hunt_keys").insert({ hunt_id: huntId, n, riddle: "Where?", category: "general", trial_kind: "sentries", area_lng: 3.38, area_lat: 6.52, area_radius_m: 1500, spot_lng: 3.38, spot_lat: 6.52, exact_m: 120 });
  // Spread over Lagos; the first few hold the most keys (leaders first: h0 top)
  const rows = hunters.map((h, i) => ({ h, i, keys: i < 5 ? 4 - Math.floor(i / 2) : i < 40 ? 1 : 0, lng: 3.28 + ((i * 7919) % 1000) / 1000 * 0.3, lat: 6.43 + ((i * 104729) % 1000) / 1000 * 0.17 }));
  for (let i = 0; i < rows.length; i += 200) {
    const part = rows.slice(i, i + 200);
    await admin.from("profiles").upsert(part.map((r) => ({ id: r.h.id, username: `Big${stamp % 1000}_${r.i}` })));
    await admin.from("player_positions").upsert(part.map((r) => ({ user_id: r.h.id, lng: r.lng, lat: r.lat, mode: "walk", energy: 80, updated_at: ago(5) })));
    await admin.from("hunt_players").insert(part.map((r) => ({ hunt_id: huntId, user_id: r.h.id, joined_at: ago(3000 - r.i), keys_held: r.keys, last_key_at: r.keys ? ago(1000 - r.i) : null })));
  }
  const far = rows[Math.floor(N * 0.6)]; // someone far down the board

  // ---- The server
  const oc = createClient(url, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY, { auth: { persistSession: false } });
  await oc.auth.signInWithPassword({ email: owner.email, password: owner.password });
  const timed = async (fn, args) => {
    let best = Infinity, data = null;
    for (let k = 0; k < 3; k++) {
      const t0 = Date.now();
      const res = await oc.rpc(fn, args);
      if (res.error) throw new Error(`${fn}: ${res.error.message}`);
      best = Math.min(best, Date.now() - t0);
      data = res.data;
    }
    return { ms: best, data, kb: JSON.stringify(data).length / 1024 };
  };
  const st = await timed("broadcast_state", { p_hunt: huntId, p_follow: null });
  const list = st.data.hunters;
  const full = list.filter((h) => !h.slim);
  check(`broadcast_state: all ${N} hunters, leaders first`, list.length === N && list[0].id === rows[0].h.id, `${list.length}`);
  check("…everything for the top 30 only, who and where for the rest", full.length === Math.min(30, N) && list.slice(30).every((h) => h.slim && h.lng != null && !("look" in h)), `${full.length} in full`);
  check(`…quick and small enough every 4 s (${N} hunters)`, st.ms < 1500 && st.kb < 400, `${st.ms} ms round trip, ${st.kb.toFixed(0)} KB`);
  const fs = await timed("broadcast_state", { p_hunt: huntId, p_follow: far.h.id });
  const farRow = fs.data.hunters.find((h) => h.id === far.h.id);
  check("…the one followed in full, wherever they are on the board", farRow && !farRow.slim && "look" in farRow && fs.data.hunters.filter((h) => !h.slim).length === 31);
  const old = await timed("broadcast_state", { p_hunt: huntId });
  check("…the old call (a page open from before) still answers", old.data.hunters.length === N);
  const { data: mo, error: moErr } = await oc.rpc("broadcast_motion", { p_hunt: huntId, p_follow: far.h.id });
  check("broadcast_motion: answers with the followed hunter", !moErr && Array.isArray(mo?.hunters), moErr?.message ?? "");

  // ---- The page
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
  await page.evaluate(() => document.querySelector('button[aria-label="Whole field"]')?.click());
  await wait(8000);
  const seen = await page.evaluate(() => {
    const m = window.__broadcastMap;
    const crowd = m?.getSource("b-crowd")?.serialize()?.data?.features?.length ?? -1;
    return { tags: document.querySelectorAll(".loota-hunter-marker").length, crowd, rows: document.querySelectorAll("ol li[data-rank]").length, more: document.querySelector("li[data-more]")?.textContent ?? "" };
  });
  check("the map: name tags only for the top 30", seen.tags <= 31 && seen.tags >= Math.min(30, N), `${seen.tags} tags`);
  check("…everyone else as plain dots in one layer", seen.crowd >= N - 31 && seen.crowd <= N - 29, `${seen.crowd} dots`);
  check("the board: the top 5 and how many more", seen.rows === 5 && seen.more.includes(`${N - 5} more hunters`), `${seen.rows} rows, "${seen.more.trim()}"`);
  await page.screenshot({ path: `${OUT}/broadcast-big-1-field.png` });
  // Follow someone far down (as the auto camera's spotlight does)
  await page.evaluate((id) => window.__broadcastFollow(id), far.h.id);
  let kind = null;
  for (let t = 0; t < 60 && !(kind && !kind.endsWith(":slim")); t++) { await wait(500); kind = await page.evaluate(() => window.__broadcastShown?.().followedKind ?? null); }
  check("following someone far down: drawn in 3D with their own look (not the crowd's)", kind === far.h.id, String(kind));
  await wait(7000);
  const row = await page.evaluate(() => {
    const rows = [...document.querySelectorAll("ol li[data-rank]")];
    return { ranks: rows.map((r) => r.getAttribute("data-rank")), text: rows.at(-1)?.textContent ?? "", more: document.querySelector("li[data-more]")?.textContent ?? "" };
  });
  check("…their own row on the board, with their place", row.ranks.length === 6 && row.ranks[5] === String(far.i + 1) && row.text.includes(`Big${stamp % 1000}_${far.i}`), `${row.ranks.join(",")}: ${row.text}`);
  check("…and the count of the rest", row.more.includes(`${N - 6} more hunters`), row.more.trim());
  await page.screenshot({ path: `${OUT}/broadcast-big-2-follow.png` });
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
  for (let i = 0; i < ids.length; i += 200) await admin.from("player_positions").delete().in("user_id", ids.slice(i, i + 200));
  for (let i = 0; i < ids.length; i += 20) await Promise.all(ids.slice(i, i + 20).map((id) => admin.auth.admin.deleteUser(id)));
  console.log(`hunt and ${ids.length} test accounts deleted; ${fails ? `${fails} FAILED` : "all passed"}`);
  process.exit(fails ? 1 : 0);
}
