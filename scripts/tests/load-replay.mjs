// Load test, step 2 (owner, 22 Dec 2026: 60 players before the Christmas hunt): plays back one real player's recorded
// questions (load-record.mjs) as N players at once, each signed in as their own test player, a little apart around Yaba,
// in a test_only hunt ("(automated)", hidden, no emails). Each opens the game (the recording's first 30 s, once), then
// keeps playing (the rest, round and round). Players join in waves (20, 40, 60 by default) to show where it bends.
// Every 30 s: questions a second, answer times (median, 95th, slowest), failures, and the database machine's own
// numbers (swapping, disk reads, free memory, load). It stops early if the server is failing (a tenth of the questions
// failing, the 95th answer time over 8 s, or the machine not answering). 22 Dec 2026: 60 players on the free (0.5 GB)
// database brought it down for ~10 minutes; run it only with the owner's yes. Everything made is deleted afterwards.
// Run: REC=<file.json> N=60 WAVES=20,40,60 WAVE_S=120 HOLD_S=240 node scripts/tests/load-replay.mjs
import { createRequire } from "node:module";
import { readFileSync, writeFileSync } from "node:fs";
const app = createRequire(new URL("../../package.json", import.meta.url));
const { createClient } = app("@supabase/supabase-js");
process.loadEnvFile(new URL("../../.env.local", import.meta.url));
const REC = process.env.REC ?? `${(await import("node:os")).tmpdir()}/loota-load-rec.json`;
const N = +(process.env.N ?? 60);
const WAVES = (process.env.WAVES ?? "20,40,60").split(",").map(Number).filter((w) => w <= N);
const WAVE_S = +(process.env.WAVE_S ?? 120); // between waves
const HOLD_S = +(process.env.HOLD_S ?? 240); // at the last wave
const OUT = process.env.OUT ?? REC.replace(/\.json$/, "-result.json");
const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const pub = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
const admin = createClient(url, process.env.SUPABASE_SECRET_KEY, { auth: { persistSession: false } });
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const ago = (s) => new Date(Date.now() - s * 1000).toISOString();
const rec = JSON.parse(readFileSync(REC, "utf8"));
// The game's own server routes ask the database too, as the player: /api/world/nearby (every ~15 s: take_quota,
// world_nearby, their position) and /api/hunt/story (every ~46 s: the hunt's story, their chapters). Added as those
// same questions, at the recorded rates.
const J = { "content-type": "application/json" };
for (let t = 5000; t < rec.seconds * 1000; t += 15500) {
  rec.reqs.push({ t, method: "POST", path: "/rest/v1/rpc/take_quota", body: JSON.stringify({ p_kind: "nearby" }), headers: J, status: 200 });
  rec.reqs.push({ t: t + 50, method: "POST", path: "/rest/v1/rpc/world_nearby", body: "{}", headers: J, status: 200 });
  rec.reqs.push({ t: t + 400, method: "GET", path: `/rest/v1/player_positions?select=lng,lat&user_id=eq.${rec.recorder}`, body: null, headers: {}, status: 200 });
}
for (let t = 3000; t < rec.seconds * 1000; t += 46000) {
  rec.reqs.push({ t, method: "GET", path: `/rest/v1/hunts?select=story,story_status,published,starts_at&id=eq.${rec.huntId}`, body: null, headers: {}, status: 200, server: true });
  rec.reqs.push({ t: t + 60, method: "GET", path: `/rest/v1/hunt_players?select=keys_held,finished_at,story_chapters&hunt_id=eq.${rec.huntId}&user_id=eq.${rec.recorder}`, body: null, headers: {}, status: 200, server: true });
}
rec.reqs.sort((a, b) => a.t - b.t);
const OPEN_S = 30;
const opening = rec.reqs.filter((r) => r.t < OPEN_S * 1000);
const playing = rec.reqs.filter((r) => r.t >= OPEN_S * 1000);
const loopMs = Math.max(1000, rec.seconds * 1000 - OPEN_S * 1000);
const LOCKED = { guess_n: 1, guess_name: "Test answer", guess_lng: 0, guess_lat: 0 };
const ids = [];
let huntId = null;
let stop = false;
process.on("SIGINT", () => { stop = true; });

// ---- the database machine's numbers (swapping, disk, memory, load)
const ref = new URL(url).hostname.split(".")[0];
async function machine() {
  try {
    const res = await fetch(`https://${ref}.supabase.co/customer/v1/privileged/metrics`, { signal: AbortSignal.timeout(8000), headers: { Authorization: "Basic " + Buffer.from(`service_role:${process.env.SUPABASE_SECRET_KEY}`).toString("base64") } });
    const m = {};
    for (const l of (await res.text()).split("\n")) {
      const r = l.match(/^(node_vmstat_pswpin|node_vmstat_pswpout|node_disk_read_bytes_total|node_disk_reads_completed_total|node_memory_MemAvailable_bytes|node_memory_SwapFree_bytes|node_load1|node_time_seconds|pg_stat_database_num_backends)(\{[^}]*\})? (\S+)$/);
      if (!r) continue;
      if (r[2]?.includes("device=") && !r[2].includes('device="nvme0n1"')) continue;
      m[r[1]] = +r[3];
    }
    return m;
  } catch { return null; }
}

// ---- one player's copy of a recorded question: their id, their hunt, their spot
const shiftNum = (k, v, d) => (typeof v === "number" && /lng$/i.test(k) ? v + d.lng : typeof v === "number" && /lat$/i.test(k) ? v + d.lat : v);
function shiftJson(o, d) {
  if (Array.isArray(o)) return o.map((x) => shiftJson(x, d));
  if (o && typeof o === "object") return Object.fromEntries(Object.entries(o).map(([k, v]) => [k, typeof v === "object" ? shiftJson(v, d) : shiftNum(k, v, d)]));
  return o;
}
function personal(r, p) {
  let path = r.path.split(rec.recorder).join(p.id);
  if (rec.huntId) path = path.split(rec.huntId).join(huntId);
  path = path.replace(/(lng|lat)=(gte|lte|gt|lt|eq)\.(-?[0-9.]+)/g, (_, k, op, n) => `${k}=${op}.${+n + p.d[k]}`);
  let body = r.body;
  if (body) {
    body = body.split(rec.recorder).join(p.id);
    if (rec.huntId) body = body.split(rec.huntId).join(huntId);
    try { body = JSON.stringify(shiftJson(JSON.parse(body), p.d)); } catch {}
  }
  return { path, body };
}

// ---- what happened, in 30 s windows
let t0 = Date.now(); // (set again when the players start)
const win = () => Math.floor((Date.now() - t0) / 30000);
const stats = []; // [window] = { n, ms: [], fail5, fail4, timeouts, bytes, players }
const S = (w) => (stats[w] ??= { n: 0, ms: [], fail5: 0, fail4: 0, timeouts: 0, bytes: 0, players: 0, names: {} });
let active = 0;
const failNames = {};

async function ask(p, r) {
  const { path, body } = personal(r, p);
  const w = win();
  const s = S(w);
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), 20000);
  const t = Date.now();
  const name = r.path.match(/^\/rest\/v1\/(?:rpc\/)?([a-z_0-9]+)/)?.[1] ?? "?";
  try {
    const res = await fetch(url + path, { method: r.method, body: r.method === "GET" || r.method === "HEAD" ? undefined : body, headers: r.server ? { ...r.headers, apikey: process.env.SUPABASE_SECRET_KEY } : { ...r.headers, apikey: pub, Authorization: `Bearer ${p.token}` }, signal: ctl.signal });
    const buf = await res.arrayBuffer();
    s.n++; s.ms.push(Date.now() - t); s.bytes += buf.byteLength;
    if (res.status >= 500) { s.fail5++; failNames[`${res.status} ${name}`] = (failNames[`${res.status} ${name}`] ?? 0) + 1; }
    else if (res.status >= 400 && !(r.status >= 400)) { s.fail4++; failNames[`${res.status} ${name}`] = (failNames[`${res.status} ${name}`] ?? 0) + 1; }
  } catch (e) {
    s.n++; s.ms.push(Date.now() - t); s.timeouts++;
    failNames[`timeout ${name}`] = (failNames[`timeout ${name}`] ?? 0) + 1;
  } finally { clearTimeout(timer); }
}

// One player: the opening once, then the playing part round and round (each question at its recorded moment, and one
// at a time only where the game itself waits: the questions are sent as the recording sent them, overlapping)
async function play(p, until) {
  active++;
  const start = Date.now();
  const pending = [];
  for (const r of opening) {
    if (stop) break;
    const due = start + r.t - Date.now();
    if (due > 0) await wait(due);
    pending.push(ask(p, r));
  }
  let lap = 0;
  const lapStart = () => start + OPEN_S * 1000 + lap * loopMs;
  while (!stop && Date.now() < until) {
    for (const r of playing) {
      if (stop || Date.now() >= until) break;
      const due = lapStart() + (r.t - OPEN_S * 1000) - Date.now();
      if (due > 0) await wait(due);
      pending.push(ask(p, r));
      if (pending.length > 200) await Promise.all(pending.splice(0, 100));
    }
    lap++;
  }
  await Promise.all(pending);
  active--;
}

const pct = (a, q) => { if (!a.length) return 0; const s = [...a].sort((x, y) => x - y); return s[Math.min(s.length - 1, Math.floor(s.length * q))]; };

try {
  console.log(`recording: ${rec.reqs.length} questions in ${rec.seconds.toFixed(0)} s (${(rec.reqs.length * 60 / rec.seconds).toFixed(0)}/min); opening ${opening.length}, then ${playing.length} every ${(loopMs / 1000).toFixed(0)} s`);
  // The hunt and the players
  const { data: hunt, error: hErr } = await admin.from("hunts")
    .insert({ title: "Load test (automated)", prize: "none", winners: 1, starts_at: ago(3600), ends_at: new Date(Date.now() + 2 * 3600e3).toISOString(), published: true, test_only: true, all_day: true, questions_per_trial: 2, seconds_per_question: 15 })
    .select("id").single();
  if (hErr) throw hErr;
  huntId = hunt.id;
  const spots = [[3.39, 6.56], [3.37, 6.53], [3.40, 6.50], [3.35, 6.52], [3.38, 6.48]];
  await admin.from("hunt_keys").insert(spots.map(([lng, lat], i) => ({ hunt_id: huntId, n: i + 1, riddle: `Test riddle ${i + 1}`, category: "general", area_lng: lng, area_lat: lat, area_radius_m: 300, spot_lng: lng, spot_lat: lat })));
  const players = [];
  const stamp = Date.now();
  for (let i = 0; i < N; i++) {
    const email = `load-${stamp}-${i}@example.com`, password = `T3st-${Math.random().toString(36).slice(2)}!`;
    const { data, error } = await admin.auth.admin.createUser({ email, password, email_confirm: true });
    if (error) throw error;
    const id = data.user.id;
    ids.push(id);
    const d = { lng: (Math.random() - 0.5) * 0.05, lat: (Math.random() - 0.5) * 0.05 }; // within ~2.5 km of the recording
    await admin.from("profiles").update({ username: `load_${i}_${stamp % 1000}`, home_lng: rec.home.lng + d.lng, home_lat: rec.home.lat + d.lat, home_set_at: new Date().toISOString(), is_admin: true, prize_eligible: false }).eq("id", id);
    await admin.from("player_positions").upsert({ user_id: id, lng: rec.home.lng + d.lng, lat: rec.home.lat + d.lat, mode: "walk", energy: 90, updated_at: ago(30) });
    await admin.from("road_events").insert({ user_id: id, kind: "traveller", npc: "Probe", resolved_at: new Date(Date.now() + 3600e3).toISOString(), created_at: new Date(Date.now() + 3600e3).toISOString() });
    await admin.from("hunt_players").insert({ hunt_id: huntId, user_id: id, ...LOCKED });
    players.push({ id, email, password, d });
  }
  console.log(`${N} test players made and joined`);
  // Signed in (slowly if the sign-in limit says so)
  for (const p of players) {
    for (let a = 0; ; a++) {
      const c = createClient(url, pub, { auth: { persistSession: false } });
      const { data, error } = await c.auth.signInWithPassword({ email: p.email, password: p.password });
      if (!error) { p.token = data.session.access_token; break; }
      if (a > 12) throw new Error(`sign-in: ${error.message}`);
      console.log(`  sign-in ${p.email.split("@")[0]}: ${error.message}; waiting 30 s`);
      await wait(30000);
    }
  }
  console.log(`${N} signed in; starting`);
  t0 = Date.now();

  // Waves
  const before = await machine();
  let last = before;
  const endAt = Date.now() + (WAVES.length - 1) * WAVE_S * 1000 + HOLD_S * 1000;
  const runs = [];
  const sampler = (async () => {
    let w = 0;
    while (!stop && Date.now() < endAt + 5000) {
      await wait(30000 - ((Date.now() - t0) % 30000));
      const s = stats[w] ?? S(w);
      const m = await machine();
      const dt = m && last ? m.node_time_seconds - last.node_time_seconds : 0;
      const rate = (k) => (dt > 0 && Number.isFinite(m[k]) && Number.isFinite(last[k]) ? ((m[k] - last[k]) / dt).toFixed(0) : "?");
      s.players = active;
      s.machine = m && { swapIn: rate("node_vmstat_pswpin"), swapOut: rate("node_vmstat_pswpout"), readsPerS: rate("node_disk_reads_completed_total"), readMBs: dt > 0 && Number.isFinite(m.node_disk_read_bytes_total) && Number.isFinite(last.node_disk_read_bytes_total) ? +((m.node_disk_read_bytes_total - last.node_disk_read_bytes_total) / dt / 1048576).toFixed(1) : "?", freeMB: Math.round(m.node_memory_MemAvailable_bytes / 1048576), swapUsedMB: null, load: m.node_load1, backends: m.pg_stat_database_num_backends };
      if (m && Number.isFinite(m.node_vmstat_pswpin) && Number.isFinite(m.node_disk_reads_completed_total)) last = m;
      const fails = s.fail5 + s.timeouts;
      console.log(`${String(w * 30 + 30).padStart(4)} s  players ${String(active).padStart(2)}  ${(s.n / 30).toFixed(1).padStart(5)} q/s  median ${String(pct(s.ms, 0.5)).padStart(5)} ms  p95 ${String(pct(s.ms, 0.95)).padStart(5)} ms  max ${String(Math.max(0, ...s.ms)).padStart(5)} ms  fail ${fails} (+${s.fail4} 4xx)  ${(s.bytes / 1024 / 30).toFixed(0)} KB/s | swap in ${s.machine?.swapIn ?? "?"}/s, disk ${s.machine?.readsPerS ?? "?"} reads/s ${s.machine?.readMBs ?? "?"} MB/s, free ${s.machine?.freeMB ?? "?"} MB, load ${s.machine?.load ?? "?"}, backends ${s.machine?.backends ?? "?"}`);
      if ((s.n > 50 && (fails / s.n > 0.1 || pct(s.ms, 0.95) > 8000)) || (w > 0 && !m)) { console.log("STOPPING EARLY: the server is failing"); stop = true; }
      w++;
    }
  })();
  let started = 0;
  for (let k = 0; k < WAVES.length && !stop; k++) {
    const target = WAVES[k];
    const fresh = players.slice(started, target);
    // they open the game within 20 s of each other (a hunt's opening rush)
    fresh.forEach((p, i) => runs.push((async () => { await wait(Math.random() * 20000); await play(p, endAt); })()));
    started = target;
    if (k < WAVES.length - 1) { const next = Date.now() + WAVE_S * 1000; while (!stop && Date.now() < next) await wait(500); }
  }
  await Promise.all(runs);
  stop = true;
  await sampler;
  const all = stats.flatMap((s) => s?.ms ?? []);
  const total = stats.reduce((a, s) => a + (s?.n ?? 0), 0);
  const failed = stats.reduce((a, s) => a + (s ? s.fail5 + s.timeouts : 0), 0);
  const bytes = stats.reduce((a, s) => a + (s?.bytes ?? 0), 0);
  console.log(`\ntotal ${total} questions, ${failed} failed (5xx or no answer in 20 s), median ${pct(all, 0.5)} ms, p95 ${pct(all, 0.95)} ms; ${(bytes / 1048576).toFixed(1)} MB of answers`);
  console.log("failures by question:", JSON.stringify(Object.fromEntries(Object.entries(failNames).sort((a, b) => b[1] - a[1]).slice(0, 15))));
  writeFileSync(OUT, JSON.stringify({ N, WAVES, WAVE_S, HOLD_S, windows: stats.map((s, i) => s && { t: (i + 1) * 30, players: s.players, n: s.n, qps: +(s.n / 30).toFixed(1), median: pct(s.ms, 0.5), p95: pct(s.ms, 0.95), max: Math.max(0, ...s.ms), fail5: s.fail5, fail4: s.fail4, timeouts: s.timeouts, kbps: +(s.bytes / 1024 / 30).toFixed(1), machine: s.machine }), failNames, total, failed }, null, 1));
  console.log(`saved ${OUT}`);
} catch (e) {
  console.log("ERROR", e.message);
} finally {
  stop = true;
  if (huntId) await admin.from("hunts").delete().eq("id", huntId);
  let gone = 0;
  for (const id of ids) { const { error } = await admin.auth.admin.deleteUser(id); if (error) console.log("delete user:", error.message); else gone++; }
  const { count } = await admin.from("hunts").select("id", { count: "exact", head: true }).ilike("title", "%(automated)%");
  console.log(`cleaned up: ${gone}/${ids.length} test players deleted (automated hunts left: ${count})`);
}
