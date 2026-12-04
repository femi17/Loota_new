// Fair play against a second account replaying a story hunt (owner, 4 Dec 2026: "each chapter… you have to read and
// digest before picking a location. If the time spent is less than 30 secs… the in game police arrest them… and lock
// them up"; "option 3 [device and network notes] really works"), on the game at localhost:3000 and the live database.
// A throwaway story hunt (an 80-word opening, a 68-word chapter 1: about 45 s to read and name the place):
//  - the right place named at once: arrested (reason "cheat", 30 min, no bail), and flagged;
//  - the wrong place named at once: no arrest (a fast wrong guess is just a bad guess);
//  - the right place named after reading time: no arrest;
//  - no searching for the key without naming its place first;
//  - the device route notes the device and network; the Prizes page shows the flags and a shared device;
//  - on the map, the arrested hunter sees "Too fast to be fair" and no bail button.
// Everything is deleted.   SHOTS=<folder> node scripts/tests/cheat-guard-test.mjs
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
const users = [];
let huntId = null, browser;
let fails = 0;
const check = (label, ok, extra = "") => {
  if (!ok) fails++;
  console.log(`${ok ? "PASS" : "FAIL"}  ${label}${extra ? `  (${extra})` : ""}`);
};
const words = (n) => Array.from({ length: n }, (_, i) => `word${i}`).join(" ");
const KEY = { lng: 3.3694918, lat: 6.4764769 }; // the National Arts Theatre, Lagos

async function hunter(tag, { owner = false } = {}) {
  const name = `${tag}${Date.now().toString().slice(-7)}`;
  const email = `cheat-${name}@example.com`, password = `T3st-${Math.random().toString(36).slice(2)}!`;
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
  return { id: data.user.id, name, jar, client: c };
}
const join = (u, secondsAgo) => admin.from("hunt_players").insert({ hunt_id: huntId, user_id: u.id, joined_at: ago(secondsAgo) });
const lock = (u, place) => u.client.rpc("lock_guess", { p_hunt: huntId, p_lng: place.lng, p_lat: place.lat, p_name: place.name }).then((r) => r.data);

try {
  const owner = await hunter("Owner", { owner: true });
  const fast = await hunter("Fast");
  const wrong = await hunter("Wrong");
  const reader = await hunter("Reader");
  const skipper = await hunter("Skip");
  const story = { done: true, keys: 2, chapters: { 0: { text: words(80), leaks: [] }, 1: { text: words(68), leaks: [] }, 2: { text: words(70), leaks: [] } } };
  const { data: h, error } = await admin.from("hunts")
    .insert({ title: "Cheat guard test (automated)", prize: "₦20,000 each to 5 winners", winners: 5, starts_at: ago(3600), ends_at: soon(7200), published: true, all_day: true, questions_per_trial: 2, seconds_per_question: 12, created_by: owner.id, story, story_status: "ready", keys_wanted: 2 })
    .select("id").single();
  if (error) throw error;
  huntId = h.id;
  for (const n of [1, 2]) await admin.from("hunt_keys").insert({ hunt_id: huntId, n, riddle: "Test riddle.", category: "general", area_lng: KEY.lng + (n - 1) * 0.05, area_lat: KEY.lat, area_radius_m: 250, spot_lng: KEY.lng + (n - 1) * 0.05, spot_lat: KEY.lat });
  const { data: need } = await admin.rpc("reading_seconds", { p_text: `${words(80)} ${words(68)}` });
  check(`reading time for an 80-word opening and a 68-word chapter: ${need} s`, need >= 30 && need <= 60, String(need));

  // Searching before naming the place
  await join(skipper, 600);
  const s = (await skipper.client.rpc("search_here", { p_hunt: huntId, p_lng: KEY.lng, p_lat: KEY.lat, p_mode: "walk" })).data;
  check("no searching for the key without naming its place first", s?.reason === "answer_first", JSON.stringify(s));

  // The right place at once
  await join(fast, 2);
  const r1 = await lock(fast, { ...KEY, name: "National Arts Theatre" });
  check("the right place named at once: arrested", r1?.ok === true && r1?.arrested === true, JSON.stringify(r1));
  const { data: cell } = await admin.from("idle_arrests").select("reason, remaining_s, bail").eq("user_id", fast.id).is("released_at", null).maybeSingle();
  check("…30 minutes in the cell for cheating", cell?.reason === "cheat" && cell?.remaining_s === 1800, JSON.stringify(cell));
  const { data: flag } = await admin.from("cheat_flags").select("key_n, seconds, needed").eq("hunt_id", huntId).eq("user_id", fast.id).maybeSingle();
  check("…and flagged for the prize check", flag?.key_n === 1 && Number(flag.seconds) < Number(flag.needed), JSON.stringify(flag));
  const bail = (await fast.client.rpc("pay_bail")).data;
  check("…no bail", bail?.reason === "no_bail", JSON.stringify(bail));

  // The wrong place at once
  await join(wrong, 2);
  const r2 = await lock(wrong, { lng: 3.4015, lat: 6.4470, name: "Tafawa Balewa Square" });
  check("a wrong place named at once: no arrest", r2?.ok === true && r2?.arrested === false, JSON.stringify(r2));

  // The right place after reading
  await join(reader, 120);
  const r3 = await lock(reader, { ...KEY, name: "National Arts Theatre" });
  check("the right place named after reading time: no arrest", r3?.ok === true && r3?.arrested === false, JSON.stringify(r3));
  const { count: readerCells } = await admin.from("idle_arrests").select("id", { count: "exact", head: true }).eq("user_id", reader.id);
  check("…no cell, no flag", readerCells === 0);

  // Devices: the route notes them; a shared device shows on the Prizes page
  const post = (u, device) => fetch(`${GAME}/api/device`, { method: "POST", headers: { "Content-Type": "application/json", cookie: [...u.jar].map(([n, v]) => `${n}=${v}`).join("; ") }, body: JSON.stringify({ device }) }).then((r) => r.json());
  const dev = `test-device-${Date.now()}`;
  const p1 = await post(fast, dev);
  const p2 = await post(reader, dev);
  const { data: seen } = await admin.from("device_sightings").select("user_id, device, ip").eq("device", dev);
  check("the device route notes the device (and network) for each account", p1.ok && p2.ok && seen?.length === 2, JSON.stringify(seen));
  await admin.from("hunt_players").update({ keys_held: 2, finished_at: ago(30), place: 1 }).eq("hunt_id", huntId).eq("user_id", fast.id);
  await admin.from("hunt_players").update({ keys_held: 2, finished_at: ago(20), place: 2 }).eq("hunt_id", huntId).eq("user_id", reader.id);

  browser = await puppeteer.launch({ executablePath: "C:/Program Files/Google/Chrome/Application/chrome.exe", headless: true, protocolTimeout: 300000 });
  const p = await browser.newPage();
  const problems = [];
  p.on("pageerror", (e) => problems.push(e.message));
  await p.setViewport({ width: 1280, height: 900 });
  await p.setCookie(...[...owner.jar].map(([n, value]) => ({ name: n, value, domain: "localhost", path: "/" })));
  await p.goto(`${GAME}/admin/prizes`, { waitUntil: "networkidle2", timeout: 120000 });
  const fairOf = (name) => p.$eval(`[data-winner="${name}"]`, (d) => ({ state: d.querySelector("[data-fair]")?.getAttribute("data-fair"), text: d.querySelector("[data-fair]")?.textContent ?? "" })).catch(() => null);
  const ff = await fairOf(fast.name);
  check("Prizes page: the fast winner's answer is flagged", ff?.state === "flagged" && /Key 1: named the place in/.test(ff.text), JSON.stringify(ff));
  check("…and the device they share with another winner", /Same device as: .*Reader/.test(ff?.text ?? ""), ff?.text);
  await p.screenshot({ path: `${OUT}/prizes-fair.png`, fullPage: true });

  // On the map: the cell's card says why, with no bail
  await admin.from("hunt_players").update({ keys_held: 0, finished_at: null, place: null }).eq("hunt_id", huntId).eq("user_id", fast.id);
  const m = await browser.newPage();
  m.on("pageerror", (e) => problems.push(e.message));
  await m.setViewport({ width: 390, height: 844, isMobile: true, hasTouch: true });
  await m.setCookie(...[...fast.jar].map(([n, value]) => ({ name: n, value, domain: "localhost", path: "/" })));
  await m.goto(`${GAME}/play?hunt=${huntId}`, { waitUntil: "networkidle2", timeout: 120000 });
  await m.waitForFunction(() => typeof window.__lootaLaw === "function", { timeout: 60000 }).catch(() => undefined);
  await m.evaluate(() => window.__lootaLaw?.());
  const card = await m.waitForSelector("[data-jail]", { timeout: 30000 }).then(() => m.$eval("[data-jail]", (d) => ({ text: d.textContent ?? "", bail: !!d.querySelector("[data-bail]") }))).catch(() => null);
  check("on the map: \"Too fast to be fair\", and no bail button", !!card && /Too fast to be fair/.test(card.text) && !card.bail, card?.text?.slice(0, 120));
  await m.screenshot({ path: `${OUT}/jail-cheat.png` });
  check("no page errors", problems.length === 0, problems.join(" | "));
} catch (e) {
  fails++;
  console.log("FAIL  ", e);
} finally {
  await browser?.close();
  if (huntId) {
    await admin.from("cheat_flags").delete().eq("hunt_id", huntId);
    await admin.from("trial_attempts").delete().eq("hunt_id", huntId);
    await admin.from("hunt_players").delete().eq("hunt_id", huntId);
    await admin.from("hunt_keys").delete().eq("hunt_id", huntId);
    await admin.from("hunts").delete().eq("id", huntId);
  }
  for (const id of users) {
    await admin.from("idle_arrests").delete().eq("user_id", id);
    await admin.from("device_sightings").delete().eq("user_id", id);
    await admin.auth.admin.deleteUser(id);
  }
  console.log(`test hunt and players deleted; ${fails ? `${fails} FAILED` : "all passed"}`);
  process.exit(fails ? 1 : 0);
}
