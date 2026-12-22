// The Mirror of Many, remade (owner, 22 Dec 2026): you and two copies for 30 minutes; send them anywhere along a road
// (walking, or on your own vehicles, from your energy and fuel); a vehicle with a copy can't be ridden; others see the
// copies as you; a duel on a copy shatters it; become a copy; when it ends, keep the body you choose.
// Two throwaway admin players (not prize-eligible) in a test-only "(automated)" hunt that started an hour ago (no
// reminder emails: test-only hunts are skipped, and it has already started). Everything is deleted afterwards.
//   node scripts/tests/mirror-api-test.mjs
import { createRequire } from "node:module";
const app = createRequire(new URL("../../package.json", import.meta.url));
const { createClient } = app("@supabase/supabase-js");
process.loadEnvFile(new URL("../../.env.local", import.meta.url));
const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const admin = createClient(url, process.env.SUPABASE_SECRET_KEY, { auth: { persistSession: false } });
const ids = [];
let huntId = null;
let fails = 0;
const check = (label, ok, extra = "") => {
  if (!ok) fails++;
  console.log(`${ok ? "PASS" : "FAIL"}  ${label}${extra ? `  (${extra})` : ""}`);
};
const ago = (s) => new Date(Date.now() - s * 1000).toISOString();
const metres = (a, b) => {
  const k = Math.PI / 180, dLat = (b.lat - a.lat) * k, dLng = (b.lng - a.lng) * k;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * k) * Math.cos(b.lat * k) * Math.sin(dLng / 2) ** 2;
  return 2 * 6371000 * Math.asin(Math.sqrt(h));
};
const yaba = { lng: 3.3787, lat: 6.5186 };
const east = (m, from = yaba) => ({ lng: from.lng + m / (111320 * Math.cos((from.lat * Math.PI) / 180)), lat: from.lat });
const north = (m, from = yaba) => ({ lng: from.lng, lat: from.lat + m / 110574 });
const WALK = (5 / 3.6) * 12; // m/s, as base_speed('walk')
const WALK_E = 0.35 / WALK; // energy a metre

async function player(tag, at) {
  const email = `mirror-${tag}-${Date.now()}@example.com`, password = `T3st-${Math.random().toString(36).slice(2)}!`;
  const { data, error } = await admin.auth.admin.createUser({ email, password, email_confirm: true });
  if (error) throw error;
  const id = data.user.id;
  ids.push(id);
  await admin.from("profiles").update({ home_lng: 3.35, home_lat: 6.6, home_set_at: new Date().toISOString(), prize_eligible: false, is_admin: true }).eq("id", id);
  await admin.from("player_positions").upsert({ user_id: id, lng: at.lng, lat: at.lat, mode: "walk", energy: 50, updated_at: ago(60) }); // (under the cap: what's given back shows)
  const c = createClient(url, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY, { auth: { persistSession: false } });
  await c.auth.signInWithPassword({ email, password });
  const rpc = async (fn, args) => {
    const { data: d, error: e } = await c.rpc(fn, args);
    if (e) throw new Error(`${fn}: ${e.message}`);
    return d;
  };
  return { id, rpc };
}
const posOf = async (p) => (await admin.from("player_positions").select("lng, lat, energy, mode").eq("user_id", p.id).single()).data;

try {
  const A = await player("a", yaba); // the Mirror's holder
  const B = await player("b", east(2000)); // another hunter
  const { error: vErr } = await admin.from("player_vehicles").insert([
    { user_id: A.id, kind: "bicycle", lng: yaba.lng, lat: yaba.lat, fuel: 100 },
    { user_id: A.id, kind: "motorbike", lng: yaba.lng, lat: yaba.lat, fuel: 50 },
  ]);
  if (vErr) throw vErr;

  const { data: hunt, error: huntErr } = await admin
    .from("hunts")
    .insert({ title: "Mirror of Many test (automated)", prize: "none", winners: 1, starts_at: ago(3600), ends_at: new Date(Date.now() + 2 * 3600e3).toISOString(), published: true, test_only: true, all_day: true, questions_per_trial: 2, seconds_per_question: 15 })
    .select("id")
    .single();
  if (huntErr) throw huntErr;
  huntId = hunt.id;
  const spots = [north(3000), north(5000)];
  const { error: keysErr } = await admin.from("hunt_keys").insert(spots.map((s, i) => ({ hunt_id: huntId, n: i + 1, riddle: `Test riddle ${i + 1}`, category: "general", area_lng: s.lng, area_lat: s.lat, area_radius_m: 300, spot_lng: s.lng, spot_lat: s.lat })));
  if (keysErr) throw keysErr;
  for (const p of [A, B]) await p.rpc("join_hunt", { p_hunt: huntId });
  await admin.from("hunt_players").update({ keys_held: 1, last_key_at: ago(3600) }).eq("hunt_id", huntId).eq("user_id", A.id); // A holds Key 1

  // ---- Breaking the Mirror
  check("no Mirror yet", (await A.rpc("mirror_state"))?.active === false);
  const { data: w } = await admin.from("player_wonders").insert({ user_id: A.id, wonder: "mirror_of_many" }).select("id").single();
  const used = await A.rpc("use_wonder", { p_wonder: w.id, p_lng: yaba.lng, p_lat: yaba.lat });
  check("the Mirror breaks", used?.ok === true, JSON.stringify(used));
  let st = await A.rpc("mirror_state");
  const mins = (Date.parse(st.until) - Date.parse(st.now)) / 60000;
  check("it lasts 30 minutes", st.active && mins > 29.5 && mins <= 30.01, mins.toFixed(2));
  check("two copies, standing where A is", st.copies?.length === 2 && st.copies.every((c) => metres(c, yaba) < 2 && c.mode === "walk" && !c.shattered), JSON.stringify(st.copies?.map((c) => [c.n, c.mode])));
  check("A's vehicles listed, both free", st.vehicles?.length === 2 && st.vehicles.every((v) => v.why === null), JSON.stringify(st.vehicles));
  const { data: ev } = await admin.from("wonder_events").select("ends_at").eq("hunt_id", huntId).eq("wonder", "mirror_of_many").single();
  check("the news's clock ends with it", Math.abs(Date.parse(ev.ends_at) - Date.parse(st.until)) < 2000);

  // ---- Sending a copy on foot: its energy comes out of A's
  const e0 = (await posOf(A)).energy;
  const way1 = [[yaba.lng, yaba.lat], [east(150).lng, east(150).lat], [east(300).lng, east(300).lat]];
  const s1 = await A.rpc("mirror_send", { p_n: 1, p_path: way1, p_mode: "walk" });
  const want1 = 300 * WALK_E;
  check("Copy 1 sent 300 m on foot", s1?.ok && Math.abs(s1.pathM - 300) < 3 && Math.abs(s1.seconds - 300 / WALK) <= 1 && s1.reaches, JSON.stringify(s1));
  check("…A pays its energy", Math.abs(e0 - s1.energy - want1) < 0.3, `${e0} → ${s1.energy}, want −${want1.toFixed(1)}`);

  // ---- On A's bicycle: then A can't ride it, nor can the other copy take it
  const way2 = [[yaba.lng, yaba.lat], [north(400).lng, north(400).lat]];
  const s2 = await A.rpc("mirror_send", { p_n: 2, p_path: way2, p_mode: "bicycle" });
  check("Copy 2 sent on A's bicycle", s2?.ok && s2.mode === "bicycle", JSON.stringify(s2));
  const ride = await A.rpc("start_vehicle", { p_kind: "bicycle", p_lng: yaba.lng, p_lat: yaba.lat, p_rent: false });
  check("A can't ride the bicycle Copy 2 has", ride?.ok === false && ride.reason === "with_copy", JSON.stringify(ride));
  const s1b = await A.rpc("mirror_send", { p_n: 1, p_path: [[yaba.lng, yaba.lat], [east(500).lng, east(500).lat]], p_mode: "bicycle" });
  check("…nor can Copy 1 take it", s1b?.ok === false && s1b.reason === "with_copy", JSON.stringify(s1b));
  st = await A.rpc("mirror_state");
  check("the state says so", st.vehicles.find((v) => v.kind === "bicycle")?.why === "with_copy");

  // ---- Too far from where the copy is
  const far = await A.rpc("mirror_send", { p_n: 1, p_path: [[east(2000).lng, east(2000).lat], [east(2500).lng, east(2500).lat]], p_mode: "walk" });
  check("a way starting far from the copy: refused", far?.ok === false && far.reason === "start", JSON.stringify(far));
  check("bad paths refused", (await A.rpc("mirror_send", { p_n: 1, p_path: [[yaba.lng, yaba.lat]], p_mode: "walk" }))?.reason === "path");

  // ---- It walks: 10 s after setting off, ~167 m along; re-sent from there, the unwalked part is given back
  await admin.from("mirror_copies").update({ departed_at: ago(10) }).eq("user_id", A.id).eq("n", 1);
  st = await A.rpc("mirror_state");
  const c1 = st.copies.find((c) => c.n === 1);
  const gone1 = metres(c1, yaba);
  check("Copy 1 is ~167 m along after 10 s (and the calls' own time)", gone1 > WALK * 10 - 6 && gone1 < WALK * 10 + 50 && !c1.arrived, metres(c1, yaba).toFixed(0));
  const eBefore = (await posOf(A)).energy;
  const s1c = await A.rpc("mirror_send", { p_n: 1, p_path: [[c1.lng, c1.lat], [north(100, c1).lng, north(100, c1).lat]], p_mode: "walk" });
  const refund = (300 - gone1) * WALK_E, cost = 100 * WALK_E;
  check("re-sent: the unwalked 133 m given back, the new 100 m paid", s1c?.ok && Math.abs(s1c.energy - (eBefore + refund - cost)) < 0.8, `${eBefore} → ${s1c?.energy}, want ${(eBefore + refund - cost).toFixed(1)}`);
  // A start a few seconds' travel off (the phone's way, from a little ahead): joined from where it is
  const join = await A.rpc("mirror_send", { p_n: 1, p_path: [[east(60, c1).lng, east(60, c1).lat], [east(160, c1).lng, east(160, c1).lat]], p_mode: "walk" });
  check("a start 60 m off is joined from the copy", join?.ok && join.pathM > 150 && join.pathM < 200, JSON.stringify(join));

  // ---- Not enough energy
  await A.rpc("mirror_send", { p_n: 1, p_path: [[c1.lng, c1.lat], [c1.lng + 0.00001, c1.lat]], p_mode: "walk" }); // (standing)
  const eNow = (await posOf(A)).energy;
  const long = [[c1.lng, c1.lat], [east(9000, c1).lng, east(9000, c1).lat]]; // 9 km on foot: ~190 energy
  const tooFar = await A.rpc("mirror_send", { p_n: 1, p_path: long, p_mode: "walk" });
  check("9 km on foot: not enough energy", tooFar?.ok === false && tooFar.reason === "energy" && tooFar.need > 100, JSON.stringify(tooFar));
  check("…and nothing taken", Math.abs((await posOf(A)).energy - eNow) < 0.01);

  // ---- Others see the copies as A
  await admin.from("player_positions").update({ lng: c1.lng, lat: c1.lat + 0.0002, updated_at: ago(60) }).eq("user_id", B.id); // B ~22 m from Copy 1
  const near = await B.rpc("hunters_near");
  const seen = new Map(near.hunters.map((h) => [h.id, h]));
  check("B hears A and both copies", seen.get(A.id)?.mirrored === false && seen.get(`${A.id}:m1`)?.mirrored === true && seen.get(`${A.id}:m2`)?.mirrored === true, [...seen.keys()].join(","));
  check("…each copy where the server has it", metres(seen.get(`${A.id}:m1`), c1) < 3);
  check("A doesn't hear its own copies", !(await A.rpc("hunters_near")).hunters.some((h) => String(h.id).startsWith(A.id)));

  // ---- A duel on a copy shatters it
  const targets = await B.rpc("showdown_targets");
  check("B may challenge Copy 1 (A holds Key 1; it's 22 m away)", targets.some((t) => t.id === `copy:${A.id}:1`), JSON.stringify(targets.map((t) => t.id)));
  check("…not A itself (170 m off)", !targets.some((t) => t.id === A.id));
  const sh = await B.rpc("mirror_shatter", { p_owner: A.id, p_n: 1 });
  check("challenged: Copy 1 shatters", sh?.ok && sh.shattered, JSON.stringify(sh));
  check("…once", (await B.rpc("mirror_shatter", { p_owner: A.id, p_n: 1 }))?.reason === "gone");
  check("…far away: refused", (await B.rpc("mirror_shatter", { p_owner: A.id, p_n: 2 }))?.reason === "far");
  check("it's gone from B's map", !(await B.rpc("hunters_near")).hunters.some((h) => h.id === `${A.id}:m1`));
  check("A's state says shattered", (await A.rpc("mirror_state")).copies.find((c) => c.n === 1)?.shattered === true);
  check("a shattered copy can't be sent", (await A.rpc("mirror_send", { p_n: 1, p_path: way1, p_mode: "walk" }))?.reason === "shattered");

  // ---- Becoming Copy 2 (arrived, on the bicycle): A there, on the bicycle; Copy 2 stays where A stood
  await admin.from("mirror_copies").update({ departed_at: ago(30) }).eq("user_id", A.id).eq("n", 2); // (there: 400 m at 53 m/s)
  const end2 = north(400);
  const aWas = await posOf(A);
  const eB = aWas.energy;
  const bec = await A.rpc("mirror_become", { p_n: 2, p_lng: aWas.lng, p_lat: aWas.lat });
  check("A becomes Copy 2", bec?.ok && bec.mode === "bicycle" && metres(bec, end2) < 5, JSON.stringify(bec));
  const aNow = await posOf(A);
  check("…A stands there, on the bicycle", metres(aNow, end2) < 5 && aNow.mode === "bicycle");
  const { data: bikeRow } = await admin.from("player_vehicles").select("in_use").eq("user_id", A.id).eq("kind", "bicycle").single();
  check("…riding it", bikeRow.in_use === true);
  check("…nothing given back: it rode all the way (only rest, if any, added)", aNow.energy >= eB - 0.1 && aNow.energy < eB + 4, `${eB} → ${aNow.energy}`);
  st = await A.rpc("mirror_state");
  const c2 = st.copies.find((c) => c.n === 2);
  check("Copy 2 now stands where A was, on foot", metres(c2, aWas) < 2 && c2.mode === "walk" && c2.arrived);
  await admin.from("player_positions").update({ updated_at: ago(3) }).eq("user_id", A.id);
  const step = await A.rpc("save_position", { p_lng: north(410).lng, p_lat: north(410).lat, p_mode: "bicycle" });
  check("A rides on from the new spot", step?.ok === true, JSON.stringify(step));

  // ---- The end: not before; then keep the body chosen
  check("keeping before the end: not yet", (await A.rpc("mirror_keep", { p_n: 0, p_lng: null, p_lat: null }))?.reason === "not_over");
  await admin.from("mirror_copies").update({ until: ago(5) }).eq("user_id", A.id);
  st = await A.rpc("mirror_state");
  check("just over: still asked which stays (3 minutes)", st.active === true);
  check("over: copies no longer seen by others", !(await B.rpc("hunters_near")).hunters.some((h) => String(h.id).startsWith(`${A.id}:`)));
  check("over: Copy 2 can't be sent", (await A.rpc("mirror_send", { p_n: 2, p_path: way1, p_mode: "walk" }))?.reason === "no_mirror");
  const keep = await A.rpc("mirror_keep", { p_n: 2, p_lng: null, p_lat: null });
  check("A keeps Copy 2's body: back where A stood, on foot", keep?.ok && metres(keep, aWas) < 3 && keep.mode === "walk", JSON.stringify(keep));
  const aEnd = await posOf(A);
  const { data: bikeEnd } = await admin.from("player_vehicles").select("in_use").eq("user_id", A.id).eq("kind", "bicycle").single();
  check("…there, the bicycle back in the pocket", metres(aEnd, aWas) < 3 && aEnd.mode === "walk" && bikeEnd.in_use === false);
  check("the Mirror is gone", (await A.rpc("mirror_state"))?.active === false);
  check("the bicycle is free again", (await A.rpc("start_vehicle", { p_kind: "bicycle", p_lng: aEnd.lng, p_lat: aEnd.lat, p_rent: false }))?.ok === true);
} catch (e) {
  fails++;
  console.log("ERROR", e.message);
} finally {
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
