// The key's chest's puzzle, solved through its board as a hunter does (owner, 9 Nov 2026: "verify the questions in the
// key location actually have an asnwer. I solved one and it said all the answers are wrong, same happened with the
// english too yesterday"). The kind a box gets is dealt by the hunt, the key and the box, so each round makes a hunt
// whose key's chest has the kind wanted (at the 4th key: the hardest, as the owner's algebra; or the 1st), and a hunter
// who walks into the right house, up to the chest, and answers its puzzle on the board, tapping and typing the right
// answers (from the database), then "Check": it must open (the key). The algebra round first gets one answer wrong:
// "Not quite", and the other answers stay (they used to be wiped); that one put right, it opens. Each hunt and player is
// deleted. Since 21 Dec 2026 (owner: "push start button… one question at a time… it stays on the same question till they
// get it"): the box shows its start card first (PUSH TO START), and a puzzle of questions is answered one at a time,
// each checked by the server; a wrong one stays on its question. The hunts are test hunts, which only admins see, so the
// temporary player is an admin (and can't win prizes); both are deleted at the end.   [ONLY=algebra,grammar] node scripts/tests/box-puzzles-ui-browser-test.mjs
import { createRequire } from "node:module";
import { randomUUID } from "node:crypto";
import puppeteer from "puppeteer-core";
import { flagName } from "../../src/game/puzzles/flags.ts";
import { brandName } from "../../src/game/puzzles/brands.ts";
import { acronymMeaning } from "../../src/game/puzzles/acronyms.ts";
import { roomKind as dealKind, roomLevel } from "../../src/lib/house-rooms.ts";
const app = createRequire(new URL("../../package.json", import.meta.url));
const { createClient } = app("@supabase/supabase-js");
const { createServerClient } = app("@supabase/ssr");
process.loadEnvFile(new URL("../../.env.local", import.meta.url));
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const admin = createClient(url, process.env.SUPABASE_SECRET_KEY, { auth: { persistSession: false } });
const ago = (s) => new Date(Date.now() - s * 1000).toISOString();
let browser;
let fails = 0;
const check = (label, ok, extra = "") => { if (!ok) fails++; console.log(`${ok ? "PASS" : "FAIL"}  ${label}${extra ? `  (${extra})` : ""}`); };
const PLACE = { lng: 139.7005, lat: 35.6591 };
const HOUSE = { title: "Kumiko's corner by the station", style: "manor", items: {}, scene: { ground: "city", pieces: ["station", "dog-statue", "scramble", "screens"] }, rooms: [
  { id: "noodles", name: "The noodle stall", kind: "kitchen", role: "right" },
  { id: "fountain", name: "The wishing fountain", kind: "bathroom", role: "trap" },
  { id: "bikes", name: "The bicycle yard", kind: "storeroom", role: "trap", outdoor: true },
  { id: "manga", name: "The comic book stall", kind: "library", role: "safe" },
  { id: "garden", name: "The little garden", kind: "study", role: "safe", outdoor: true },
] };

// As src/lib/house-rooms.ts deals them (the game's own code: run with --import ./scripts/tests/ts-ext.mjs)
const roomKind = (hunt, key, room) => dealKind("", hunt, key, room);
/** A hunt id whose key's chest (box 1) at `key` has `kind`. */
function huntFor(kind, key) {
  for (;;) {
    const id = randomUUID();
    if (roomKind(id, key, 1) === kind) return id;
  }
}

const ROUNDS = [
  ["algebra", 4], ["grammar", 4], ["vowels", 4], ["sudoku", 4], ["countries", 4],
  ["grammar", 1], ["flags", 1], ["brands", 1], ["algebra", 1], ["acronyms", 1], ["acronyms", 4],
  ["pairs", 1], ["lanterns", 1], ["slide", 4], ["pairs", 4], ["lanterns", 4], // the boards of 26 Dec 2026 (flip cards and two more)
  ["grammar", 4, "out"], // two hearts (owner, 21 Dec 2026): a second miss fails the round, as a time-out does
].filter(([k]) => !process.env.ONLY || process.env.ONLY.split(",").includes(k));

const until = async (fn, ms = 20000) => { for (let t = 0; t < ms; t += 400) { const v = await fn(); if (v) return v; await wait(400); } return null; };

async function round(kind, key, mode = "") {
  const huntId = huntFor(kind, key);
  let uid = null;
  let context = null;
  try {
    const { error } = await admin.from("hunts").insert({ id: huntId, title: "Key chest puzzles UI test (automated)", prize: "none", winners: 1, starts_at: ago(3600), ends_at: new Date(Date.now() + 3600e3).toISOString(), published: true, test_only: true, all_day: true });
    if (error) throw error;
    // The keys before this one far away; this one here, its house
    for (let n = 1; n <= key + 1; n++) {
      const here = n === key;
      await admin.from("hunt_keys").insert({ hunt_id: huntId, n, riddle: "Where?", category: "general", trial_kind: "sentries", area_lng: PLACE.lng + (here ? 0 : 0.05 * n), area_lat: PLACE.lat, area_radius_m: 1500,
        spot_lng: PLACE.lng + (here ? 0 : 0.05 * n), spot_lat: PLACE.lat, exact_m: 120, house: HOUSE });
    }
    const email = `chestui-${kind}-${Date.now()}@example.com`, password = `T3st-${Math.random().toString(36).slice(2)}!`;
    const { data } = await admin.auth.admin.createUser({ email, password, email_confirm: true });
    uid = data.user.id;
    await admin.from("profiles").update({ home_lng: 139.69, home_lat: 35.66, home_set_at: new Date().toISOString(), coins: 500, torch: true, prize_eligible: false, is_admin: true }).eq("id", uid);
    await admin.from("player_positions").upsert({ user_id: uid, lng: PLACE.lng, lat: PLACE.lat, mode: "walk", energy: 100, updated_at: ago(30) });
    await admin.from("hunt_players").insert({ hunt_id: huntId, user_id: uid, keys_held: key - 1, guess_n: key, guess_name: "The place", guess_lng: PLACE.lng, guess_lat: PLACE.lat, leg_lng: PLACE.lng, leg_lat: PLACE.lat });
    const jar = new Map();
    const c = createServerClient(url, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY, { cookies: {
      getAll: () => [...jar].map(([n, value]) => ({ name: n, value })),
      setAll: (list) => list.forEach(({ name: n, value }) => (value ? jar.set(n, value) : jar.delete(n))) } });
    await c.auth.signInWithPassword({ email, password });
    context = await browser.createBrowserContext();
    const page = await context.newPage();
    // SIDEWAYS=1: a phone held sideways, as the game goes full screen on Android
    await page.setViewport(process.env.SIDEWAYS ? { width: 844, height: 390, deviceScaleFactor: 1, isMobile: true, hasTouch: true, isLandscape: true } : { width: 390, height: 844, deviceScaleFactor: 1, isMobile: true, hasTouch: true });
    const problems = [];
    page.on("pageerror", (e) => problems.push(e.message));
    await page.setCookie(...[...jar].map(([n, value]) => ({ name: n, value, domain: "localhost", path: "/" })));
    await page.evaluateOnNewDocument((hh, u) => { try { localStorage.setItem(`loota:riddle-seen:${hh}`, "1"); localStorage.setItem(`loota:welcome:${u}`, "1"); localStorage.setItem(`loota:story:${hh}:start`, "1"); } catch {} }, huntId, uid);
    await page.goto(`${process.env.BASE ?? "http://localhost:3000"}/play?hunt=${huntId}`, { waitUntil: "domcontentloaded", timeout: 120000 });
    const SCENE = '[aria-label="The key\'s place"]';
    const attr = (n) => page.evaluate((sel, k) => document.querySelector(sel)?.getAttribute(k), SCENE, n);
    const idle = () => until(async () => (await attr("data-busy")) === "false", 20000);
    const say = () => page.evaluate(() => document.querySelector("[data-house-say]")?.textContent ?? "");
    const tap = async (detail) => {
      await idle();
      await page.evaluate((d) => window.dispatchEvent(new CustomEvent("loota:house-tap", { detail: d })), detail);
      await wait(300);
    };
    await until(() => page.evaluate(() => { const b = [...document.querySelectorAll("button")].find((x) => /Explore the place/.test(x.textContent ?? "")); b?.click(); return !!b; }), 90000);
    await until(async () => (await attr("data-at")) != null, 30000);
    // Into the right house, up to the key's chest, and open it
    await tap({ tap: "room", id: "noodles" });
    await until(async () => /key's chest/.test(await say()), 30000);
    const chestAt = await until(async () => JSON.parse((await attr("data-boxes")) ?? "{}")["1"], 20000);
    if (!chestAt) return check(`${kind} at key ${key}: the key's chest is there`, false);
    await tap({ tap: "ground", x: chestAt.x, z: chestAt.z });
    await until(() => page.evaluate(() => !!document.querySelector('[data-action="box"]')), 20000);
    await page.keyboard.press("Enter");
    // The start card: the category and the time, the clock not yet running
    const card = await until(() => page.evaluate(() => document.querySelector("[data-riddle-start]") ? { category: document.querySelector("[data-riddle-category]")?.textContent, seconds: document.querySelector("[data-riddle-seconds]")?.textContent } : null), 20000);
    const before = await admin.from("house_room_puzzles").select("room").eq("user_id", uid).eq("hunt_id", huntId).eq("room", 1).maybeSingle();
    check(`${kind} at key ${key}: the box shows its start card first, and no clock has started`, !!card && !before.data, JSON.stringify(card));
    await page.click("[data-riddle-go]");
    const B = '[data-room-puzzle="1"]';
    const open = await until(() => page.evaluate((s) => !!document.querySelector(s), B), 20000);
    const { data: row } = await admin.from("house_room_puzzles").select("kind, puzzle, solution").eq("user_id", uid).eq("hunt_id", huntId).eq("room", 1).maybeSingle();
    const label = `${kind}${mode ? ` (${mode})` : ""} at key ${key} (level ${roomLevel(key)})`;
    if (!open || row?.kind !== kind) return check(`${label}: the key's chest's puzzle opens`, false, `opened ${!!open}, kind ${row?.kind}`);
    const sol = row.solution;
    await wait(600);
    const stepped = ["grammar", "flags", "brands", "algebra", "vowels", "acronyms"].includes(kind);
    const step = () => page.evaluate(() => Number(document.querySelector("[data-step]")?.getAttribute("data-step") ?? -1));
    /** One question of a puzzle of questions: tap the option, or type and send. */
    const answerOne = async (value) => {
      const at = await step();
      const hadWrong = await page.evaluate(() => !!document.querySelector("[data-step-wrong]"));
      if (kind === "grammar") await page.click(`[data-option="${value}"]`);
      else {
        // Flags and logos are typed (owner, 21 Dec 2026: "there should be no option"): the name, as a player types it
        // Lost Vowels: only the gaps are typed (owner, 22 Dec 2026); Acronyms: the meaning
        const typed = kind === "flags" && /^[a-z]{2}$/.test(String(value)) ? flagName(value) : kind === "brands" && typeof value === "string" && value !== "Atlantis" ? brandName(value) : kind === "vowels" ? String(value).toUpperCase().replace(/[^AEIOU]/g, "") : kind === "acronyms" && value !== "Atlantis" ? acronymMeaning(value) : value;
        await page.type("[data-answer]", String(typed));
        await page.keyboard.press("Enter");
      }
      // Waits for the server's reply (the next question, "not right", or the chest), not a fixed time: a slow database
      // makes the reply late, never lost
      await until(
        () =>
          page.evaluate(
            (s, was, had) =>
              !document.querySelector(s) ||
              (!had && !!document.querySelector("[data-step-wrong]")) ||
              Number(document.querySelector("[data-step]")?.getAttribute("data-step") ?? -1) !== was,
            B,
            at,
            hadWrong,
          ),
        15000,
      );
      await wait(300);
    };
    const putIn = async (answers) => {
      if (kind === "grammar" || kind === "flags" || kind === "brands") {
        await page.evaluate((s, picks) => [...document.querySelectorAll(`${s} [data-question]`)].forEach((q, i) => q.querySelectorAll("button")[picks[i]]?.click()), B, answers);
      } else if (kind === "algebra" || kind === "vowels" || kind === "countries") {
        const inputs = await page.$$(`${B} input`);
        for (let i = 0; i < inputs.length; i++) {
          // Emptied as a hunter would (to its end, then back over what's there), then typed
          const had = await inputs[i].evaluate((el) => el.value.length);
          await inputs[i].click();
          await page.keyboard.press("End");
          for (let k = 0; k < had; k++) await page.keyboard.press("Backspace");
          await inputs[i].type(String(answers[i]));
        }
      } else if (kind === "pairs" || kind === "lanterns" || kind === "slide") {
        // Tapped as a finger does; the board sends itself when it's done (no Check button)
        const attr = kind === "pairs" ? "data-card" : kind === "lanterns" ? "data-lantern" : "data-tile";
        const tapOn = async (v) => {
          const el = await page.$(`${B} [${attr}="${v}"]`);
          const box = await el?.boundingBox();
          if (!box) return check(`${kind}: ${attr} ${v} is on the board`, false);
          await page.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2);
          await wait(kind === "pairs" ? 160 : 110);
        };
        if (kind === "pairs") {
          // Two that don't match first: both turn up, then back over
          const cards = await page.evaluate((s) => document.querySelectorAll(`${s} [data-card]`).length, B);
          const [a, b] = [answers[0], answers[2]];
          await tapOn(a);
          await tapOn(b);
          const upNow = await page.evaluate((s, x, y) => [x, y].every((k) => document.querySelector(`${s} [data-card="${k}"]`)?.getAttribute("data-up") === "1"), B, a, b);
          await wait(1200);
          const downAfter = await page.evaluate((s, x, y) => [x, y].every((k) => !document.querySelector(`${s} [data-card="${k}"]`)?.getAttribute("data-up")), B, a, b);
          const missText = await page.evaluate((s) => document.querySelector(`${s} [role="status"]`)?.textContent ?? "", B);
          check(`${kind}: ${cards} cards; two that don't match turn up, then back over, and count as a miss`, upNow && downAfter && /1 missed/.test(missText), `up ${upNow}, down ${downAfter}, "${missText}"`);
        }
        if (kind === "lanterns") {
          // A tap and the same tap again: back as it was
          const lit = () => page.evaluate((s) => document.querySelectorAll(`${s} [data-on]`).length, B);
          const was = await lit();
          await tapOn(answers[0]);
          const mid = await lit();
          await tapOn(answers[0]);
          check(`${kind}: a tap switches the lantern and its neighbours; a second tap switches them back`, mid !== was && (await lit()) === was, `${was} → ${mid} → ${await lit()}`);
        }
        if (kind === "slide") {
          // A tile not beside the gap doesn't move
          const far = await page.evaluate((s) => {
            const gap = [...document.querySelectorAll(`${s} [data-tile], ${s} [aria-label="The gap"]`)].findIndex((e) => e.getAttribute("aria-label") === "The gap");
            const t = [...document.querySelectorAll(`${s} [data-tile]`)].find((e) => { const i = Number(e.getAttribute("data-at")); return Math.abs(Math.floor(i / 3) - Math.floor(gap / 3)) + Math.abs((i % 3) - (gap % 3)) > 1; });
            return t ? { t: t.getAttribute("data-tile"), at: t.getAttribute("data-at") } : null;
          }, B);
          if (far) {
            await tapOn(far.t);
            const still = await page.evaluate((s, t) => document.querySelector(`${s} [data-tile="${t}"]`)?.getAttribute("data-at"), B, far.t);
            check(`${kind}: a tile away from the gap stays put`, still === far.at, `tile ${far.t} at ${far.at} → ${still}`);
          }
        }
        if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/box-${kind}-${key}${process.env.SIDEWAYS ? "-sideways" : ""}-start.png` });
        for (const [i, v] of answers.entries()) {
          await tapOn(v);
          if (process.env.SHOTS && i === Math.floor(answers.length / 2)) await page.screenshot({ path: `${process.env.SHOTS}/box-${kind}-${key}${process.env.SIDEWAYS ? "-sideways" : ""}-mid.png` });
        }
      } else if (kind === "sudoku") {
        const empty = await page.evaluate((s) => [...document.querySelectorAll(`${s} [data-cell]`)].filter((b) => /empty$/.test(b.getAttribute("aria-label") ?? "")).map((b) => Number(b.getAttribute("data-cell"))), B);
        for (const i of empty) {
          await page.evaluate((s, k) => document.querySelector(`${s} [data-cell="${k}"]`)?.click(), B, i);
          await page.evaluate((s, d) => document.querySelector(`${s} [aria-label="Number ${d}"]`)?.click(), B, answers[i]);
        }
      } else if (kind === "adire") {
        // A tap dyes a square indigo, a second white (owner, 23 Dec 2026: "I click on the square but nothing is dyed")
        const before = await page.evaluate((s) => [...document.querySelectorAll(`${s} [data-cell]`)].filter((b) => !b.disabled).map((b) => Number(b.getAttribute("data-cell"))), B);
        if (!before.length) check("adire: some squares can be tapped", false, "every square is disabled");
        // What a finger at each square's middle lands on (something over the board would swallow the tap)
        const hits = await page.evaluate((s, cells) => cells.map((k) => {
          const b = document.querySelector(`${s} [data-cell="${k}"]`);
          const r = b.getBoundingClientRect();
          const at = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
          return { k, w: Math.round(r.width), on: b.contains(at), top: at ? `${at.tagName}.${String(at.className).slice(0, 60)}` : "nothing" };
        }), B, before);
        const blocked = hits.filter((h) => !h.on);
        check("adire: a finger on each square lands on that square", blocked.length === 0, blocked.length ? `${blocked.length}/${hits.length} covered, e.g. by ${blocked[0].top}` : `square ${hits[0]?.w}px`);
        for (const i of before) {
          const taps = answers[i] === 1 ? 1 : 2;
          for (let t = 0; t < taps; t++) {
            const box = await (await page.$(`${B} [data-cell="${i}"]`)).boundingBox();
            await page.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2);
            await wait(120);
          }
        }
        const dyed = await page.evaluate((s) => [...document.querySelectorAll(`${s} [data-cell]`)].filter((b) => /not dyed/.test(b.getAttribute("aria-label") ?? "")).length, B);
        check("adire: every tapped square took its dye", dyed === 0, `${dyed} squares still not dyed`);
      }
      await wait(400);
    };
    const pressCheck = () => page.evaluate((s) => { const b = [...document.querySelectorAll(`${s} button`)].find((x) => /Check.*✓/.test(x.textContent ?? "") && !x.disabled); b?.click(); return b ? b.textContent : [...document.querySelectorAll(`${s} button`)].find((x) => /check|named|filled/i.test(x.textContent ?? ""))?.textContent ?? "(no Check button)"; }, B);
    const outcome = () => until(async () => {
      const st = await page.evaluate((s) => ({ open: !!document.querySelector(s), note: document.querySelector("[data-riddle-stage]")?.innerText.match(/Not quite[^\n]*/)?.[0] ?? null }), B);
      if (st.note) return { right: false, note: st.note };
      if (!st.open) return { right: true, said: await say() };
      return null;
    }, 20000);
    const typed = () => page.evaluate((s) => [...document.querySelectorAll(`${s} input`)].map((i) => i.value), B);

    if (stepped) {
      // One at a time: question 1 wrong stays on question 1 (the server says so), then each right one brings the next
      if ((kind === "flags" || kind === "brands") && (await page.$("[data-option]"))) check(`${label}: no choice of answers to tap`, false, "options shown");
      const options = await page.evaluate(() => document.querySelectorAll("[data-option]").length);
      const wrongOne = kind === "flags" || kind === "brands" || kind === "acronyms" ? "Atlantis" : kind === "grammar" ? (Number(sol[0]) + 1) % Math.max(2, options) : kind === "algebra" ? Number(sol[0]) + 1 : String(sol[0]).replace(/[AEIOU]/, (c) => (c === "A" ? "E" : "A"));
      await answerOne(wrongOne);
      const said = await page.evaluate(() => document.querySelector("[data-step-wrong]")?.textContent ?? "");
      check(`${label}: question 1 wrong → stays on question 1 and says so`, (await step()) === 0 && /not right/i.test(said), said);
      if (kind === "grammar") {
        const hearts = await page.evaluate(() => document.querySelector("[data-hearts]")?.getAttribute("data-hearts"));
        check(`${label}: a miss breaks one of the two hearts`, hearts === "1" && /one heart left/i.test(said), `hearts ${hearts}`);
      }
      if (kind === "vowels") {
        const hearts = await page.evaluate(() => document.querySelector("[data-hearts]")?.getAttribute("data-hearts"));
        check(`${label}: a wrong word breaks one of the three hearts`, hearts === "2" && /2 hearts left/i.test(said), `hearts ${hearts}`);
      }
      if (mode === "out") {
        // Question 1 right, then a miss at question 2: no hearts left, the round fails and the hunter is thrown
        await answerOne(sol[0]);
        const n2 = await page.evaluate(() => document.querySelectorAll("[data-option]").length);
        await page.click(`[data-option="${(Number(sol[1]) + 1) % Math.max(2, n2)}"]`);
        const lost = await until(() => page.evaluate(() => !!document.querySelector("[data-step-out]")), 15000);
        check(`${label}: a second miss → "no hearts left"`, !!lost);
        const closed = await until(() => page.evaluate((s) => !document.querySelector(s), B), 15000);
        const thrown = await until(async () => {
          const { data } = await admin.from("house_room_puzzles").select("thrown_at, misses").eq("user_id", uid).eq("hunt_id", huntId).eq("room", 1).maybeSingle();
          return data?.thrown_at ? data : null;
        }, 20000);
        const said2 = await say();
        check(`${label}: the round fails as a time-out does (closed, thrown ~2 km)`, !!closed && !!thrown, `closed ${!!closed}, thrown ${!!thrown}, misses ${thrown?.misses}, said "${said2.slice(0, 70)}"`);
        check(`${label}: no page errors`, problems.length === 0, problems.join(" / "));
        return;
      }
      let k = 0;
      for (; k < sol.length; k++) {
        if ((await step()) !== k) break;
        await answerOne(sol[k]);
      }
      const end = await outcome();
      check(`${label}: each right answer brings the next, the last opens the chest`, k === sol.length && !!end?.right, end ? (end.right ? end.said.slice(0, 60) : end.note) : `stuck at question ${(await step()) + 1}`);
    } else {
      await putIn(sol);
      const pressed = await pressCheck();
      const end = await outcome();
      check(`${label}: answered right on its board → the chest opens`, !!end?.right, end ? (end.right ? end.said.slice(0, 60) : `${end.note}; answers ${JSON.stringify(sol).slice(0, 80)}`) : `no answer from the chest; the button said "${pressed}"`);
    }
    check(`${label}: no page errors`, problems.length === 0, problems.join(" / "));
  } finally {
    await context?.close().catch(() => {});
    await admin.from("hunts").update({ published: false }).eq("id", huntId); // hidden at once, whatever the deletes do
    await admin.from("house_room_puzzles").delete().eq("hunt_id", huntId);
    await admin.from("trial_attempts").delete().eq("hunt_id", huntId);
    await admin.from("hunt_events").delete().eq("hunt_id", huntId);
    await admin.from("hunt_players").delete().eq("hunt_id", huntId);
    await admin.from("hunt_keys").delete().eq("hunt_id", huntId);
    await admin.from("hunts").delete().eq("id", huntId);
    if (uid) {
      await admin.from("hunter_scenes").delete().eq("user_id", uid);
      const { error } = await admin.auth.admin.deleteUser(uid);
      if (error) console.log(`(couldn't delete test player ${uid}: ${error.message})`);
    }
  }
}

try {
  browser = await puppeteer.launch({ executablePath: "C:/Program Files/Google/Chrome/Application/chrome.exe", headless: true, protocolTimeout: 300000, args: ["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"] });
  for (const [kind, key, mode] of ROUNDS) {
    try {
      await round(kind, key, mode);
    } catch (e) {
      fails++;
      console.log(`ERROR in ${kind} at key ${key}:`, e.message);
    }
  }
} finally {
  await browser?.close();
  console.log(`hunts and test players deleted; ${fails ? `${fails} FAILED` : "all passed"}`);
  process.exit(fails ? 1 : 0);
}
