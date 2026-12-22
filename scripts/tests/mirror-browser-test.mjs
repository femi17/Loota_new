// The Mirror of Many on a phone (owner, 22 Dec 2026): its card with both copies, sending one (Send, a tap on the map,
// then how it travels), a rival hearing the copy on the live channel where it walks, becoming a copy, and the end's
// "which of you stays?". Two throwaway admin players (not prize-eligible) in a test-only "(automated)" hunt that started
// an hour ago; everything is deleted afterwards. Needs `npm run dev`.
//   SHOTS=<folder> node scripts/tests/mirror-browser-test.mjs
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
const NL = String.fromCharCode(10);
const ago = (s) => new Date(Date.now() - s * 1000).toISOString();
const metres = (a, b) => {
  const k = Math.PI / 180, dLat = (b.lat - a.lat) * k, dLng = (b.lng - a.lng) * k;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * k) * Math.cos(b.lat * k) * Math.sin(dLng / 2) ** 2;
  return 2 * 6371000 * Math.asin(Math.sqrt(h));
};
const ids = [];
let huntId = null;
let browser;
let fails = 0;
const LOCKED = { guess_n: 1, guess_name: "Test answer", guess_lng: 0, guess_lat: 0 };
const check = (label, ok, extra = "") => {
  if (!ok) fails++;
  console.log(`${ok ? "PASS" : "FAIL"}  ${label}${extra ? `  (${extra})` : ""}`);
};
const yaba = { lng: 3.3787, lat: 6.5186 };
async function player(tag, at) {
  const email = `mirror-b-${tag}-${Date.now()}@example.com`, password = `T3st-${Math.random().toString(36).slice(2)}!`;
  const { data, error } = await admin.auth.admin.createUser({ email, password, email_confirm: true });
  if (error) throw error;
  const id = data.user.id;
  ids.push(id);
  await admin.from("profiles").update({ username: `${tag}_${Date.now() % 1000}`, home_lng: 3.3615, home_lat: 6.5005, home_set_at: new Date().toISOString(), prize_eligible: false, is_admin: true }).eq("id", id);
  await admin.from("player_positions").upsert({ user_id: id, lng: at.lng, lat: at.lat, mode: "walk", energy: 90, updated_at: ago(30) });
  return { id, email, password };
}
const copies = async (id) => (await admin.from("mirror_copies").select("n, mode, path_m, until, shattered_at, ended_at, energy_used, state").eq("user_id", id).order("n")).data;
const posOf = async (id) => (await admin.from("player_positions").select("lng, lat, mode, energy").eq("user_id", id).single()).data;

try {
  const me = await player("Mirror", yaba);
  const rival = await player("Rival", { lng: yaba.lng + 0.003, lat: yaba.lat });
  await admin.from("player_vehicles").insert({ user_id: me.id, kind: "bicycle", lng: yaba.lng, lat: yaba.lat, fuel: 100 });
  const { data: hunt, error } = await admin
    .from("hunts")
    .insert({ title: "Mirror browser test (automated)", prize: "none", winners: 1, starts_at: ago(3600), ends_at: new Date(Date.now() + 2 * 3600e3).toISOString(), published: true, test_only: true, all_day: true, questions_per_trial: 2, seconds_per_question: 15 })
    .select("id")
    .single();
  if (error) throw error;
  huntId = hunt.id;
  await admin.from("hunt_keys").insert({ hunt_id: huntId, n: 1, riddle: "The test riddle 1", category: "general", area_lng: 3.39, area_lat: 6.56, area_radius_m: 300, spot_lng: 3.39, spot_lat: 6.56 });
  await admin.from("hunt_players").insert([{ hunt_id: huntId, user_id: me.id, ...LOCKED }, { hunt_id: huntId, user_id: rival.id, ...LOCKED }]);

  const jar = new Map();
  const c = createServerClient(url, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY, {
    cookies: {
      getAll: () => [...jar].map(([n, value]) => ({ name: n, value })),
      setAll: (list) => list.forEach(({ name: n, value }) => (value ? jar.set(n, value) : jar.delete(n))),
    },
  });
  await c.auth.signInWithPassword({ email: me.email, password: me.password });
  const rc = createClient(url, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY, { auth: { persistSession: false } });
  await rc.auth.signInWithPassword({ email: rival.email, password: rival.password });

  // The Mirror, broken before the page opens
  const { data: w } = await admin.from("player_wonders").insert({ user_id: me.id, wonder: "mirror_of_many" }).select("id").single();
  const { data: used } = await c.rpc("use_wonder", { p_wonder: w.id, p_lng: yaba.lng, p_lat: yaba.lat });
  check("the Mirror breaks", used?.ok === true, JSON.stringify(used));

  browser = await puppeteer.launch({ executablePath: "C:/Program Files/Google/Chrome/Application/chrome.exe", headless: true, protocolTimeout: 300000, args: ["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"] });
  const problems = [];
  const page = await browser.newPage();
  await page.setViewport({ width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  page.on("pageerror", (e) => problems.push(e.message));
  await page.setCookie(...[...jar].map(([n, value]) => ({ name: n, value, domain: "localhost", path: "/" })));
  const text = (sel) => page.evaluate((s, nl) => document.querySelector(s)?.innerText.split(nl).join(" | ") ?? null, sel, NL);
  // A real tap where the button is drawn (not a click in code: that would miss a layer letting taps through to the map)
  const click = async (sel) => {
    const el = await page.$(sel);
    if (!el || (await el.evaluate((b) => b.disabled))) return false;
    await el.click();
    return true;
  };
  const shot = (name) => page.screenshot({ path: `${OUT}/mirror-${name}.png` });
  /** A tap on the map itself, `dy` px above the middle (where the hunter stands). */
  const tapMap = async (dx, dy) => {
    const box = await page.evaluate(() => { const r = document.querySelector("canvas.maplibregl-canvas")?.getBoundingClientRect(); return r && { x: r.x + r.width / 2, y: r.y + r.height / 2 }; });
    await page.mouse.click(box.x + dx, box.y + dy);
  };

  await page.evaluateOnNewDocument((h) => localStorage.setItem(`loota:riddle-seen:${h}`, "1"), huntId); // (a returning player: no opening card)
  await page.goto(`http://localhost:3000/play?hunt=${huntId}`, { waitUntil: "domcontentloaded", timeout: 120000 });
  await wait(22000);
  // The hunt's opening scene and scroll (a first visit): skipped, as a player would
  for (let i = 0; i < 4; i++) {
    await page.evaluate(() => [...document.querySelectorAll("button")].find((b) => /^(Skip|Close|Start hunting|Let's go)/.test(b.textContent?.trim() ?? ""))?.click());
    await wait(1500);
  }
  await shot("0-map");

  // ---- Only a chip over the map, with the Mirror's clock
  const chipText = await text("[data-mirror-chip]");
  check("only a small chip with the clock over the map", /🪞[\s|]*(29|30):\d\d/.test(chipText ?? "") && !(await page.$("[data-mirror-ask]")) && !(await page.$("[data-mirror-list]")), chipText);
  await shot("1-chip");

  // ---- A place entered (a tap on the map): who goes? Copy 1, on foot
  const e0 = (await posOf(me.id)).energy;
  await tapMap(70, 260); // (below the hunter: above are the cards)
  await wait(800);
  const ask = await text("[data-mirror-ask]");
  const askTitle = await page.evaluate(() => document.querySelector("[data-mirror-ask]")?.closest(".max-w-sm")?.querySelector("p")?.textContent);
  check("a tap on the map asks who goes, with both copies", /Copy 1/.test(ask ?? "") && /Copy 2/.test(ask) && /Go myself/.test(ask) && /Who goes to the marked spot/.test(askTitle ?? ""), `${askTitle} | ${ask}`);
  await click('[data-mirror-copy="1"]');
  await wait(5000);
  const modes = await page.evaluate(() => [...document.querySelectorAll("[data-mirror-mode]")].map((b) => `${b.dataset.mirrorMode}:${b.disabled ? "off" : "on"}`));
  check("…Copy 1 picked: four icons, walk and the bicycle on, motorbike and car not theirs", modes.join(",") === "walk:on,bicycle:on,motorbike:off,car:off", modes.join(","));
  const askNote = await text("[data-mirror-ask]");
  check("…it says a copy pays as it goes, rests, and buys fuel from your coins", /as it goes/.test(askNote ?? "") && /rests when tired/.test(askNote) && /coins/.test(askNote) && !/needs/.test(askNote), askNote);
  await shot("2-ask");
  await click('[data-mirror-mode="walk"]');
  await wait(5000);
  let cs = await copies(me.id);
  check("Copy 1 is on its way, on foot", cs[0].mode === "walk" && cs[0].path_m > 20, JSON.stringify(cs[0]));
  check("…the window closed", !(await page.$("[data-mirror-ask]")));
  const e1 = (await posOf(me.id)).energy;
  check("…nothing paid up front", e1 > e0 - 0.5, `${e0} → ${e1}`);
  await wait(7000); // (the phone asks again every 10 s: the server works out what it walked)
  cs = await copies(me.id);
  check("…it pays the hunter's energy as it walks", cs[0].energy_used > 0.5, String(cs[0].energy_used));

  // ---- Copy 2 on the bicycle; then for Copy 1 the bicycle is with the other copy
  await tapMap(-120, 200);
  await wait(800);
  await click('[data-mirror-copy="2"]');
  await wait(5000);
  await click('[data-mirror-mode="bicycle"]');
  await wait(5000);
  cs = await copies(me.id);
  check("Copy 2 rides off on the bicycle", cs[1].mode === "bicycle" && cs[1].path_m > 20, JSON.stringify(cs[1]));
  await tapMap(100, 150);
  await wait(800);
  await click('[data-mirror-copy="1"]');
  await wait(5000);
  const bikeLabel = await page.evaluate(() => document.querySelector('[data-mirror-mode="bicycle"]')?.getAttribute("aria-label"));
  check("…for Copy 1 the bicycle is with the other copy", bikeLabel === "Bicycle: with your other copy", bikeLabel);
  await click("[data-mirror-close]");
  await wait(500);
  check("…× closes it", !(await page.$("[data-mirror-ask]")));

  // ---- Go myself: the window closes and no copy is sent
  await tapMap(60, 220);
  await wait(800);
  await click("[data-mirror-myself]");
  await wait(4000);
  check("Go myself: the window closes", !(await page.$("[data-mirror-ask]")));
  const after = await copies(me.id);
  check("…and no copy was sent", Math.abs(after[0].path_m - cs[0].path_m) < 1);

  // ---- A rival hears Copy 1 on the live channel of the area it walks in
  const { data: st } = await c.rpc("mirror_state");
  const c1 = st.copies.find((x) => x.n === 1);
  const heard = [];
  const chans = [];
  for (let dx = -1; dx <= 1; dx++)
    for (let dy = -1; dy <= 1; dy++) {
      const key = `${Math.floor(c1.lng / 0.02) + dx}_${Math.floor(c1.lat / 0.02) + dy}`;
      const ch = rc.channel(`hunters:${key}`, { config: { private: true, broadcast: { self: false } } });
      ch.on("broadcast", { event: "pos" }, ({ payload }) => heard.push(payload));
      ch.subscribe();
      chans.push(ch);
    }
  await wait(12000);
  const h1 = heard.filter((u) => u.id === `${me.id}:m1`).at(-1);
  check("a rival hears Copy 1, as the hunter", !!h1 && h1.name?.startsWith("Mirror_"), JSON.stringify(heard.map((u) => u.id)));
  const { data: st2 } = await c.rpc("mirror_state");
  const now1 = st2.copies.find((x) => x.n === 1);
  check("…where the server has it", !!h1 && metres(h1, now1) < 60, h1 ? `${Math.round(metres(h1, now1))} m` : "");
  check("…and the hunter too", heard.some((u) => u.id === me.id));
  for (const ch of chans) await rc.removeChannel(ch);
  await shot("4-sent");
  // Sideways (Android phones play sideways): the chip, and the who-goes window, fit
  await page.setViewport({ width: 844, height: 390, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  await wait(2500);
  await shot("4b-landscape");
  await tapMap(150, 60);
  await wait(800);
  await click('[data-mirror-copy="1"]');
  await wait(5000);
  const fits = await page.evaluate(() => { const r = document.querySelector("[data-mirror-ask]")?.closest(".max-w-sm")?.getBoundingClientRect(); const m = document.querySelector("[data-mirror-myself]")?.getBoundingClientRect(); const box = document.querySelector("[data-mirror-ask]")?.closest(".max-w-sm"); return r && m && box ? r.top >= 0 && r.bottom <= innerHeight && m.bottom <= innerHeight && box.scrollHeight <= box.clientHeight + 1 : null; });
  await shot("4c-landscape-ask");
  check("sideways: the who-goes window and its icons fit the screen", fits === true, String(fits));
  await click("[data-mirror-close]");
  await page.setViewport({ width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  await wait(2500);

  // ---- Across town: Copy 1 stands at Ikeja station; a spot in Yaba offers a bus and a train (Red Line), and a tap sends it
  const { data: before } = await admin.from("mirror_copies").select("path, path_m, gone_m, leg_end_m, mode, state, note, departed_at, settled_at").eq("user_id", me.id).eq("n", 1).single();
  const ikeja = { lng: 3.3373455, lat: 6.5919092 };
  const atIkeja = new Date().toISOString();
  await admin.from("mirror_copies").update({ path: [[ikeja.lng, ikeja.lat]], path_m: 0, gone_m: 0, leg_end_m: 0, mode: "walk", state: "go", note: null, departed_at: atIkeja, settled_at: atIkeja }).eq("user_id", me.id).eq("n", 1);
  await wait(11000);
  await tapMap(70, 260);
  await wait(800);
  await click('[data-mirror-copy="1"]');
  let rides = [];
  for (let i = 0; i < 20 && rides.length < 2; i++) {
    await wait(1000);
    rides = await page.evaluate(() => [...document.querySelectorAll("[data-mirror-trip]")].map((b) => `${b.dataset.mirrorTrip}|${b.textContent}`));
  }
  const trainBtn = rides.find((r) => r.startsWith("train|")) ?? "";
  check("a spot 10 km from Copy 1: a bus and a train (Ikeja → Yaba, Red Line) with the fare, no flight", rides.some((r) => /^bus\|.*Bus: Ikeja/u.test(r)) && /Train: Ikeja → (Yaba|Mobolaji)/.test(trainBtn) && /Lagos Red Line/.test(trainBtn) && /🎫 \d+ coins/u.test(trainBtn) && !rides.some((r) => r.startsWith("plane")), rides.join(" / "));
  await shot("4d-bus-train");
  await click('[data-mirror-trip="train"]');
  await wait(6000);
  const { data: byTrain } = await admin.from("mirror_copies").select("plan").eq("user_id", me.id).eq("n", 1).single();
  check("…tapped: Copy 1 goes for the train (Red Line), then walks on", byTrain?.plan?.map((l) => `${l.k}:${l.mode ?? ""}`).join(",") === "checkin:train,ride:train,walk:", JSON.stringify(byTrain?.plan?.map((l) => [l.k, l.mode])));
  check("…the window closed", !(await page.$("[data-mirror-ask]")));

  // ---- Far away: Copy 1 stands in Abuja; a spot in Lagos offers a flight (✈️ ABV → LOS), and a tap sends it
  const abuja = { lng: 7.4951, lat: 9.0579 };
  const nowIso = new Date().toISOString();
  await admin.from("mirror_copies").update({ path: [[abuja.lng, abuja.lat]], path_m: 0, gone_m: 0, leg_end_m: 0, mode: "walk", state: "go", state_until: null, note: null, plan: null, ride_mps: null, departed_at: nowIso, settled_at: nowIso }).eq("user_id", me.id).eq("n", 1);
  await wait(11000); // (the phone's next word from the server)
  await tapMap(70, 260);
  await wait(800);
  await click('[data-mirror-copy="1"]');
  let flyText = null;
  for (let i = 0; i < 20 && !flyText; i++) {
    await wait(1000);
    flyText = await text("[data-mirror-fly]");
  }
  check("a spot 500 km from Copy 1: it offers a flight, Abuja → Lagos, with the fare", /Fly ABV → LOS/.test(flyText ?? "") && /🎫 \d+ coins/u.test(flyText), flyText);
  await shot("4d-fly");
  await click("[data-mirror-fly]");
  await wait(6000);
  const { data: flown } = await admin.from("mirror_copies").select("plan, mode, path_m, state").eq("user_id", me.id).eq("n", 1).single();
  check("…tapped: Copy 1 heads for Abuja airport, then check-in, flight and walk", flown?.plan?.length === 3 && flown.plan.map((l) => `${l.k}:${l.mode ?? ""}`).join(",") === "checkin:plane,ride:plane,walk:" && flown.path_m > 1000, JSON.stringify({ ...flown, plan: flown?.plan?.map((l) => l.k) }));
  check("…the window closed", !(await page.$("[data-mirror-ask]")));
  // (back where it was, for the rest of the test)
  const back = new Date().toISOString();
  const lastAt = before.path[before.path.length - 1];
  await admin.from("mirror_copies").update({ path: [lastAt], path_m: 0, gone_m: 0, leg_end_m: 0, mode: "walk", state: "go", note: null, plan: null, departed_at: back, settled_at: back }).eq("user_id", me.id).eq("n", 1);
  await wait(11000);

  // ---- Become Copy 1: from the chip's window
  const meWas = await posOf(me.id);
  const { data: st3 } = await c.rpc("mirror_state");
  const c1b = st3.copies.find((x) => x.n === 1);
  await click("[data-mirror-chip]");
  await wait(600);
  check("the chip opens the copies, each with Become", (await page.$$("[data-mirror-list] [data-mirror-become]")).length === 2);
  const listText = await text("[data-mirror-list]");
  const walked = Number(/Copy 1[^🛣]*🛣\s*(\d+) m travelled/u.exec(listText ?? "")?.[1] ?? 0);
  check("…each showing how far it has travelled", walked > 20 && /Copy 2[\s\S]*travelled/.test(listText), listText);
  await shot("5a-list");
  await click('[data-mirror-become="1"]');
  await wait(5000);
  const meNow = await posOf(me.id);
  check("Become: the hunter is where Copy 1 was", metres(meNow, c1b) < 60 && metres(meNow, meWas) > 20, `${Math.round(metres(meNow, c1b))} m from it, ${Math.round(metres(meNow, meWas))} m moved`);
  const { data: st4 } = await c.rpc("mirror_state");
  check("…and Copy 1 stands where the hunter was", metres(st4.copies.find((x) => x.n === 1), meWas) < 25);
  await shot("5-became");

  // ---- The end: the bodies apart, so it asks which stays
  const soon = new Date(Date.now() + 12000).toISOString();
  await admin.from("mirror_copies").update({ until: soon }).eq("user_id", me.id);
  await admin.from("wonder_events").update({ ends_at: soon }).eq("hunt_id", huntId).eq("wonder", "mirror_of_many");
  await wait(30000);
  const ending = await text("[data-mirror-ending]");
  check("the Mirror breaks: which of you stays?", /Which of you stays/.test(ending ?? "") && /Stay as you are/.test(ending) && /Become Copy 2/.test(ending), ending);
  await shot("6-ending");
  const { data: st5 } = await c.rpc("mirror_state");
  const c2 = st5.copies.find((x) => x.n === 2);
  await click('[data-mirror-keep="2"]');
  await wait(5000);
  const meEnd = await posOf(me.id);
  check("kept Copy 2: the hunter is there, on the bicycle", metres(meEnd, c2) < 30 && meEnd.mode === "bicycle", `${Math.round(metres(meEnd, c2))} m, ${meEnd.mode}`);
  check("…the chip and question gone", !(await page.$("[data-mirror-chip]")) && !(await page.$("[data-mirror-ending]")));
  cs = await copies(me.id);
  check("…the copies ended", cs.every((x) => x.ended_at));
  await shot("7-kept");
  check("no page errors", problems.length === 0, problems.join(" / "));
} catch (e) {
  fails++;
  console.log("ERROR", e.message);
} finally {
  await browser?.close();
  if (huntId) {
    await admin.from("wonder_events").delete().eq("hunt_id", huntId);
    await admin.from("hunts").delete().eq("id", huntId);
  }
  for (const id of ids) {
    await admin.from("mirror_copies").delete().eq("user_id", id);
    await admin.from("player_vehicles").delete().eq("user_id", id);
    const { error } = await admin.auth.admin.deleteUser(id);
    if (error) console.log("couldn't delete test player", id, error.message);
  }
  const { count } = await admin.from("hunts").select("id", { count: "exact", head: true }).ilike("title", "%(automated)%");
  console.log(`cleaned up (automated hunts left: ${count})`);
  console.log(fails ? `${fails} FAILED` : "ALL PASS");
  process.exit(fails ? 1 : 0);
}
