// The broadcast's narrator (owner, 6 Dec 2026: pre-recorded lines in a Nigerian voice, played by the broadcast page so
// OBS takes them in), on the game at localhost:3000 and the live database.
//  - Every game event kind maps to its lines (a hunter caught after a chase is told once, by the chase's end).
//  - Every clip the narrator can ask for is in /narrator.
//  - As OBS plays it (autoplay allowed): the opening line when the broadcast opens on a live hunt, then the lines for
//    a hunter joining, a chest dug up, a fast-answer arrest (whose banner now says "too fast to be fair", not
//    "idling"), a new leader, and the clock passing 60 minutes left. No page errors, no missing clips.
//  - 🔊 switches it off (kept on this computer) and N back on.
//  - In a plain browser (no autoplay), it says "Tap the page to hear the narrator" until tapped.
// Everything is deleted.   SHOTS=<folder> node scripts/tests/narrator-test.mjs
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
const ago = (s) => new Date(Date.now() - s * 1000).toISOString();
const soon = (s) => new Date(Date.now() + s * 1000).toISOString();
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const users = [];
let huntId = null, browser;
let fails = 0;
const check = (label, ok, extra = "") => {
  if (!ok) fails++;
  console.log(`${ok ? "PASS" : "FAIL"}  ${label}${extra ? `  (${extra})` : ""}`);
};

async function hunter(tag, { owner = false } = {}) {
  const name = `${tag}${Date.now().toString().slice(-7)}`;
  const email = `narrator-${name}@example.com`, password = `T3st-${Math.random().toString(36).slice(2)}!`;
  const { data, error } = await admin.auth.admin.createUser({ email, password, email_confirm: true, user_metadata: { username: name } });
  if (error) throw error;
  users.push(data.user.id);
  await admin.from("profiles").update({ is_admin: owner, home_lng: 3.38, home_lat: 6.52, home_set_at: new Date().toISOString() }).eq("id", data.user.id);
  await admin.from("player_positions").upsert({ user_id: data.user.id, lng: 3.38, lat: 6.52, mode: "walk" });
  const jar = new Map();
  const c = createServerClient(url, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY, { cookies: {
    getAll: () => [...jar].map(([n, value]) => ({ name: n, value })),
    setAll: (list) => list.forEach(({ name: n, value }) => (value ? jar.set(n, value) : jar.delete(n))) } });
  await c.auth.signInWithPassword({ email, password });
  return { id: data.user.id, name, jar };
}
const said = (p) => p.evaluate(() => [...(window.__broadcastNarrator?.said ?? [])]);
const waitSaid = async (p, prefix, ms = 40000) => {
  const end = Date.now() + ms;
  while (Date.now() < end) {
    if ((await said(p)).some((s) => s.startsWith(prefix))) return true;
    await sleep(500);
  }
  return false;
};

try {
  const owner = await hunter("Owner", { owner: true });
  const a = await hunter("Ada");
  const b = await hunter("Bola");
  const { data: h, error } = await admin.from("hunts")
    .insert({ title: "Narrator test (automated)", prize: "₦10,000", winners: 1, starts_at: ago(600), ends_at: soon(7200), published: true, all_day: true, questions_per_trial: 2, seconds_per_question: 12, created_by: owner.id })
    .select("id").single();
  if (error) throw error;
  huntId = h.id;
  await admin.from("hunt_keys").insert({ hunt_id: huntId, n: 1, riddle: "Test riddle.", category: "general", area_lng: 3.37, area_lat: 6.47, area_radius_m: 250, spot_lng: 3.37, spot_lat: 6.47 });
  await admin.from("hunt_players").insert({ hunt_id: huntId, user_id: a.id, joined_at: ago(300), keys_held: 1, last_key_at: ago(200) });

  browser = await puppeteer.launch({ executablePath: "C:/Program Files/Google/Chrome/Application/chrome.exe", headless: true, protocolTimeout: 300000, args: ["--autoplay-policy=no-user-gesture-required"] });
  const p = await browser.newPage();
  const problems = [], missing = [];
  p.on("pageerror", (e) => problems.push(e.message));
  p.on("response", (r) => { if (r.url().includes("/narrator/") && r.status() >= 400) missing.push(r.url()); });
  await p.setViewport({ width: 1280, height: 720 });
  await p.setCookie(...[...owner.jar].map(([n, value]) => ({ name: n, value, domain: "localhost", path: "/" })));
  await p.goto(`${GAME}/broadcast?hunt=${huntId}`, { waitUntil: "networkidle2", timeout: 180000 });
  await p.waitForFunction(() => !!window.__broadcastNarrator, { timeout: 60000 });

  // The mapping, on a narrator of its own (its say() noted, not played)
  const mapped = await p.evaluate(() => {
    const N = window.__broadcastNarrator.constructor;
    const n = new N();
    const out = [];
    n.say = (g) => out.push(g);
    const show = { hunt: { startsAt: new Date(Date.now() - 6e5).toISOString(), endsAt: new Date(Date.now() + 7.2e6).toISOString() }, hunters: [] };
    n.observe(show, [], true);
    out.length = 0;
    const ev = (kind, text) => ({ at: new Date().toISOString(), kind, text });
    const cases = [
      ["trial", "X found Key 1 and started the Key Trial", "trial"], ["key", "X earned Key 1!", "key"], ["failed", "X failed the Key 1 trial", "failed"],
      ["finished", "X finished 1st and WINS!", "first"], ["finished", "X finished 2nd and WINS!", "winner"], ["finished", "X finished 4th", "finished"],
      ["dome", "X raised a Lockdown dome over Key 1!", "dome"], ["siege", "Siege!", "siege"], ["chest", "X dug up the chest", "chest"],
      ["decoy", "decoy", "decoy"], ["trap", "trap", "trap"], ["road_fixed", "tyre", "tyre"], ["faint", "X fainted", "faint"],
      ["jail", "🚔 X was arrested for idling on a main road", "idle"], ["jail", "🚔 X was caught after a police chase", null],
      ["cheat", "🚔 X was locked up: answered too fast to be fair (no bail)", "cheat"], ["bail", "bail", "bail"],
      ["chase", "🚨 X rode through a police checkpoint", "chase"], ["chase_end", "🚔 X was caught by the police (★)", "caught"],
      ["chase_end", "🏁 X lost the police", "escaped"], ["lamp", "lamp", "lamp"], ["wonder", "glowed", "djinn"],
      ["flight", "✈️ took off", "flight"], ["landed", "✈️ landed", "landed"],
    ];
    const wrong = [];
    for (const [kind, text, want] of cases) {
      out.length = 0;
      n.observe(show, [ev(kind, text)], false);
      const got = out[0] ?? null;
      if (got !== want) wrong.push(`${kind}:${text.slice(0, 20)} → ${got} (want ${want})`);
    }
    return { wrong, count: cases.length };
  });
  check(`every event kind maps to its lines (${mapped.count} cases)`, mapped.wrong.length === 0, mapped.wrong.join(" | "));

  // Every clip it can ask for is there
  const files = ["open-1", "open-2", "over-1", "over-2", "left-60", "left-30", "left-10", "left-1", "trial-1", "trial-2", "trial-3", "key-1", "key-2", "key-3", "failed-1", "failed-2", "failed-3", "chest-1", "chest-2", "decoy-1", "decoy-2", "trap-1", "trap-2", "leader-1", "leader-2", "leader-3", "first-1", "first-2", "winner-1", "winner-2", "finished-1", "finished-2", "joined-1", "joined-2", "dome-1", "dome-2", "siege-1", "siege-2", "chase-1", "chase-2", "chase-3", "caught-1", "caught-2", "escaped-1", "escaped-2", "idle-1", "idle-2", "cheat-1", "cheat-2", "bail-1", "bail-2", "faint-1", "faint-2", "tyre-1", "flight-1", "flight-2", "landed-1", "landed-2", "lamp-1", "lamp-2", "djinn-1", "djinn-2", "quiet-1", "quiet-2", "quiet-3", "quiet-4", "quiet-5", "quiet-6"];
  const absent = await p.evaluate(async (files) => (await Promise.all(files.map(async (f) => ((await fetch(`/narrator/${f}.mp3`, { method: "HEAD" })).ok ? null : f)))).filter(Boolean), files);
  check(`all ${files.length} clips are served`, absent.length === 0, absent.join(" "));

  // Live, as OBS plays it
  check("the opening line plays when the broadcast opens on a live hunt", await waitSaid(p, "open-"), (await said(p)).join(" "));
  const state = await p.$eval("[data-narrator]", (e) => e.getAttribute("data-narrator"));
  check("…the sound plays without a tap (as in OBS)", state === "on", state);

  await admin.from("hunt_players").insert({ hunt_id: huntId, user_id: b.id, joined_at: new Date().toISOString() });
  check("a hunter joins: \"a new hunter don join\"", await waitSaid(p, "joined-"), (await said(p)).join(" "));
  const ev = await admin.from("hunt_events").insert({ hunt_id: huntId, user_id: a.id, kind: "chest", text: `${a.name} dug up the chest at Key 1!` });
  check("a chest dug up: its line", !ev.error && (await waitSaid(p, "chest-")), ev.error?.message ?? (await said(p)).join(" "));
  const jail = await admin.from("idle_arrests").insert({ user_id: b.id, at: new Date().toISOString(), lng: 3.38, lat: 6.52, still_minutes: 0, until: soon(1800), bail: 0, reason: "cheat", remaining_s: 1800 });
  check("a fast-answer arrest: \"too fast to be fair\"", !jail.error && (await waitSaid(p, "cheat-")), jail.error?.message ?? (await said(p)).join(" "));
  await sleep(9000); // (the map's own note comes with the motion, a few seconds behind)
  const banner = await p.evaluate(() => [...document.querySelectorAll("p, span, div")].filter((e) => !e.children.length).map((e) => e.textContent ?? "").filter((t) => /locked up|idling/.test(t)));
  check("…and the ticker and the map's note say so (not \"idling\")", banner.some((t) => /too fast to be fair/.test(t)) && !banner.some((t) => /idling/.test(t)), banner.join(" | "));
  await admin.from("hunt_players").update({ keys_held: 2, last_key_at: new Date().toISOString() }).eq("hunt_id", huntId).eq("user_id", b.id);
  check("a new leader: its line", await waitSaid(p, "leader-"), (await said(p)).join(" "));
  // The end brought to just over an hour away: the clock passes "60 minutes left" in 20 s
  await admin.from("hunts").update({ ends_at: soon(3600 + 20) }).eq("id", huntId);
  check("the clock passes 60 minutes left: its line", await waitSaid(p, "left-60", 60000), (await said(p)).join(" "));
  await p.screenshot({ path: `${OUT}/narrator-on.png` });

  // Off with 🔊 (kept), on again with N
  await p.click("[data-narrator]");
  const off = await p.evaluate(() => ({ state: document.querySelector("[data-narrator]")?.getAttribute("data-narrator"), kept: localStorage.getItem("loota:broadcast-sound"), enabled: window.__broadcastNarrator.enabled }));
  check("🔊 switches the narrator off, kept on this computer", off.state === "off" && off.kept === "off" && !off.enabled, JSON.stringify(off));
  await p.keyboard.press("n");
  await sleep(1500);
  const on = await p.evaluate(() => ({ state: document.querySelector("[data-narrator]")?.getAttribute("data-narrator"), kept: localStorage.getItem("loota:broadcast-sound"), enabled: window.__broadcastNarrator.enabled }));
  check("N switches it back on", on.state === "on" && on.kept === "on" && on.enabled, JSON.stringify(on));
  check("no missing clips, no page errors", missing.length === 0 && problems.length === 0, [...missing, ...problems].join(" | "));
  await p.close();

  // A plain browser: the sound waits for a tap
  const plain = await puppeteer.launch({ executablePath: "C:/Program Files/Google/Chrome/Application/chrome.exe", headless: true, protocolTimeout: 300000 });
  try {
    const q = await plain.newPage();
    await q.setViewport({ width: 1280, height: 720 });
    await q.setCookie(...[...owner.jar].map(([n, value]) => ({ name: n, value, domain: "localhost", path: "/" })));
    await q.goto(`${GAME}/broadcast?hunt=${huntId}`, { waitUntil: "networkidle2", timeout: 180000 });
    await q.waitForFunction(() => document.querySelector("[data-narrator]")?.getAttribute("data-narrator") === "waiting", { timeout: 15000 }).catch(() => undefined);
    const hint = await q.evaluate(() => ({ state: document.querySelector("[data-narrator]")?.getAttribute("data-narrator"), hint: document.body.innerText.includes("Tap the page to hear the narrator") }));
    check("a plain browser: \"Tap the page to hear the narrator\"", hint.state === "waiting" && hint.hint, JSON.stringify(hint));
    await q.mouse.click(640, 360);
    await q.waitForFunction(() => document.querySelector("[data-narrator]")?.getAttribute("data-narrator") === "on", { timeout: 5000 }).catch(() => undefined);
    const after = await q.$eval("[data-narrator]", (e) => e.getAttribute("data-narrator"));
    check("…and a tap starts it", after === "on", after);
  } finally {
    await plain.close();
  }
} catch (e) {
  fails++;
  console.log("FAIL  ", e);
} finally {
  await browser?.close();
  if (huntId) {
    await admin.from("hunt_events").delete().eq("hunt_id", huntId);
    await admin.from("hunt_players").delete().eq("hunt_id", huntId);
    await admin.from("hunt_keys").delete().eq("hunt_id", huntId);
    await admin.from("hunts").delete().eq("id", huntId);
  }
  for (const id of users) {
    await admin.from("idle_arrests").delete().eq("user_id", id);
    await admin.auth.admin.deleteUser(id);
  }
  console.log(`test hunt and players deleted; ${fails ? `${fails} FAILED` : "all passed"}`);
  process.exit(fails ? 1 : 0);
}
