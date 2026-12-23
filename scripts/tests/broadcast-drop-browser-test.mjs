// The supply drop on the broadcast (owner, 23 Dec 2026: "the supply drop challenge is not televised on the broadcast…
// If we switch to a user, and they are playing a puzzle. Can we not skip to another user till they either miss or got
// it right"). On a test hunt (test_only), one page at a time:
//   1. a hunter (a phone) opens the drop, misses once, solves puzzle 1: their game saves it as a scene of its own (the
//      puzzle, the miss, the solve, puzzle 2, the answers as they typed them); puzzle 2 is left open;
//   2. the owner's broadcast (a laptop), with a second hunter on the map: the auto camera goes from the whole field to
//      the one cracking the drop, shows their puzzle on the drop's card (which of 3, the Wonder, the board), and stays
//      on them past the usual minute while it's open, with no caption at the bottom centre;
//   3. someone else cracks the drop while that puzzle is open (the racer's phone is closed, so it never says so): the
//      board says too late and goes, the notice on the left says who cracked it, the camera moves on.
// The hunt and the accounts are deleted.   SHOTS=<folder> BASE=http://localhost:3001 node scripts/tests/broadcast-drop-browser-test.mjs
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
const ahead = (s) => new Date(Date.now() + s * 1000).toISOString();
const HOME = { lng: 3.3787, lat: 6.5186 };
const ANDROID = "Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130 Mobile Safari/537.36";
let fails = 0;
const check = (label, ok, extra = "") => { if (!ok) fails++; console.log(`${ok ? "PASS" : "FAIL"}  ${label}${extra ? `  (${extra})` : ""}`); };
async function until(page, fn, ms = 30000, ...args) {
  for (let t = 0; t < ms; t += 300) { if (await page.evaluate(fn, ...args).catch(() => false)) return true; await wait(300); }
  return false;
}
const users = [];
let huntId = null, browser;
async function account(tag, extra) {
  const email = `${tag}-${Date.now()}@example.com`, password = `T3st-${Math.random().toString(36).slice(2)}!`;
  const { data, error } = await admin.auth.admin.createUser({ email, password, email_confirm: true });
  if (error || !data?.user) throw new Error(`account ${tag}: ${error?.message ?? "none"}`);
  const id = data.user.id;
  users.push(id);
  await admin.from("profiles").update({ is_admin: true, prize_eligible: false, ...extra }).eq("id", id);
  const jar = new Map();
  const c = createServerClient(url, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY, { cookies: {
    getAll: () => [...jar].map(([n, value]) => ({ name: n, value })),
    setAll: (list) => list.forEach(({ name: n, value }) => (value ? jar.set(n, value) : jar.delete(n))) } });
  await c.auth.signInWithPassword({ email, password });
  return { id, cookies: [...jar].map(([n, value]) => ({ name: n, value, domain: "localhost", path: "/" })) };
}

try {
  const { data: hunt, error } = await admin.from("hunts").insert({ title: "🧪 Drop on air test (automated)", prize: "Nothing", winners: 1, starts_at: ago(3600), ends_at: ahead(3600), published: true, test_only: true, all_day: true }).select("id").single();
  if (error) throw error;
  huntId = hunt.id;
  await admin.from("hunt_keys").insert({ hunt_id: huntId, n: 1, riddle: "Where?", category: "general", trial_kind: "puzzle", area_lng: 3.39, area_lat: 6.50, area_radius_m: 1500, spot_lng: 3.39, spot_lat: 6.50, exact_m: 300 });
  const hunter = await account("bdrop-a", { username: `Racer${Date.now() % 10000}`, home_lng: HOME.lng, home_lat: HOME.lat, home_set_at: new Date().toISOString() });
  const other = await account("bdrop-b", { username: `Stroller${Date.now() % 10000}`, home_lng: HOME.lng + 0.02, home_lat: HOME.lat, home_set_at: new Date().toISOString() });
  const owner = await account("bdrop-o", {});
  await admin.from("player_positions").upsert([
    { user_id: hunter.id, lng: HOME.lng, lat: HOME.lat, mode: "walk", energy: 100, updated_at: ago(5) },
    { user_id: other.id, lng: HOME.lng + 0.02, lat: HOME.lat, mode: "walk", energy: 100, updated_at: ago(5) },
  ]);
  await admin.from("hunt_players").insert([{ hunt_id: huntId, user_id: hunter.id }, { hunt_id: huntId, user_id: other.id }]);
  const { data: drop, error: dErr } = await admin.from("hunt_drops").insert({ hunt_id: huntId, wonder: "master_key", kinds: ["algebra", "countries", "algebra"], lng: HOME.lng + 0.0001, lat: HOME.lat + 0.0001, place_name: "Test Road", announced_at: ago(150), lands_at: ago(30), ends_at: ahead(1200), made_by: "admin" }).select("id").single();
  if (dErr) throw dErr;

  browser = await puppeteer.launch({ executablePath: "C:/Program Files/Google/Chrome/Application/chrome.exe", headless: true, protocolTimeout: 300000, args: ["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"] });
  const problems = [];

  // 1. The hunter cracks puzzle 1
  const phoneCtx = await browser.createBrowserContext();
  const page = await phoneCtx.newPage();
  await page.emulate({ viewport: { deviceScaleFactor: 2, isMobile: true, hasTouch: true, width: 844, height: 390, isLandscape: true }, userAgent: ANDROID });
  page.on("pageerror", (e) => problems.push(`phone: ${e.message}`));
  await page.setCookie(...hunter.cookies);
  await page.evaluateOnNewDocument((uid, h) => {
    try { localStorage.setItem(`loota:welcome:${uid}`, "1"); localStorage.setItem(`loota:riddle-seen:${h}`, "1"); localStorage.setItem(`loota:story:${h}:start`, "1"); } catch {}
  }, hunter.id, huntId);
  await page.goto(`${BASE}/play?hunt=${huntId}`, { waitUntil: "domcontentloaded", timeout: 180000 });
  await until(page, () => !!document.querySelector('[data-tool="leaderboard"]'), 90000);
  await until(page, () => !!document.querySelector("[data-drop-open-map]"), 60000);
  await page.evaluate(() => [...document.querySelectorAll("button")].find((b) => /^Skip/.test(b.textContent?.trim() ?? ""))?.click());
  await wait(1200);
  await page.evaluate(() => document.querySelector("[data-drop-open-map]")?.click());
  const staged = await until(page, () => !!document.querySelector('[data-riddle-stage="play"] [data-step]'), 60000);
  check("1. the hunter opens the drop: puzzle 1", staged);
  const run = async () => (await admin.from("drop_runs").select("kind, solution").eq("drop_id", drop.id).eq("user_id", hunter.id).single()).data;
  const stepNow = () => page.evaluate(() => Number(document.querySelector("[data-step]")?.getAttribute("data-step") ?? -1));
  const typeOne = async (v, right = true) => {
    const at = await stepNow();
    await page.click("[data-answer]", { clickCount: 3 }).catch(() => {});
    await page.keyboard.press("Backspace");
    await page.type("[data-answer]", String(v));
    await page.keyboard.press("Enter");
    await until(page, (was, r) => (r ? Number(document.querySelector("[data-step]")?.getAttribute("data-step") ?? -1) !== was || !document.querySelector("[data-step]") : !!document.querySelector("[data-step-wrong]")), 60000, at, right);
    await wait(700);
  };
  const r1 = await run();
  await typeOne(Number(r1.solution[0]) + 1, false);
  for (const v of r1.solution) await typeOne(v);
  const second = await until(page, () => /Puzzle 2 of 3/.test(document.querySelector("[data-riddle-stage]")?.getAttribute("aria-label") ?? ""), 90000);
  check("…a miss, then solved: puzzle 2 open", second);
  await wait(3000); // its lines saved
  const { data: scenes } = await admin.from("hunter_scenes").select("id, data, lines, started_ms, ended_ms").eq("user_id", hunter.id).order("id", { ascending: false });
  const sc = scenes?.[0];
  check("…one scene for the drop (not two racing)", (scenes ?? []).filter((x) => x.data?.kind === "drop").length === 1, (scenes ?? []).map((x) => `#${x.id} ${x.data?.kind} lines ${x.lines?.length ?? 0} ended ${x.ended_ms ?? "-"}`).join(" | "));
  const types = (sc?.lines ?? []).map((l) => l[1]);
  const results = (sc?.lines ?? []).filter((l) => l[1] === "result").map((l) => JSON.parse(l[2]));
  const puzzles = (sc?.lines ?? []).filter((l) => l[1] === "puzzle").map((l) => JSON.parse(l[2]));
  check("…saved as a drop scene, with its Wonder", sc?.data?.kind === "drop" && sc?.data?.wonder === "master_key" && sc.ended_ms == null, JSON.stringify(sc?.data ?? null).slice(0, 120));
  check("…the puzzles opened (1, then 2), with their boards", puzzles.map((p) => p.n).join(",") === "1,2" && puzzles.every((p) => p.kind && p.puzzle && p.seconds > 0), puzzles.map((p) => `${p.n}:${p.kind}`).join(" "));
  check("…the miss and the solve", results.some((x) => x.n === 1 && x.right === false) && results.some((x) => x.n === 1 && x.right === true && x.outcome === "next"), JSON.stringify(results));
  check("…how far along, and the answers as typed", types.includes("progress") && Array.isArray(sc?.data?.board) && sc.data.board.length > 0, `progress lines ${types.filter((t) => t === "progress").length}, board ${sc?.data?.board?.length ?? 0}`);
  await page.screenshot({ path: `${OUT}/bdrop-1-phone.png` });
  await phoneCtx.close(); // (puzzle 2 stays open in the scene)

  // 2. The broadcast
  const show = await (await browser.createBrowserContext()).newPage();
  await show.setViewport({ width: 1920, height: 1080 });
  show.on("pageerror", (e) => problems.push(`broadcast: ${e.message}`));
  await show.setCookie(...owner.cookies);
  await show.goto(`${BASE}/broadcast?hunt=${huntId}`, { waitUntil: "domcontentloaded", timeout: 180000 });
  await until(show, () => !!window.__broadcastShown, 90000);
  const followedName = () => show.evaluate(() => document.querySelector("ol [data-rank] button.bg-gold .truncate")?.textContent ?? null);
  const went = await until(show, () => !!document.querySelector("[data-drop-card]"), 90000);
  const shownCount = await show.evaluate(() => Object.keys(window.__broadcastShown()).filter((k) => /^[0-9a-f-]{36}$/.test(k)).length);
  check("2. the auto camera goes to the one cracking the drop, and its card is on", went, `following ${await followedName()}, hunters on the map ${shownCount}`);
  await until(show, () => /Puzzle 2 of 3/.test(document.querySelector('[aria-label="Scene card"]')?.innerText ?? ""), 20000); // (puzzle 1's "solved" shows for a few seconds first)
  const card = await show.evaluate(() => { const c = document.querySelector('[aria-label="Scene card"]'); return c ? { text: c.innerText.replace(/\s+/g, " ").slice(0, 200), n: document.querySelector("[data-drop-card]")?.getAttribute("data-drop-card"), board: !!c.querySelector("[data-step], [data-question], input, [data-answer]") } : null; });
  check("…which of the 3, the Wonder, their name and the puzzle", card && card.n === "2" && /supply drop/i.test(card.text) && /Master Key/i.test(card.text) && /Puzzle 2 of 3/.test(card.text) && card.text.includes("Racer"), card?.text ?? "none");
  const lower = await show.evaluate(() => document.querySelector("[data-lower-third]")?.innerText ?? null);
  check("…and no extra caption at the bottom centre (the drop's notice is on the left)", lower === null, lower ?? "");
  await wait(2000);
  await show.screenshot({ path: `${OUT}/bdrop-2-broadcast.png` });
  const firstAt = Date.now();
  const who = await followedName();
  await wait(75_000);
  const still = await followedName();
  const cardStill = await show.evaluate(() => !!document.querySelector("[data-drop-card]"));
  check("…and stays on them past the usual minute while it's open", shownCount >= 2 && who && still === who && cardStill, `${Math.round((Date.now() - firstAt) / 1000)} s later following ${still}`);
  // 3. Someone else cracks the drop while the racer's puzzle is still open (their phone is closed: it never says so)
  await admin.from("hunt_drops").update({ claimed_by: other.id, claimed_at: new Date().toISOString() }).eq("id", drop.id);
  let sawLate = false;
  const gone = await (async () => {
    for (let t = 0; t < 60000; t += 500) {
      const txt = await show.evaluate(() => document.querySelector('[aria-label="Scene card"]')?.innerText ?? null);
      if (txt && /Too late/i.test(txt)) sawLate = true;
      if (!txt && !(await show.evaluate(() => !!document.querySelector("[data-drop-card]")))) return true;
      await wait(500);
    }
    return false;
  })();
  check("3. cracked by someone else: the board says too late, then goes", gone && sawLate, `gone ${gone}, too late shown ${sawLate}`);
  const leftText = () => show.evaluate(() => document.querySelector("[data-drop-shown]")?.innerText?.replace(/\s+/g, " ") ?? null);
  for (let t = 0; t < 20000 && !/cracked it/i.test((await leftText()) ?? ""); t += 500) await wait(500);
  const leftCard = await leftText();
  check("…the drop's notice on the left says who cracked it", !!leftCard && /cracked it/i.test(leftCard) && leftCard.includes("Stroller"), leftCard ?? "none");
  const lower2 = await show.evaluate(() => document.querySelector("[data-lower-third]")?.innerText ?? null);
  check("…and nothing left at the bottom centre about the drop", !lower2 || !/supply drop/i.test(lower2), lower2 ?? "");
  const tags = await show.evaluate(() => document.body.innerText.match(/[^\n]*cracking the supply drop[^\n]*/g) ?? []);
  check("…and no name tag still says they're cracking it", tags.length === 0, tags.join(" | "));
  // (off the racer: it may already be on whoever cracked it, who made it happen)
  let moved = (await followedName()) !== still;
  for (let t = 0; t < 40000 && !moved; t += 1000) { await wait(1000); moved = (await followedName()) !== still; }
  check("…and the camera is free to move on", moved, `was ${still}, now ${await followedName()}`);
  await show.screenshot({ path: `${OUT}/bdrop-3-cracked.png` });
  check("no page errors", problems.length === 0, problems.slice(0, 3).join(" | "));
} catch (e) {
  fails++;
  console.log("ERROR", e?.message ?? e);
} finally {
  await browser?.close();
  for (const id of users) await admin.from("hunter_scenes").delete().eq("user_id", id);
  if (huntId) {
    await admin.from("drop_runs").delete().in("user_id", users);
    await admin.from("hunt_drops").delete().eq("hunt_id", huntId);
    await admin.from("hunt_drop_clock").delete().eq("hunt_id", huntId);
    await admin.from("hunt_players").delete().eq("hunt_id", huntId);
    await admin.from("hunt_keys").delete().eq("hunt_id", huntId);
    const { error: hErr } = await admin.from("hunts").delete().eq("id", huntId);
    if (hErr) console.log("cleanup: the test hunt was NOT deleted:", hErr.message);
  }
  for (const id of users) await admin.auth.admin.deleteUser(id);
  console.log(fails ? `${fails} failed` : "all passed");
  process.exit(fails ? 1 : 0);
}
