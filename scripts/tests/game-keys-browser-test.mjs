// Loota's own keyboard for typed answers (owner, 22 Dec 2026: on a sideways phone "the keyboard takes 95%, making it hard
// to see the question… why is the place to type the answer squashed… why not be under the question"). On an Android
// phone held sideways, in a test hunt (admins only, never emailed), a supply drop of maths, a flag and hidden vowels:
// the phone's keyboard stays shut (inputmode none), the game's keyboard sits under the answer box, the answer box is
// under the question and wide, everything (title, clock, question, answer, ✓, keys) is on the screen at once with
// nothing to scroll, also on a smaller (iPhone-sized) sideways screen and upright; tapping the game's keys types, ⌫
// deletes, a wrong answer is said in the box, and right answers carry the puzzles through. The hunt and the temporary
// player (an admin who can't win prizes) are deleted.
//   SHOTS=<folder> node scripts/tests/game-keys-browser-test.mjs
import { createRequire } from "node:module";
import { acronymMeaning } from "../../src/game/puzzles/acronyms.ts";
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
const country = new Intl.DisplayNames(["en"], { type: "region" });
let id = null, huntId = null, browser;
let fails = 0;
const check = (label, ok, extra = "") => { if (!ok) fails++; console.log(`${ok ? "PASS" : "FAIL"}  ${label}${extra ? `  (${extra})` : ""}`); };
async function until(page, fn, ms = 30000, ...args) {
  for (let t = 0; t < ms; t += 300) { if (await page.evaluate(fn, ...args).catch(() => false)) return true; await wait(300); }
  return false;
}

try {
  const email = `keys-${Date.now()}@example.com`, password = `T3st-${Math.random().toString(36).slice(2)}!`;
  const { data } = await admin.auth.admin.createUser({ email, password, email_confirm: true });
  id = data.user.id;
  await admin.from("profiles").update({ home_lng: HOME.lng, home_lat: HOME.lat, home_set_at: new Date().toISOString(), is_admin: true, prize_eligible: false }).eq("id", id);
  await admin.from("player_positions").upsert({ user_id: id, lng: HOME.lng, lat: HOME.lat, mode: "walk", energy: 100, updated_at: ago(30) });
  const { data: hunt, error } = await admin.from("hunts").insert({ title: "🧪 Game keyboard test (automated)", prize: "Nothing", winners: 1, starts_at: ago(3600), ends_at: ahead(3600), published: true, test_only: true, all_day: true }).select("id").single();
  if (error) throw error;
  huntId = hunt.id;
  await admin.from("hunt_keys").insert({ hunt_id: huntId, n: 1, riddle: "Where?", category: "general", trial_kind: "puzzle", area_lng: 3.39, area_lat: 6.50, area_radius_m: 1500, spot_lng: 3.39, spot_lat: 6.50, exact_m: 300 });
  await admin.from("hunt_players").insert({ hunt_id: huntId, user_id: id });
  const { data: drop, error: dErr } = await admin.from("hunt_drops").insert({ hunt_id: huntId, wonder: "master_key", kinds: ["algebra", "flags", "vowels"], lng: HOME.lng + 0.0001, lat: HOME.lat + 0.0001, place_name: "Test Road", announced_at: ago(150), lands_at: ago(30), ends_at: ahead(900), made_by: "admin" }).select("id").single();
  if (dErr) throw dErr;
  const jar = new Map();
  const c = createServerClient(url, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY, { cookies: {
    getAll: () => [...jar].map(([n, value]) => ({ name: n, value })),
    setAll: (list) => list.forEach(({ name: n, value }) => (value ? jar.set(n, value) : jar.delete(n))) } });
  await c.auth.signInWithPassword({ email, password });
  browser = await puppeteer.launch({ executablePath: "C:/Program Files/Google/Chrome/Application/chrome.exe", headless: true, protocolTimeout: 300000, args: ["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"] });
  const problems = [];
  const page = await (await browser.createBrowserContext()).newPage();
  const screen = (width, height) => page.emulate({ viewport: { deviceScaleFactor: 2, isMobile: true, hasTouch: true, width, height, isLandscape: width > height }, userAgent: ANDROID });
  await screen(844, 390);
  page.on("pageerror", (e) => problems.push(e.message));
  await page.setCookie(...[...jar].map(([n, value]) => ({ name: n, value, domain: "localhost", path: "/" })));
  await page.evaluateOnNewDocument((uid, h) => {
    // The dev server's "N" badge sits over the bottom-left key (players never see it)
    document.addEventListener("DOMContentLoaded", () => { const s = document.createElement("style"); s.textContent = "nextjs-portal{display:none!important}"; document.head.append(s); });
    try { localStorage.setItem(`loota:welcome:${uid}`, "1"); localStorage.setItem(`loota:riddle-seen:${h}`, "1"); localStorage.setItem(`loota:story:${h}:start`, "1"); } catch {}
  }, id, huntId);
  await page.goto(`http://localhost:3000/play?hunt=${huntId}`, { waitUntil: "domcontentloaded", timeout: 120000 });
  await until(page, () => !!document.querySelector("[data-drop-open-map]"), 90000);
  await page.evaluate(() => [...document.querySelectorAll("button")].find((b) => /^Skip/.test(b.textContent?.trim() ?? ""))?.click());
  await wait(1000);
  await page.evaluate(() => document.querySelector("[data-drop-open-map]")?.click());
  check("the drop's puzzles open", await until(page, () => !!document.querySelector('[data-riddle-stage="play"] [data-answer]') && !!document.querySelector("[data-game-keys]"), 60000));
  await wait(800);

  const run = async () => (await admin.from("drop_runs").select("kind, solution").eq("drop_id", drop.id).eq("user_id", id).single()).data;
  const stepNow = () => page.evaluate(() => Number(document.querySelector("[data-step]")?.getAttribute("data-step") ?? -1));
  /** Where everything is: all of it on the screen, the answer under the question, nothing to scroll. */
  const layout = () => page.evaluate(() => {
    const vh = window.innerHeight, vw = window.innerWidth;
    const box = (el) => { const b = el?.getBoundingClientRect(); return b && b.height ? { top: Math.round(b.top), bottom: Math.round(b.bottom), left: Math.round(b.left), right: Math.round(b.right) } : null; };
    const stage = document.querySelector("[data-riddle-stage]");
    const q = document.querySelector("[data-question]") ?? document.querySelector("[data-step] > div[class*='flex-col'] > div");
    const answer = box(document.querySelector("[data-answer]"));
    const keys = box(document.querySelector("[data-game-keys]"));
    const visibleKeys = [...document.querySelectorAll("[data-game-keys] [data-key]")].filter((k) => k.offsetParent !== null).map(box);
    const parts = { clock: box(document.querySelector("[data-riddle-left]")), question: box(q?.closest(".rounded-2xl") ?? q), answer, submit: box(document.querySelector("[data-submit]")), keys };
    const onScreen = Object.values(parts).every((b) => b && b.top >= 0 && b.bottom <= vh + 1 && b.left >= 0 && b.right <= vw + 1);
    return {
      vh, vw, parts, onScreen, scroll: stage ? stage.scrollHeight - stage.clientHeight : -1,
      under: !!(answer && parts.question && answer.top >= parts.question.bottom - 1),
      wide: answer ? answer.right - answer.left : 0,
      keysClear: !!(keys && parts.submit && answer && keys.top >= Math.max(answer.bottom, parts.submit.bottom) - 1),
      keyH: visibleKeys[0] ? visibleKeys[0].bottom - visibleKeys[0].top : 0, nKeys: visibleKeys.length,
      mode: document.querySelector("[data-game-keys]")?.getAttribute("data-game-keys"),
      inputmode: document.querySelector("[data-answer]")?.getAttribute("inputmode"),
    };
  });
  const fitCheck = (what, l, min = 0.45) =>
    check(`${what}: everything on the screen, the answer under the question and wide, the keys under it, nothing to scroll`,
      l.onScreen && l.under && l.wide >= l.vw * min && l.keysClear && l.scroll <= 1, JSON.stringify({ ...l, parts: undefined, p: Object.fromEntries(Object.entries(l.parts).map(([k, b]) => [k, b && `${b.top}-${b.bottom}`])) }));
  /** Taps the game's keys, as a finger does. */
  const tapKey = async (k) => {
    const at = await page.evaluate((key) => {
      const el = [...document.querySelectorAll(`[data-game-keys] [data-key="${CSS.escape(key)}"]`)].find((x) => x.offsetParent !== null);
      const b = el?.getBoundingClientRect();
      return b ? { x: b.left + b.width / 2, y: b.top + b.height / 2 } : null;
    }, k);
    if (!at) throw new Error(`no key ${k}`);
    await page.touchscreen.tap(at.x, at.y);
    await wait(60);
  };
  const tapWord = async (s) => { for (const ch of String(s).toUpperCase()) await tapKey(ch === " " ? " " : ch); };
  const value = () => page.evaluate(() => document.querySelector("[data-answer]")?.value ?? null);
  const send = async (right) => {
    const at = await stepNow();
    const label = await page.evaluate(() => document.querySelector("[data-riddle-stage]")?.getAttribute("aria-label") ?? "");
    await page.evaluate(() => document.querySelector("[data-submit]")?.click());
    await until(page, (was, r, lab) => (r ? Number(document.querySelector("[data-step]")?.getAttribute("data-step") ?? -1) !== was || (document.querySelector("[data-riddle-stage]")?.getAttribute("aria-label") ?? "") !== lab : !!document.querySelector("[data-step-wrong]")), 60000, at, right, label);
    await wait(500);
  };

  // 1. Maths, sideways
  let l = await layout();
  check("maths: the phone's keyboard stays shut (inputmode none)", l.inputmode === "none", l.inputmode);
  check("maths: the game's number keys, in one row", l.mode === "digits" && l.nKeys === 12, `${l.mode} ${l.nKeys} keys`);
  fitCheck("maths, 844×390", l);
  await page.screenshot({ path: `${OUT}/keys-maths-844x390.png` });
  let r = await run();
  await tapWord("12");
  await tapKey("back");
  await tapWord("3");
  check("tapping keys types, ⌫ deletes", (await value()) === "13", await value());
  await tapKey("back"); await tapKey("back");
  await tapWord(String(Number(r.solution[0]) + 1));
  await send(false);
  const said = await page.evaluate(() => document.querySelector("[data-answer]")?.getAttribute("placeholder") ?? "");
  check("a wrong answer: the box says so, the question stays", (await stepNow()) === 0 && /not right/.test(said), said);
  await page.screenshot({ path: `${OUT}/keys-maths-wrong.png` });
  // A smaller (iPhone-sized) sideways screen, then upright
  await screen(667, 320);
  await wait(800);
  fitCheck("maths, 667×320 (an iPhone sideways)", await layout());
  await page.screenshot({ path: `${OUT}/keys-maths-667x320.png` });
  await screen(390, 844);
  await wait(800);
  l = await layout();
  check("upright: the number pad (3 across)", l.mode === "digits" && l.nKeys === 12, `${l.nKeys}`);
  fitCheck("maths, upright 390×844", l);
  await page.screenshot({ path: `${OUT}/keys-maths-upright.png` });
  await screen(844, 390);
  await wait(800);
  for (let i = 0; i < r.solution.length; i++) {
    await tapWord(String(r.solution[i]).replace("-", "-"));
    await send(true);
  }
  check("maths solved with the game's keys: the flag comes", await until(page, () => /Puzzle 2 of 3/.test(document.querySelector("[data-riddle-stage]")?.getAttribute("aria-label") ?? "") && !!document.querySelector("[data-answer]"), 60000));
  await wait(800);

  // 2. A flag: letters and a space bar
  l = await layout();
  check("flag: letter keys with a space bar", l.mode === "name" && l.nKeys === 28, `${l.mode} ${l.nKeys} keys`);
  fitCheck("flag, 844×390", l);
  await page.screenshot({ path: `${OUT}/keys-flag-844x390.png` });
  await screen(667, 320);
  await wait(800);
  fitCheck("flag, 667×320 (an iPhone sideways)", await layout());
  await page.screenshot({ path: `${OUT}/keys-flag-667x320.png` });
  await screen(844, 390);
  await wait(800);
  r = await run();
  for (let i = 0; i < r.solution.length; i++) {
    const name = typeof r.solution[i] === "string" ? country.of(r.solution[i].toUpperCase()).normalize("NFD").replace(/[^A-Za-z ]/g, "") : String(r.solution[i]);
    await tapWord(name);
    if (i === 0) check("names type as Names (capital, then small letters)", (await value()) === name.split(" ").map((w) => w[0].toUpperCase() + w.slice(1).toLowerCase()).join(" "), `${await value()} for ${name}`);
    await send(true);
  }
  check("flags named with the game's keys: the vowels come", await until(page, () => /Puzzle 3 of 3/.test(document.querySelector("[data-riddle-stage]")?.getAttribute("aria-label") ?? "") && !!document.querySelector("[data-answer]"), 60000));
  await wait(800);

  // 3. Lost Vowels (owner, 22 Dec 2026): every letter key, none lit; only the gaps are typed; 3 hearts
  l = await layout();
  const lit = await page.evaluate(() => [...document.querySelectorAll('[data-game-keys] [data-key]')].filter((k) => k.className.includes("ring-gold")).map((k) => k.getAttribute("data-key")).join(""));
  check("vowels: the whole letter keyboard, nothing lit", l.mode === "vowels" && lit === "" && l.nKeys === 27, `${l.mode} lit "${lit}" ${l.nKeys} keys`);
  fitCheck("vowels, 844×390", l);
  r = await run();
  const gapsOf = (w) => w.toUpperCase().replace(/[^A-Z]/g, "").replace(/[^AEIOU]/g, "");
  const shownNow = () => page.evaluate(() => document.querySelector("[data-gap-show]")?.textContent ?? null);
  const hearts = () => page.evaluate(() => document.querySelector("[data-step-tight] [aria-label*='hearts']")?.getAttribute("aria-label") ?? "");
  check("vowels: 3 hearts", /^3 of 3 hearts/.test(await hearts()), await hearts());
  // A wrong word first: consonants in the gaps (any key may be typed), then one too many is ignored
  const first = r.solution[0];
  await tapWord("B".repeat(gapsOf(first).length + 1));
  check("vowels: only as many letters as gaps", (await value()) === "B".repeat(gapsOf(first).length), `${await value()}`);
  check("vowels: the word shows with the letters in its gaps", (await shownNow())?.replace(/[^A-Z]/g, "") === first.toUpperCase().replace(/[^A-Z]/g, "").replace(/[AEIOU]/g, "B"), `${await shownNow()} for ${first}`);
  await page.screenshot({ path: `${OUT}/keys-vowels-844x390.png` });
  await send(false);
  check("vowels: a wrong word costs a heart", /^2 of 3 hearts/.test(await hearts()), await hearts());
  const ph = await page.evaluate(() => document.querySelector("[data-answer]")?.getAttribute("placeholder") ?? "");
  check("vowels: the box says which word was wrong", ph.includes("is not right") && !(await shownNow()), `${ph}`);
  await tapKey(gapsOf(first)[0]);
  check("vowels: typing again shows the word", (await shownNow())?.replace(/[^A-Z_]/g, "").includes(gapsOf(first)[0]), `${await shownNow()}`);
  await tapKey("back");
  for (let i = 0; i < r.solution.length; i++) {
    await tapWord(gapsOf(r.solution[i]));
    await send(true);
  }
  const won = await until(page, () => !document.querySelector("[data-answer]") && !document.querySelector("[data-game-keys]"), 60000);
  const after = await page.evaluate(() => document.querySelector("[data-riddle-stage]")?.innerText.slice(0, 160).replace(/\n+/g, " | ") ?? "page closed");
  console.log("after the last answer:", after);
  const claimed = (await admin.from("hunt_drops").select("claimed_by").eq("id", drop.id).single()).data?.claimed_by === id;
  check("all three solved with the game's keys: the drop is won, the keyboard gone", won && claimed, `no keys ${won}, claimed ${claimed}`);

  // 4. Countries: several boxes on one page; the keys type into the one tapped
  await page.evaluate(() => [...document.querySelectorAll("button")].find((b) => b.textContent?.trim() === "OK")?.click());
  const { error: d2Err } = await admin.from("hunt_drops").insert({ hunt_id: huntId, wonder: "master_key", kinds: ["acronyms", "countries", "algebra"], lng: HOME.lng + 0.0001, lat: HOME.lat + 0.0001, place_name: "Test Road", announced_at: ago(20), lands_at: ago(10), ends_at: ahead(900), made_by: "admin" });
  if (d2Err) throw d2Err;
  await until(page, () => !!document.querySelector("[data-drop-open-map]"), 60000);
  await page.evaluate(() => document.querySelector("[data-drop-open-map]")?.click());
  // 4a. Acronyms (owner, 22 Dec 2026): the letters shown, the meaning typed with the letter keys and a space bar
  check("acronyms: the page opens with the game's keys", await until(page, () => !!document.querySelector("[data-answer]") && !!document.querySelector("[data-game-keys]"), 60000));
  await wait(800);
  l = await layout();
  check("acronyms: letter keys with a space bar", l.mode === "name" && l.nKeys === 28, `${l.mode} ${l.nKeys} keys`);
  fitCheck("acronyms, 844×390", l);
  await page.screenshot({ path: `${OUT}/keys-acronyms-844x390.png` });
  await screen(667, 320);
  await wait(800);
  fitCheck("acronyms, 667×320", await layout());
  await page.screenshot({ path: `${OUT}/keys-acronyms-667x320.png` });
  await screen(844, 390);
  await wait(800);
  {
    const ra = (await admin.from("drop_runs").select("kind, solution").in("drop_id", (await admin.from("hunt_drops").select("id").eq("hunt_id", huntId).is("claimed_by", null)).data.map((d) => d.id)).eq("user_id", id).single()).data;
    check("acronyms: the run is an acronyms puzzle", ra?.kind === "acronyms", ra?.kind);
    const shownA = await page.evaluate(() => document.querySelector("[data-question]")?.textContent ?? "");
    check("acronyms: the letters are shown, not the meaning", shownA.startsWith(ra.solution[0]) && !shownA.includes(acronymMeaning(ra.solution[0])), shownA);
    await tapWord("Wrong Words Here");
    await send(false);
    check("acronyms: a wrong meaning stays on the question", (await stepNow()) === 0);
    for (let i = 0; i < ra.solution.length; i++) {
      // Lower case, the small words left out: forgiven
      await tapWord(acronymMeaning(ra.solution[i]).replace(/'/g, "").split(" ").filter((w) => !/^(of|and|for|the)$/i.test(w)).join(" "));
      await send(true);
    }
  }
  check("countries: the page opens with the game's keys", await until(page, () => !!document.querySelector("[data-countries]") && !!document.querySelector("[data-game-keys]"), 60000));
  await wait(800);
  const boxesFit = async (what) => {
    // (measured again for up to 3 s: right after the screen turns, the page is still laying itself out)
    let f;
    for (let t = 0; t < 10; t++) {
    f = await page.evaluate(() => {
      const vh = window.innerHeight;
      const ins = [...document.querySelectorAll("[data-countries] input")].map((x) => x.getBoundingClientRect());
      const k = document.querySelector("[data-game-keys]").getBoundingClientRect();
      const btn = [...document.querySelectorAll("[data-countries] button")].pop()?.getBoundingClientRect();
      const stage = document.querySelector("[data-riddle-stage]");
      return { boxes: ins.length, lowest: Math.round(Math.max(...ins.map((b) => b.bottom), btn?.bottom ?? 0)), keysTop: Math.round(k.top), keysBottom: Math.round(k.bottom), vh, scroll: stage.scrollHeight - stage.clientHeight };
    });
    if (f.lowest <= f.keysTop + 1 && f.keysBottom <= f.vh + 1 && f.scroll <= 1) break;
    await wait(300);
    }
    check(`countries, ${what}: every box and Check above the keys, all on the screen`, f.lowest <= f.keysTop + 1 && f.keysBottom <= f.vh + 1 && f.scroll <= 1, JSON.stringify(f));
  };
  await boxesFit("844×390");
  check("countries: the first box has the cursor before anything is tapped", await page.evaluate(() => document.activeElement === document.querySelector("[data-countries] input")));
  await page.screenshot({ path: `${OUT}/keys-countries-844x390.png` });
  await screen(667, 320);
  await wait(800);
  await boxesFit("667×320 (an iPhone sideways)");
  await page.screenshot({ path: `${OUT}/keys-countries-667x320.png` });
  await screen(844, 390);
  await wait(800);
  const letter = await page.evaluate(() => /starting with ([A-Z])/.exec(document.querySelector("[data-countries]")?.textContent ?? "")?.[1] ?? "");
  const boxCount = await page.evaluate(() => document.querySelectorAll("[data-countries] input").length);
  const names = [];
  for (let a = 65; a < 91 && names.length < boxCount; a++) for (let b = 65; b < 91 && names.length < boxCount; b++) {
    const n = country.of(String.fromCharCode(a, b));
    if (n && n !== String.fromCharCode(a, b) && n[0] === letter && /^[A-Za-z ]+$/.test(n) && n.split(" ").length <= 2 && !names.includes(n)) names.push(n);
  }
  const tapBox = async (k) => { const b = await page.evaluate((i) => { const r = document.querySelectorAll("[data-countries] input")[i].getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; }, k); await page.touchscreen.tap(b.x, b.y); await wait(150); };
  await tapBox(1);
  await tapWord(names[0]);
  const second = await page.evaluate(() => [...document.querySelectorAll("[data-countries] input")].map((x) => x.value));
  check("countries: the keys type into the box tapped (the 2nd), not the 1st", second[1] === names[0] && !second[0], JSON.stringify(second));
  check("countries: the phone's keyboard stays shut in every box", await page.evaluate(() => [...document.querySelectorAll("[data-countries] input")].every((x) => x.getAttribute("inputmode") === "none")));

  check("no page errors", problems.length === 0, problems.join(" / "));
} catch (e) {
  fails++;
  console.log("ERROR", e);
} finally {
  await browser?.close();
  if (huntId) {
    await admin.from("hunts").update({ published: false }).eq("id", huntId);
    await admin.from("drop_runs").delete().in("drop_id", (await admin.from("hunt_drops").select("id").eq("hunt_id", huntId)).data?.map((d) => d.id) ?? []);
    await admin.from("hunt_drops").delete().eq("hunt_id", huntId);
    await admin.from("hunt_players").delete().eq("hunt_id", huntId);
    await admin.from("hunt_keys").delete().eq("hunt_id", huntId);
    await admin.from("hunts").delete().eq("id", huntId);
  }
  if (id) await admin.auth.admin.deleteUser(id);
  console.log(fails ? `${fails} failed` : "hunt and test player deleted; all passed");
  process.exit(fails ? 1 : 0);
}
