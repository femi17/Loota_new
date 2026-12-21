// The supply drop's icon and drawer (owner, 21 Dec 2026: "It should follow the order of the icons, by having an icon
// that flashes like the riddle icon, then when a supply drops, it vibrates the phone, and then begin to flash until it
// either timeout or someone wins it and then the icon disappears until another supply drop. Then, the details, also
// open as a drawer from the left not permantely on the screen"). On an Android phone, in a test hunt (admins only):
// no drop, no icon; a drop falls: the phone buzzes, a flashing 📦 icon sits among the side icons (before the
// leaderboard) and nothing of it is on the map until the icon is tapped; its details open in the left drawer, close
// with the icon again and swap with another icon; "Open the drop" closes the drawer for the puzzles; once someone wins
// it, or it burns out, the icon goes. The hunt and the temporary player (an admin who can't win prizes) are deleted.
//   SHOTS=<folder> node scripts/tests/supply-drop-browser-test.mjs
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
let id = null, huntId = null, browser;
let fails = 0;
const check = (label, ok, extra = "") => { if (!ok) fails++; console.log(`${ok ? "PASS" : "FAIL"}  ${label}${extra ? `  (${extra})` : ""}`); };
async function until(page, fn, ms = 30000, ...args) {
  for (let t = 0; t < ms; t += 300) { if (await page.evaluate(fn, ...args).catch(() => false)) return true; await wait(300); }
  return false;
}
const dropRow = (endsIn) => ({ hunt_id: huntId, wonder: "master_key", kinds: ["algebra", "grammar", "countries"], lng: HOME.lng + 0.0001, lat: HOME.lat + 0.0001, place_name: "Test Road", announced_at: ago(150), lands_at: ago(30), ends_at: ahead(endsIn), made_by: "admin" });

try {
  const email = `drop-${Date.now()}@example.com`, password = `T3st-${Math.random().toString(36).slice(2)}!`;
  const { data } = await admin.auth.admin.createUser({ email, password, email_confirm: true });
  id = data.user.id;
  await admin.from("profiles").update({ home_lng: HOME.lng, home_lat: HOME.lat, home_set_at: new Date().toISOString(), is_admin: true, prize_eligible: false }).eq("id", id);
  await admin.from("player_positions").upsert({ user_id: id, lng: HOME.lng, lat: HOME.lat, mode: "walk", energy: 100, updated_at: ago(30) });
  const { data: hunt, error } = await admin.from("hunts").insert({ title: "🧪 Supply drop test (automated)", prize: "Nothing", winners: 1, starts_at: ago(3600), ends_at: ahead(3600), published: true, test_only: true, all_day: true }).select("id").single();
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
  const page = await (await browser.createBrowserContext()).newPage();
  await page.emulate({ viewport: { deviceScaleFactor: 2, isMobile: true, hasTouch: true, width: 844, height: 390, isLandscape: true }, userAgent: ANDROID });
  page.on("pageerror", (e) => problems.push(e.message));
  await page.setCookie(...[...jar].map(([n, value]) => ({ name: n, value, domain: "localhost", path: "/" })));
  await page.evaluateOnNewDocument((uid, h) => {
    try { localStorage.setItem(`loota:welcome:${uid}`, "1"); localStorage.setItem(`loota:riddle-seen:${h}`, "1"); localStorage.setItem(`loota:story:${h}:start`, "1"); } catch {}
    window.__buzz = [];
    // The drop's long buzz (the siren's short one, with sound on, comes too)
    Object.defineProperty(navigator, "vibrate", { configurable: true, value: (p) => { if (Array.isArray(p) && p[0] >= 400) window.__buzz.push(p); return true; } });
  }, id, huntId);
  await page.goto(`http://localhost:3000/play?hunt=${huntId}`, { waitUntil: "domcontentloaded", timeout: 120000 });
  await until(page, () => !!document.querySelector('[data-tool="leaderboard"]'), 60000);
  await wait(4000);
  const state = () => page.evaluate(() => {
    const icon = document.querySelector('[data-tool="drop"]');
    const order = [...document.querySelectorAll('nav[aria-label="Tools"] button')].map((b) => b.getAttribute("data-tool") ?? b.getAttribute("aria-label"));
    const ds = [...document.querySelectorAll("[data-drawer]")];
    const d = ds[0]?.getBoundingClientRect();
    return { icon: !!icon, flashing: !!icon?.className.includes("loota-lamp-glow"), order, drawers: ds.map((x) => x.getAttribute("data-drawer")), left: d?.left ?? null,
      card: !!document.querySelector("[data-drop]"), inDrawer: !!document.querySelector('[data-drawer="drop"] [data-drop]'), panel: !!document.querySelector("[data-drop-panel]"), buzz: window.__buzz.length };
  });
  const tap = async (q) => { await page.evaluate((s) => document.querySelector(s)?.click(), q); await wait(700); };

  check("no drop: no 📦 icon", !(await state()).icon);

  // A drop falls
  const { data: drop, error: dErr } = await admin.from("hunt_drops").insert(dropRow(600)).select("id").single();
  if (dErr) throw dErr;
  const came = await until(page, () => !!document.querySelector('[data-tool="drop"]'), 45000);
  let s = await state();
  check("a drop falls: the 📦 icon comes, flashing", came && s.flashing, JSON.stringify(s));
  check("the phone buzzes, once", s.buzz === 1, `buzzes ${s.buzz}`);
  check("the icon sits among the side icons, before the leaderboard", s.order.indexOf("drop") >= 0 && s.order.indexOf("drop") === s.order.indexOf("leaderboard") - 1, s.order.join(" "));
  check("nothing of it sits on the map until the icon is tapped", !s.card);
  await page.screenshot({ path: `${OUT}/drop-icon.png` });

  // Its details in the left drawer
  await tap('[data-tool="drop"]');
  s = await state();
  check("tapped: its details open in the left drawer", s.drawers.length === 1 && s.drawers[0] === "drop" && s.inDrawer && Math.abs(s.left) < 1, JSON.stringify(s));
  check("open: the icon stops flashing", !s.flashing);
  await page.screenshot({ path: `${OUT}/drop-drawer.png` });
  await tap('[data-tool="drop"]');
  s = await state();
  check("the icon again closes it", s.drawers.length === 0 && !s.card && s.icon && s.flashing, JSON.stringify(s));
  await tap('[data-tool="drop"]');
  await tap('[data-tool="leaderboard"]');
  s = await state();
  check("another icon swaps it", s.drawers.length === 1 && s.drawers[0] === "leaderboard", s.drawers.join(", "));
  await tap('[data-tool="drop"]');
  s = await state();
  check("the drop's icon swaps back", s.drawers.length === 1 && s.drawers[0] === "drop", s.drawers.join(", "));

  // At the spot: the drawer's Open the drop closes it and opens the puzzles
  const canOpen = await until(page, () => !!document.querySelector("[data-drop-open]"), 10000);
  check("at the spot: Open the drop in the drawer", canOpen);
  await tap("[data-drop-open]");
  await until(page, () => !!document.querySelector("[data-drop-panel]"), 8000);
  s = await state();
  check("the drawer's Open the drop: the drawer closes, the puzzles open", s.drawers.length === 0 && s.panel, JSON.stringify(s));
  const leave = () => page.evaluate(() => document.querySelector('[data-riddle-stage] button[aria-label^="Leave"]')?.click());
  await leave();
  await wait(700);

  // The clock on the icon's base
  const timer = await page.evaluate(() => { const t = document.querySelector('[data-tool="drop"] [data-drop-timer]'); return t ? { text: t.textContent, state: t.getAttribute("data-drop-timer") } : null; });
  check("the drop's clock on the icon's base (landed: time left)", !!timer && /^\d+:\d\d$/.test(timer.text ?? "") && timer.state === "open", JSON.stringify(timer));

  // At the spot, the map's own Open the drop button (no need to open the icon)
  const mapButton = await until(page, () => !!document.querySelector("[data-drop-open-map]"), 10000);
  check("at the spot: Open the drop on the map itself", mapButton);
  await page.evaluate(() => [...document.querySelectorAll("button")].find((b) => /^Skip/.test(b.textContent?.trim() ?? ""))?.click()); // the hunt's opening story scene, out of the picture
  await wait(1500);
  await page.screenshot({ path: `${OUT}/drop-map-button.png` });
  await tap("[data-drop-open-map]");
  const staged = await until(page, () => !!document.querySelector('[data-riddle-stage="play"] [data-step]'), 60000);
  const stage = await page.evaluate(() => ({
    start: !!document.querySelector("[data-riddle-go], [data-riddle-start]"),
    label: document.querySelector("[data-riddle-stage]")?.getAttribute("aria-label") ?? "",
    step: document.querySelector("[data-step]")?.getAttribute("data-step"),
    steps: Number(document.querySelector("[data-step]")?.getAttribute("data-steps") ?? 0),
    questions: document.querySelectorAll("[data-question]").length,
    clock: !!document.querySelector("[data-riddle-left]"),
  }));
  check("the map's button opens the puzzles on the full page, no start card, the clock running", staged && !stage.start && stage.clock && /Puzzle 1 of 3/.test(stage.label), JSON.stringify(stage));
  check("…one question at a time", stage.step === "0" && stage.steps > 1 && stage.questions === 1, JSON.stringify(stage));
  await page.screenshot({ path: `${OUT}/drop-stage.png` });
  const run = async () => (await admin.from("drop_runs").select("kind, solution, misses").eq("drop_id", drop.id).eq("user_id", id).single()).data;
  const stepNow = () => page.evaluate(() => Number(document.querySelector("[data-step]")?.getAttribute("data-step") ?? -1));
  /** Types an answer and waits for the server's word: wrong (the "not right" line) or right (the next question, or the puzzle done). */
  const typeOne = async (v, right = true) => {
    const at = await stepNow();
    await page.type("[data-answer]", String(v));
    await page.keyboard.press("Enter");
    await until(page, (was, r) => (r ? Number(document.querySelector("[data-step]")?.getAttribute("data-step") ?? -1) !== was || !document.querySelector("[data-step]") : !!document.querySelector("[data-step-wrong]")), 60000, at, right);
    await wait(400);
  };
  let r1 = await run();
  await typeOne(Number(r1.solution[0]) + 1, false);
  check("a wrong answer stays on the same question and says so", (await stepNow()) === 0 && (await page.evaluate(() => !!document.querySelector("[data-step-wrong]"))));
  for (let i = 0; i < r1.solution.length; i++) {
    await page.click("[data-answer]", { clickCount: 3 }).catch(() => {});
    await page.keyboard.press("Backspace");
    await typeOne(r1.solution[i]);
  }
  const second = await until(page, () => /Puzzle 2 of 3/.test(document.querySelector("[data-riddle-stage]")?.getAttribute("aria-label") ?? "") && !!document.querySelector("[data-step]"), 90000);
  check("puzzle 1 solved: puzzle 2 comes, on the same page", second, await page.evaluate(() => document.querySelector("[data-riddle-stage]")?.getAttribute("aria-label") ?? ""));

  // Grammar's two hearts: two wrong picks and the round is lost (thrown, as at nought)
  const r2 = await run();
  if (r2.kind === "grammar") {
    const before = (await admin.from("player_positions").select("lng, lat").eq("user_id", id).single()).data;
    const opts = await page.evaluate(() => document.querySelectorAll("[data-option]").length);
    void opts;
    // A miss on question 1 (it may have only two choices: then its other one is right), its right answer, a miss on question 2
    const pickWrong = async (q) => {
      const n = await page.evaluate(() => document.querySelectorAll("[data-option]").length);
      const wrong = [...Array(n).keys()].find((o) => o !== Number(r2.solution[q]));
      await page.click(`[data-option="${wrong}"]`);
      await until(page, () => !!document.querySelector("[data-step-wrong]") || !!document.querySelector("[data-step-out]"), 60000);
      await wait(500);
    };
    await pickWrong(0);
    await page.click(`[data-option="${Number(r2.solution[0])}"]`);
    await until(page, () => document.querySelector("[data-step]")?.getAttribute("data-step") === "1", 60000);
    await pickWrong(1);
    const lost = await until(page, () => !document.querySelector("[data-riddle-stage]"), 90000);
    const after = (await admin.from("player_positions").select("lng, lat").eq("user_id", id).single()).data;
    const moved = Math.hypot((after.lng - before.lng) * 110000, (after.lat - before.lat) * 110000);
    check("grammar: two wrong picks lose the round: thrown away", lost && moved > 1000 && (await run()).misses >= 2, `moved ${Math.round(moved)} m, misses ${(await run()).misses}, page closed ${lost}, thrown_at ${(await admin.from("drop_runs").select("thrown_at").eq("drop_id", drop.id).eq("user_id", id).single()).data?.thrown_at}, stage ${await page.evaluate(() => document.querySelector("[data-riddle-stage]")?.innerText.slice(0, 200).replace(/\n+/g, " | ") ?? "none")}`);
  } else check("puzzle 2 is grammar", false, r2.kind);

  // Someone wins it: the icon goes
  await admin.from("hunt_drops").update({ claimed_by: id, claimed_at: new Date().toISOString() }).eq("id", drop.id);
  const gone = await until(page, () => !document.querySelector('[data-tool="drop"]'), 45000);
  check("someone wins it: the icon goes", gone && !(await state()).card);

  // The next drop: the icon (and the buzz) come back; it burns out: the icon goes
  const before = (await state()).buzz;
  const { error: d2Err } = await admin.from("hunt_drops").insert(dropRow(25));
  if (d2Err) throw d2Err;
  const back = await until(page, () => !!document.querySelector('[data-tool="drop"]'), 45000);
  s = await state();
  check("another drop: the icon comes back, flashing, and the phone buzzes again", back && s.flashing && s.buzz === before + 1, JSON.stringify(s));
  await tap('[data-tool="drop"]');
  const burned = await until(page, () => !document.querySelector('[data-tool="drop"]') && !document.querySelector('[data-drawer="drop"]'), 45000);
  s = await state();
  check("it burns out: the icon and its open drawer go", burned, JSON.stringify(s));
  check("each drop buzzed once in all", s.buzz === 2, `buzzes ${s.buzz}`);

  // A drop still falling: one clock, to when it's gone (12 minutes away), not the fall's 2 minutes
  const { error: d3Err } = await admin.from("hunt_drops").insert({ ...dropRow(720), announced_at: ago(1), lands_at: ahead(120) });
  if (d3Err) throw d3Err;
  await until(page, () => document.querySelector('[data-tool="drop"] [data-drop-timer]')?.getAttribute("data-drop-timer") === "falling", 45000);
  const fall = await page.evaluate(() => document.querySelector('[data-tool="drop"] [data-drop-timer]')?.textContent ?? "");
  const mins = Number(fall.split(":")[0]);
  check("falling: the icon's clock counts to when it's gone, not to the landing", mins >= 10 && mins <= 12, fall);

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
  if (id) await admin.auth.admin.deleteUser(id);
  console.log(`hunt and test player deleted; ${fails ? `${fails} FAILED` : "all passed"}`);
  process.exit(fails ? 1 : 0);
}
