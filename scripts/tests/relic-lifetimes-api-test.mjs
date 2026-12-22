// Relic lifetimes (owner, 22 Dec 2026: "each relics had 7days expiry. That is a lot… the tracker, once you use it to
// tracker another loota, it expires, the shield can last 1hr"). Server only, no browser:
// Since 22 Dec 2026 a relic keeps until used, then lasts an hour (owner: "all relics timer start counting after they
// are activated not before"; "No bag timer; 1 h once used"):
//   1. relic_life: 100 years for every relic (it keeps in the bag);
//   2. a Shield only held doesn't stop rain; raised, it keeps off every rain for an hour and isn't used up (rains in the
//      middle of the South Atlantic, far from any player); Radar and Swift Sandals run an hour once used;
//   3. the Tracker runs an hour once used, and is spent by the challenge it leads to (an admin-only test hunt).
// Everything made is deleted.   node scripts/tests/relic-lifetimes-api-test.mjs
import { createRequire } from "node:module";
const app = createRequire(new URL("../../package.json", import.meta.url));
const { createClient } = app("@supabase/supabase-js");
process.loadEnvFile(new URL("../../.env.local", import.meta.url));
const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const admin = createClient(url, process.env.SUPABASE_SECRET_KEY, { auth: { persistSession: false } });
const ago = (s) => new Date(Date.now() - s * 1000).toISOString();
const ahead = (s) => new Date(Date.now() + s * 1000).toISOString();
let fails = 0, huntId = null;
const ids = [], effects = [];
const check = (label, ok, extra = "") => { if (!ok) fails++; console.log(`${ok ? "PASS" : "FAIL"}  ${label}${extra ? `  (${extra})` : ""}`); };
const ocean = { lng: -20.5, lat: -30.5 };

async function player(tag, at) {
  const email = `relics-${tag}-${Date.now()}@example.com`, password = `T3st-${Math.random().toString(36).slice(2)}!`;
  const { data, error } = await admin.auth.admin.createUser({ email, password, email_confirm: true });
  if (error) throw error;
  const id = data.user.id; ids.push(id);
  await admin.from("profiles").update({ username: `${tag}${Date.now() % 1000}`, is_admin: true, prize_eligible: false, coins: 1000, home_lng: at.lng, home_lat: at.lat, home_set_at: new Date().toISOString() }).eq("id", id);
  await admin.from("player_positions").upsert({ user_id: id, lng: at.lng, lat: at.lat, mode: "walk", energy: 90, updated_at: new Date().toISOString() });
  const c = createClient(url, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY, { auth: { persistSession: false } });
  const { error: e2 } = await c.auth.signInWithPassword({ email, password });
  if (e2) throw e2;
  return { id, c };
}

try {
  // 1. The lifetimes
  const want = Object.fromEntries(["tracker", "rain_charm", "lockdown_orb", "shield", "radar", "swift_sandals", "second_wind", "jerry_can", "fast_pass", "sands_of_time", "owl_feather", "home_feather"].map((r) => [r, "100 years"]));
  const a = await player("Shield", ocean);
  const got = {};
  for (const relic of Object.keys(want)) {
    const { data } = await a.c.rpc("relic_life", { p_relic: relic });
    got[relic] = data;
  }
  const wrong = Object.entries(want).filter(([k, v]) => got[k] !== v);
  check("1. each relic's lifetime", wrong.length === 0, wrong.length ? JSON.stringify(Object.fromEntries(wrong.map(([k]) => [k, got[k]]))) : "every relic keeps 100 years in the bag");

  // 2. A Shield: held only, a rain slows you; raised, two rains in its hour are kept off
  await admin.from("player_relics").insert({ user_id: a.id, relic: "shield", charges: 1, expires_at: ahead(3600) });
  const rain = async () => {
    const { data, error } = await admin.from("world_effects").insert({ kind: "rain", lng: ocean.lng, lat: ocean.lat, radius_m: 2000, ends_at: ahead(600), created_by: ids[0] }).select("id").single();
    if (error) throw error;
    effects.push(data.id);
    return data.id;
  };
  const first = await rain();
  const { data: fx0 } = await a.c.rpc("my_effects");
  check("2. a Shield only held: the rain slows you", (fx0 ?? []).find((e) => e.id === first)?.outcome === "slowed", JSON.stringify((fx0 ?? []).map((e) => e.outcome)));
  const { data: sh } = await admin.from("player_relics").select("id").eq("user_id", a.id).eq("relic", "shield").single();
  const { data: raised } = await a.c.rpc("use_relic", { p_relic: sh.id });
  const { data: bs } = await admin.from("player_boosts").select("shield_until").eq("user_id", a.id).single();
  check("…raised: on for an hour", raised?.ok === true && Date.parse(bs?.shield_until) > Date.now() + 59 * 60e3, JSON.stringify(raised));
  const before = effects.length;
  for (let i = 0; i < 2; i++) {
    const { data, error } = await admin.from("world_effects").insert({ kind: "rain", lng: ocean.lng, lat: ocean.lat, radius_m: 2000, ends_at: ahead(600), created_by: ids[0] }).select("id").single();
    if (error) throw error;
    effects.push(data.id);
  }
  const { data: fx } = await a.c.rpc("my_effects");
  const outcomes = (fx ?? []).filter((e) => effects.slice(before).includes(e.id)).map((e) => e.outcome);
  check("…and keeps off both rains that come after", outcomes.length === 2 && outcomes.every((o) => o === "shielded"), JSON.stringify(outcomes));
  for (const relic of ["radar", "swift_sandals"]) {
    await admin.from("player_relics").insert({ user_id: a.id, relic, charges: 1, expires_at: ahead(3600) });
    const { data: one } = await admin.from("player_relics").select("id").eq("user_id", a.id).eq("relic", relic).single();
    const { data: on } = await a.c.rpc("use_relic", { p_relic: one.id });
    check(`…${relic === "radar" ? "Radar" : "Swift Sandals"} once used: an hour`, on?.ok === true && Date.parse(on?.until) > Date.now() + 59 * 60e3, JSON.stringify(on));
  }

  // 3. The Tracker: spent by the challenge
  const { data: hunt, error } = await admin.from("hunts").insert({ title: "🧪 Relic lifetimes test (automated)", prize: "Nothing", winners: 1, starts_at: ago(3600), ends_at: ahead(3600), published: true, test_only: true, all_day: true }).select("id").single();
  if (error) throw error;
  huntId = hunt.id;
  for (let n = 1; n <= 2; n++) await admin.from("hunt_keys").insert({ hunt_id: huntId, n, riddle: `Test key ${n}.`, category: "maths", area_lng: 3.4 + n * 0.02, area_lat: 6.55, area_radius_m: 800, spot_lng: 3.4 + n * 0.02, spot_lat: 6.55 });
  const thief = await player("Tracker", ocean);
  const holder = await player("Holder", { lng: ocean.lng + 20 / 96000, lat: ocean.lat });
  await admin.from("hunt_players").insert({ hunt_id: huntId, user_id: thief.id, joined_at: ago(3000), keys_held: 0, guess_n: 1, guess_name: "Test answer", guess_lng: 0, guess_lat: 0 });
  await admin.from("hunt_players").insert({ hunt_id: huntId, user_id: holder.id, joined_at: ago(3000), keys_held: 1, last_key_at: ago(1500), guess_n: 2, guess_name: "Test answer", guess_lng: 0, guess_lat: 0 });
  await admin.from("player_relics").insert({ user_id: thief.id, relic: "tracker", charges: 1, expires_at: ahead(3600) });
  const { data: tr } = await admin.from("player_relics").select("id").eq("user_id", thief.id).eq("relic", "tracker").single();
  const { data: used } = await thief.c.rpc("use_relic", { p_relic: tr.id });
  const { data: b1 } = await admin.from("player_boosts").select("tracker_until").eq("user_id", thief.id).single();
  check("3. the Tracker on: an hour", used?.ok === true && Date.parse(b1?.tracker_until) > Date.now() + 59 * 60e3, JSON.stringify(used));
  await admin.from("player_positions").update({ updated_at: new Date().toISOString() }).in("user_id", [thief.id, holder.id]);
  const { data: ch } = await thief.c.rpc("showdown_challenge", { p_target: holder.id });
  check("…a challenge for the key", ch?.ok === true, JSON.stringify(ch)?.slice(0, 160));
  const { data: b2 } = await admin.from("player_boosts").select("tracker_until").eq("user_id", thief.id).single();
  check("…and the challenge spends the Tracker", Date.parse(b2?.tracker_until) <= Date.now() + 1000, b2?.tracker_until);
  const { data: scan } = await thief.c.rpc("tracker_scan");
  check("…the Tracker card goes (tracker_scan inactive)", scan?.active === false, JSON.stringify(scan)?.slice(0, 120));
} catch (e) {
  fails++;
  console.log("ERROR", e);
} finally {
  if (effects.length) {
    await admin.from("player_effect_hits").delete().in("effect_id", effects);
    await admin.from("world_effects").delete().in("id", effects);
  }
  if (huntId) {
    for (const t of ["showdowns", "hunt_events", "hunt_players", "hunt_keys"]) await admin.from(t).delete().eq("hunt_id", huntId);
    await admin.from("hunts").delete().eq("id", huntId);
  }
  for (const id of ids) {
    for (const t of ["player_relics", "player_boosts", "player_effect_hits", "player_positions"]) await admin.from(t).delete().eq("user_id", id);
    const { error } = await admin.auth.admin.deleteUser(id);
    if (error) console.log("could not delete a test player:", error.message);
  }
  console.log(`test hunt, rains and players deleted; ${fails ? `${fails} FAILED` : "all passed"}`);
  process.exit(fails ? 1 : 0);
}
