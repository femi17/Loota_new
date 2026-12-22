// Supply drops stay inside the hunt's area (owner, 22 Dec 2026). A hidden test hunt (unpublished, test_only) in Lagos
// state whose keys sit near the Ogun border (Badagry, Ikorodu): the box around them reaches into Ogun, so before this
// change a drop could land there.
//   1. some of the roads the old rule allowed are outside Lagos (the case this guards);
//   2. 25 drops made: every one is inside Lagos;
//   3. a hunter thrown from a drop (out of time) lands inside Lagos too.
// The hunt, its drops and events, and the test player are deleted after.   node scripts/tests/drop-area-test.mjs
import { createRequire } from "node:module";
const app = createRequire(new URL("../../package.json", import.meta.url));
const { createClient } = app("@supabase/supabase-js");
process.loadEnvFile(new URL("../../.env.local", import.meta.url));
const admin = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SECRET_KEY, { auth: { persistSession: false } });
const XMAS = "ad70e72d-3dda-4125-b3f6-73f90e3e35e6"; // read only: its Lagos outline is copied
let fails = 0, huntId = null, userId = null;
const check = (label, ok, extra = "") => { if (!ok) fails++; console.log(`${ok ? "PASS" : "FAIL"}  ${label}${extra ? `  (${extra})` : ""}`); };
const inside = async (shape, lng, lat) => (await admin.rpc("in_area", { p_shape: shape, p_lng: lng, p_lat: lat })).data;

try {
  const { data: x } = await admin.from("hunts").select("area_shape").eq("id", XMAS).single();
  const shape = x.area_shape;
  check("the Lagos outline is on the Christmas hunt", !!shape?.rings?.length);
  const { data: hunt, error } = await admin.from("hunts").insert({
    title: "Drop area test (automated)", prize: "Nothing", winners: 1, starts_at: new Date(Date.now() - 3600e3).toISOString(), ends_at: new Date(Date.now() + 3600e3).toISOString(),
    published: false, test_only: true, all_day: true, region: "state", area_country: "NG", area_state: "Lagos", area_shape: shape,
  }).select("id").single();
  if (error) throw error;
  huntId = hunt.id;
  const keys = [
    { n: 1, lng: 2.905, lat: 6.43 }, // Badagry
    { n: 2, lng: 3.515, lat: 6.63 }, // Ikorodu
  ];
  const { error: kErr } = await admin.from("hunt_keys").insert(keys.map((k) => ({ hunt_id: huntId, n: k.n, riddle: "Where?", category: "general", area_lng: k.lng, area_lat: k.lat, area_radius_m: 300, spot_lng: k.lng, spot_lat: k.lat })));
  if (kErr) throw kErr;

  // 1. Roads the old rule allowed (in the box around the keys, 1.5–15 km from one), outside Lagos
  const { data: near } = await admin.from("places").select("name, street_lng, street_lat").not("street_lng", "is", null)
    .gte("street_lng", 2.895).lte("street_lng", 3.525).gte("street_lat", 6.42).lte("street_lat", 6.64).limit(3000);
  let out = 0;
  const outNames = [];
  for (const p of near ?? []) {
    if (!(await inside(shape, p.street_lng, p.street_lat))) { out++; if (outNames.length < 3) outNames.push(p.name); }
  }
  check("the old rule's box reaches outside Lagos (the case this guards)", out > 0, `${out} of ${near?.length} roads in the box, e.g. ${outNames.join("; ")}`);

  // 2. 25 drops
  let made = 0, bad = 0;
  const seen = [];
  for (let i = 0; i < 25; i++) {
    const { data: d, error: dErr } = await admin.rpc("drop_make", { p_hunt: huntId, p_by: "clock" });
    if (dErr) throw dErr;
    if (!d) continue;
    made++;
    if (!(await inside(shape, d.lng, d.lat))) { bad++; seen.push(d.place); }
    await admin.from("hunt_drops").update({ claimed_at: new Date().toISOString() }).eq("id", d.id); // done: the next can come
  }
  check("25 drops made", made === 25, String(made));
  check("…every one inside Lagos", bad === 0, bad ? seen.join("; ") : "");

  // 3. Thrown from a drop near the edge
  const email = `droparea-${Date.now()}@example.com`;
  const { data: u } = await admin.auth.admin.createUser({ email, password: `T3st-${Math.random().toString(36).slice(2)}!`, email_confirm: true });
  userId = u.user.id;
  await admin.from("profiles").update({ is_admin: true, prize_eligible: false }).eq("id", userId);
  await admin.from("player_positions").upsert({ user_id: userId, lng: 2.905, lat: 6.43, mode: "walk", energy: 100, updated_at: new Date().toISOString() });
  const { data: edge } = await admin.from("hunt_drops").insert({ hunt_id: huntId, wonder: "tracker", kinds: ["grammar", "flags", "route"], lng: 2.72, lat: 6.43, place_name: "Seme border (test)", lands_at: new Date().toISOString(), ends_at: new Date(Date.now() + 600e3).toISOString(), made_by: "clock" }).select("id").single();
  let thrownOut = 0;
  for (let i = 0; i < 10; i++) {
    const { data: t, error: tErr } = await admin.rpc("drop_throw", { p_user: userId, p_drop: edge.id });
    if (tErr) throw tErr;
    if (!(await inside(shape, t.lng, t.lat))) thrownOut++;
  }
  check("thrown 10 times from a drop by the Benin border: always inside Lagos", thrownOut === 0, String(thrownOut));
} catch (e) {
  fails++;
  console.log("ERROR", e);
} finally {
  if (huntId) {
    await admin.from("hunt_events").delete().eq("hunt_id", huntId);
    await admin.from("hunt_drops").delete().eq("hunt_id", huntId);
    await admin.from("hunt_drop_clock").delete().eq("hunt_id", huntId);
    await admin.from("hunt_keys").delete().eq("hunt_id", huntId);
    await admin.from("hunts").delete().eq("id", huntId);
  }
  if (userId) {
    await admin.from("player_positions").delete().eq("user_id", userId);
    await admin.auth.admin.deleteUser(userId);
  }
  console.log(fails ? `${fails} FAILED` : "ALL PASS");
}
