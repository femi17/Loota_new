// The Mirror of Many, remade (owner, 22 Dec 2026): you and two copies for 30 minutes; send them anywhere along a road
// (walking, or on your own vehicles); nothing paid up front: a copy spends your energy and its vehicle's fuel as it goes,
// rests when tired and buys fuel from your coins (or waits when you have none); a vehicle with a copy can't be ridden;
// others see the copies as you; a duel on a copy shatters it; become a copy; when it ends, keep the body you choose.
// A far place: by road to the nearest airport (the vehicle parked there), check in (the fare from your coins, or it
// waits), fly (unseen, can't be challenged or become), walk on from the moment it lands.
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
const BIKE = (16 / 3.6) * 12, BIKE_E = 0.5 / BIKE;
const MOTO = (35 / 3.6) * 12;
/** As if the copy set off `s` seconds earlier (and was last worked out then). */
/** Hold a copy where the last state had it (so the test can send it from exactly there). */
const freeze = (id, c) => admin.from("mirror_copies").update({ departed_at: ago(0), settled_at: ago(0), gone_m: c.goneM, leg_end_m: c.goneM }).eq("user_id", id).eq("n", c.n);
const wind = (id, n, s, more = {}) => admin.from("mirror_copies").update({ departed_at: ago(s), settled_at: ago(s), ...more }).eq("user_id", id).eq("n", n);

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

  // ---- Sending a copy on foot: nothing paid up front
  const e0 = (await posOf(A)).energy;
  const way1 = [[yaba.lng, yaba.lat], [east(150).lng, east(150).lat], [east(300).lng, east(300).lat]];
  const s1 = await A.rpc("mirror_send", { p_n: 1, p_path: way1, p_mode: "walk" });
  check("Copy 1 sent 300 m on foot", s1?.ok && Math.abs(s1.pathM - 300) < 3 && Math.abs(s1.seconds - 300 / WALK) <= 1 && s1.reaches && s1.state === "go", JSON.stringify(s1));
  check("…nothing taken from A yet", Math.abs((await posOf(A)).energy - e0) < 0.3, `${e0} → ${(await posOf(A)).energy}`);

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

  // ---- It walks, and pays as it goes: 10 s after setting off, ~167 m along, ~3.5 energy spent
  const st0 = await A.rpc("mirror_state");
  const gone0 = st0.copies.find((c) => c.n === 1).goneM; // (what it walked while the test ran, already paid)
  const usedBy = (state) => state.copies.reduce((sum, c) => sum + c.energyUsed, 0);
  const eWalk = (await posOf(A)).energy;
  await wind(A.id, 1, 10);
  st = await A.rpc("mirror_state");
  let c1 = st.copies.find((c) => c.n === 1);
  const step1 = c1.goneM - gone0;
  check("Copy 1 walks ~167 m more in 10 s (and the calls' own time)", step1 > WALK * 10 - 6 && step1 < WALK * 10 + 25 && !c1.arrived && Math.abs(metres(c1, yaba) - c1.goneM) < 2, `+${step1.toFixed(0)} m, at ${c1.goneM.toFixed(0)} m`);
  const eWalked = (await posOf(A)).energy;
  const spent = usedBy(st) - usedBy(st0); // (Copy 1's 10 s, and the rest of Copy 2's bicycle ride)
  check("…A's one energy paid for the metres its copies went", Math.abs(eWalk - eWalked - spent) < 0.05 && spent >= step1 * WALK_E - 0.05 && Math.abs(c1.energyUsed - c1.goneM * WALK_E) < 0.05 && st.energy === Math.round(eWalked * 10) / 10,
    `${eWalk} → ${eWalked}, copies used ${spent.toFixed(2)}`);
  check("…and counts how far it has travelled", Math.abs(c1.travelledM - c1.goneM) <= 1, `${c1.travelledM} m, at ${c1.goneM.toFixed(0)} m`);
  await freeze(A.id, c1);
  const s1c = await A.rpc("mirror_send", { p_n: 1, p_path: [[c1.lng, c1.lat], [north(100, c1).lng, north(100, c1).lat]], p_mode: "walk" });
  const eSent = (await posOf(A)).energy;
  // (the 100 m up front would be ⚡2.1; the few metres it walks to join the way are fine)
  check("re-sent from there: nothing more taken up front", s1c?.ok && eSent <= eWalked + 0.01 && eSent > eWalked - 1, `${eWalked} → ${eSent}`);
  // A start a few seconds' travel off (the phone's way, from a little ahead): joined from where it is
  const join = await A.rpc("mirror_send", { p_n: 1, p_path: [[east(60, c1).lng, east(60, c1).lat], [east(160, c1).lng, east(160, c1).lat]], p_mode: "walk" });
  check("a start 60 m off is joined from the copy", join?.ok && join.pathM > 150 && join.pathM < 200, JSON.stringify(join));

  // ---- Copy 2 gets there on the bicycle (400 m), paying as it went
  await wind(A.id, 2, 30);
  st = await A.rpc("mirror_state");
  const c2there = st.copies.find((c) => c.n === 2);
  check("Copy 2 arrived on the bicycle, its whole ride paid", c2there?.arrived && Math.abs(c2there.energyUsed - c2there.pathM * BIKE_E) < 0.05, `used ${c2there?.energyUsed}, want ${(c2there?.pathM * BIKE_E).toFixed(2)}`);

  // ---- A long way on little energy: it goes, spends down to 20, then sits down to rest (back to 70)
  c1 = (await A.rpc("mirror_state")).copies.find((c) => c.n === 1);
  await freeze(A.id, c1);
  await A.rpc("mirror_send", { p_n: 1, p_path: [[c1.lng, c1.lat], [c1.lng + 0.00001, c1.lat]], p_mode: "walk" }); // (standing)
  await admin.from("player_positions").update({ energy: 25 }).eq("user_id", A.id);
  const long = [[c1.lng, c1.lat], [east(9000, c1).lng, east(9000, c1).lat]]; // 9 km on foot: ~190 energy, far more than A has
  const goes = await A.rpc("mirror_send", { p_n: 1, p_path: long, p_mode: "walk" });
  check("9 km on foot with ⚡25: it goes anyway", goes?.ok === true && goes.state === "go", JSON.stringify(goes));
  let r1 = (await admin.from("mirror_copies").select("*").eq("user_id", A.id).eq("n", 1).single()).data;
  check("…only as far as the energy above 20 takes it, for now", Math.abs(r1.leg_end_m - 5 / WALK_E) < 3, `leg ${r1.leg_end_m.toFixed(0)} m, want ${(5 / WALK_E).toFixed(0)}`);
  await wind(A.id, 1, 60);
  st = await A.rpc("mirror_state");
  c1 = st.copies.find((c) => c.n === 1);
  const eTired = (await posOf(A)).energy;
  check("a minute on: it stopped there, ⚡20 left", Math.abs(c1.goneM - r1.leg_end_m) < 1 && Math.abs(eTired - 20) < 0.3, `${c1.goneM.toFixed(0)} m, ⚡${eTired}`);
  const restS = (Date.parse(c1.stateUntil) - Date.parse(st.now)) / 1000;
  check("…and sat down to rest till ⚡70 (25 s)", c1.state === "rest" && c1.note === "rest" && Math.abs(restS - 25) < 1.5, `${c1.state} ${restS.toFixed(1)} s`);
  const stillAt = metres(c1, (await A.rpc("mirror_state")).copies.find((c) => c.n === 1));
  check("…standing still while it rests", stillAt < 0.5, stillAt.toFixed(2));
  const eResting = (await posOf(A)).energy; // (a moment's rest already counted)
  await wind(A.id, 1, 26, { state_until: ago(1) });
  st = await A.rpc("mirror_state");
  c1 = st.copies.find((c) => c.n === 1);
  const eRested = (await posOf(A)).energy;
  check("rested: 25 s at the rest rate (+50, about ⚡70), and on its way", Math.abs(eRested - eResting - 50) < 0.3 && Math.abs(eRested - 70) < 2 && c1.state === "go" && c1.note === "rested" && c1.legEndM > c1.goneM + 100, `⚡${eRested} ${c1.state} leg ${(c1.legEndM - c1.goneM).toFixed(0)} m`);

  // ---- On the motorbike with 6% in the tank: it rides till 5%, then buys fuel from A's coins (none: it waits)
  await freeze(A.id, c1);
  await A.rpc("mirror_send", { p_n: 1, p_path: [[c1.lng, c1.lat], [c1.lng + 0.00001, c1.lat]], p_mode: "walk" }); // (standing)
  await admin.from("player_vehicles").update({ fuel: 6 }).eq("user_id", A.id).eq("kind", "motorbike");
  const moto = await A.rpc("mirror_send", { p_n: 1, p_path: [[c1.lng, c1.lat], [east(5000, c1).lng, east(5000, c1).lat]], p_mode: "motorbike" });
  check("Copy 1 sent 5 km on the motorbike (6% fuel)", moto?.ok === true, JSON.stringify(moto));
  r1 = (await admin.from("mirror_copies").select("*").eq("user_id", A.id).eq("n", 1).single()).data;
  check("…as far as 5% takes it (1.25 km)", Math.abs(r1.leg_end_m - 1250) < 3, r1.leg_end_m.toFixed(0));
  await wind(A.id, 1, 20);
  st = await A.rpc("mirror_state");
  c1 = st.copies.find((c) => c.n === 1);
  let fuel = Number((await admin.from("player_vehicles").select("fuel").eq("user_id", A.id).eq("kind", "motorbike").single()).data.fuel);
  check("A has no coins: it waits at 1.25 km, the tank at 5%", c1.state === "stuck" && c1.note === "coins" && Math.abs(c1.goneM - 1250) < 3 && Math.abs(fuel - 5) < 0.05, `${c1.state} ${c1.goneM.toFixed(0)} m ⛽${fuel}`);
  check("…the state says A's coins", st.coins === 0, String(st.coins));
  const { error: coinErr } = await admin.rpc("apply_coin_change", { p_user: A.id, p_amount: 500, p_kind: "admin", p_reason: "Mirror test", p_reference: null });
  if (coinErr) throw coinErr;
  st = await A.rpc("mirror_state");
  c1 = st.copies.find((c) => c.n === 1);
  fuel = Number((await admin.from("player_vehicles").select("fuel").eq("user_id", A.id).eq("kind", "motorbike").single()).data.fuel);
  check("with coins: it fills the tank (95% at 2 coins a %: 190 coins)", c1.state === "fuel" && c1.note === "fuel:190" && c1.coinsUsed === 190 && fuel === 100 && st.coins === 310, `${c1.state} ${c1.note} ⛽${fuel} 🪙${st.coins}`);
  const { data: tx } = await admin.from("coin_transactions").select("amount, kind, reason").eq("user_id", A.id).eq("amount", -190);
  check("…a spend on A's coin record", tx?.length === 1 && tx[0].kind === "spend" && /Mirror/.test(tx[0].reason), JSON.stringify(tx));
  await wind(A.id, 1, 1, { state_until: ago(1) });
  st = await A.rpc("mirror_state");
  c1 = st.copies.find((c) => c.n === 1);
  check("…then rides on", c1.state === "go" && c1.legEndM >= c1.pathM - 1, `${c1.state} leg ${c1.legEndM.toFixed(0)} / ${c1.pathM.toFixed(0)}`);
  await freeze(A.id, c1);
  await A.rpc("mirror_send", { p_n: 1, p_path: [[c1.lng, c1.lat], [c1.lng + 0.00001, c1.lat]], p_mode: "walk" }); // (standing, on foot)
  c1 = (await A.rpc("mirror_state")).copies.find((c) => c.n === 1);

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
  const end2 = north(400);
  const aWas = await posOf(A);
  const eB = aWas.energy;
  const bec = await A.rpc("mirror_become", { p_n: 2, p_lng: aWas.lng, p_lat: aWas.lat });
  check("A becomes Copy 2", bec?.ok && bec.mode === "bicycle" && metres(bec, end2) < 5, JSON.stringify(bec));
  const aNow = await posOf(A);
  check("…A stands there, on the bicycle", metres(aNow, end2) < 5 && aNow.mode === "bicycle");
  const { data: bikeRow } = await admin.from("player_vehicles").select("in_use").eq("user_id", A.id).eq("kind", "bicycle").single();
  check("…riding it", bikeRow.in_use === true);
  check("…energy as it was (only rest, if any, added)", aNow.energy >= eB - 0.1 && aNow.energy < eB + 4, `${eB} → ${aNow.energy}`);
  st = await A.rpc("mirror_state");
  const c2 = st.copies.find((c) => c.n === 2);
  check("Copy 2 now stands where A was, on foot", metres(c2, aWas) < 2 && c2.mode === "walk" && c2.arrived);
  check("…its distance back to 0 (a new body)", c2.travelledM === 0, String(c2.travelledM));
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

  // ---- Far away: a copy flies (owner, 22 Dec 2026: "another country or state… use the travel plan, like plane")
  // By road to the nearest airport (its vehicle parked there), check in 3 min (the fare from A's coins), fly, walk on.
  const { data: w2 } = await admin.from("player_wonders").insert({ user_id: A.id, wonder: "mirror_of_many" }).select("id").single();
  check("a second Mirror breaks", (await A.rpc("use_wonder", { p_wonder: w2.id, p_lng: aEnd.lng, p_lat: aEnd.lat }))?.ok === true);
  const port = async (code) => (await admin.from("transit_stops").select("id, name, code, lng, lat").eq("kind", "plane").eq("code", code).single()).data;
  const LOS = await port("LOS"), ABV = await port("ABV");
  const abuja = { lng: 7.4951, lat: 9.0579 };
  const atPort = (n, p) => admin.from("mirror_copies").update({ path: [[p.lng, p.lat]], path_m: 0, gone_m: 0, leg_end_m: 0, mode: "walk", state: "go", state_until: null, note: null, departed_at: ago(0), settled_at: ago(0) }).eq("user_id", A.id).eq("n", n);
  await atPort(1, LOS);
  await admin.from("player_positions").update({ energy: 100 }).eq("user_id", A.id);
  const near1 = await A.rpc("mirror_flight", { p_n: 1, p_to_lng: north(300).lng, p_to_lat: north(300).lat });
  check("a flight to Yaba from Lagos airport: no flight needed", near1?.ok === false && near1.reason === "same_airport", JSON.stringify(near1));
  const fl = await A.rpc("mirror_flight", { p_n: 1, p_to_lng: abuja.lng, p_to_lat: abuja.lat });
  check("a flight to Abuja: Lagos → Abuja airports, a fare, 3 min check-in", fl?.ok && fl.from.code === "LOS" && fl.to.code === "ABV" && fl.fare > 100 && fl.checkinS === 180 && fl.flightM > 450000 && fl.flightM < 600000, JSON.stringify(fl));
  const coins0 = (await A.rpc("mirror_state")).coins;
  const toPort = [[LOS.lng, LOS.lat], [LOS.lng + 0.002, LOS.lat]]; // (a short ride: the way must end at the airport, within 400 m)
  const badFly = await A.rpc("mirror_send_fly", { p_n: 1, p_path: [[LOS.lng, LOS.lat], [LOS.lng + 0.02, LOS.lat]], p_mode: "motorbike", p_from: fl.from.id, p_to: fl.to.id, p_after: [[ABV.lng, ABV.lat], [abuja.lng, abuja.lat]] });
  check("a way that doesn't end at the airport: refused", badFly?.ok === false, JSON.stringify(badFly));
  const sf = await A.rpc("mirror_send_fly", { p_n: 1, p_path: toPort, p_mode: "motorbike", p_from: fl.from.id, p_to: fl.to.id, p_after: [[ABV.lng, ABV.lat], [abuja.lng, abuja.lat]] });
  check("Copy 1 sent to fly to Abuja, by motorbike to the airport", sf?.ok && sf.fare === fl.fare && sf.seconds > 180 + fl.flyS, JSON.stringify(sf));
  check("…nothing paid yet", (await A.rpc("mirror_state")).coins === coins0);
  await wind(A.id, 1, 10);
  st = await A.rpc("mirror_state");
  c1 = st.copies.find((c) => c.n === 1);
  check("at the airport: checking in, the fare paid from A's coins", c1.state === "checkin" && c1.note === `fare:${fl.fare}` && st.coins === coins0 - fl.fare && metres(c1, LOS) < 5, `${c1.state} ${c1.note} 🪙${coins0} → ${st.coins}`);
  check("…the trip ahead: fly, then walk", JSON.stringify(c1.trip?.map((l) => l.k)) === '["fly","walk"]', JSON.stringify(c1.trip));
  const { data: ticket } = await admin.from("coin_transactions").select("amount, kind, reason").eq("user_id", A.id).ilike("reason", "Plane ticket%");
  check("…a ticket on A's coin record", ticket?.length === 1 && ticket[0].amount === -fl.fare && ticket[0].kind === "spend", JSON.stringify(ticket));
  const { data: motoRow } = await admin.from("player_vehicles").select("in_use, stranded_at, lng, lat").eq("user_id", A.id).eq("kind", "motorbike").single();
  check("…the motorbike parked at the airport", motoRow.in_use === false && motoRow.stranded_at && metres(motoRow, LOS) < 5, JSON.stringify(motoRow));
  await wind(A.id, 1, 0, { state_until: ago(1) });
  st = await A.rpc("mirror_state");
  c1 = st.copies.find((c) => c.n === 1);
  check("boarded: in the air to Abuja", c1.mode === "plane" && c1.note === "flying" && c1.state === "go" && Math.abs(c1.pathM - fl.flightM) < 2000, `${c1.mode} ${c1.note} ${c1.pathM}`);
  await admin.from("player_positions").update({ lng: LOS.lng, lat: LOS.lat + 0.0003, updated_at: ago(60) }).eq("user_id", B.id);
  check("…no one sees a copy in the air", !(await B.rpc("hunters_near")).hunters.some((h) => h.id === `${A.id}:m1`));
  check("…nor can challenge it", !(await B.rpc("showdown_targets")).some((t) => t.id === `copy:${A.id}:1`));
  const pos0 = await posOf(A);
  check("…can't become it", (await A.rpc("mirror_become", { p_n: 1, p_lng: pos0.lng, p_lat: pos0.lat }))?.reason === "flying");
  check("…nor send it elsewhere", (await A.rpc("mirror_send", { p_n: 1, p_path: [[c1.lng, c1.lat], [c1.lng + 0.001, c1.lat]], p_mode: "walk" }))?.reason === "flying");
  const eFly = (await posOf(A)).energy;
  await wind(A.id, 1, Math.ceil(fl.flyS) + 60);
  st = await A.rpc("mirror_state");
  c1 = st.copies.find((c) => c.n === 1);
  const off = metres(c1, ABV);
  check("landed at Abuja airport a minute ago: walking on towards the place", c1.mode === "walk" && c1.note === "landed" && c1.state === "go" && off > 400 && off < 1500 && !c1.trip, `${c1.mode} ${c1.note} ${off.toFixed(0)} m from ABV`);
  check("…the flight cost no energy, the walk does", Math.abs(eFly - (await posOf(A)).energy - off * WALK_E) < 1, `${eFly} → ${(await posOf(A)).energy}`);
  check("…its distance counts the flight", c1.travelledM > fl.flightM, String(c1.travelledM));

  // ---- Short of the fare: it waits at the airport, and checks in once there are coins
  await atPort(2, LOS);
  const fl2 = await A.rpc("mirror_flight", { p_n: 2, p_to_lng: abuja.lng, p_to_lat: abuja.lat });
  const have = (await A.rpc("mirror_state")).coins;
  await admin.rpc("apply_coin_change", { p_user: A.id, p_amount: -have, p_kind: "admin", p_reason: "Mirror test", p_reference: null });
  const sf2 = await A.rpc("mirror_send_fly", { p_n: 2, p_path: [[LOS.lng, LOS.lat], [LOS.lng + 0.001, LOS.lat]], p_mode: "walk", p_from: fl2.from.id, p_to: fl2.to.id, p_after: [[ABV.lng, ABV.lat], [abuja.lng, abuja.lat]] });
  check("Copy 2 sent to fly, on foot to the airport, A out of coins", sf2?.ok === true, JSON.stringify(sf2));
  await wind(A.id, 2, 20);
  let c2f = (await A.rpc("mirror_state")).copies.find((c) => c.n === 2);
  check("…at the airport it waits for the fare", c2f.state === "stuck" && c2f.note === "fare", `${c2f.state} ${c2f.note}`);
  await admin.rpc("apply_coin_change", { p_user: A.id, p_amount: 1000, p_kind: "admin", p_reason: "Mirror test", p_reference: null });
  c2f = (await A.rpc("mirror_state")).copies.find((c) => c.n === 2);
  check("…coins in: it checks in", c2f.state === "checkin" && c2f.note === `fare:${fl2.fare}`, `${c2f.state} ${c2f.note}`);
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
