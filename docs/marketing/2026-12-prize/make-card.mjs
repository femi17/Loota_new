// Makes the sample winner's card for the prize flyers from the real card route (game at localhost:3000):
// a throwaway hunt and a hunter called "YourName" who finished 1st of 38 with six keys; the picture is saved here as
// sample-card.png and everything is deleted.   node docs/marketing/2026-12-prize/make-card.mjs
import { createRequire } from "node:module";
import { writeFile } from "node:fs/promises";
const app = createRequire(new URL("../../../package.json", import.meta.url));
const { createClient } = app("@supabase/supabase-js");
process.loadEnvFile(new URL("../../../.env.local", import.meta.url));
const admin = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SECRET_KEY, { auth: { persistSession: false } });
const ago = (s) => new Date(Date.now() - s * 1000).toISOString();
let huntId = null, userId = null;
const others = [];
try {
  const name = "YourName";
  const { data, error } = await admin.auth.admin.createUser({ email: `flyer-${Date.now()}@example.com`, password: `T3st-${Math.random().toString(36).slice(2)}!`, email_confirm: true, user_metadata: { username: name } });
  if (error) throw error;
  userId = data.user.id;
  await admin.from("profiles").update({ username: name }).eq("id", userId);
  const { data: h, error: e2 } = await admin.from("hunts")
    .insert({ title: "The Lagos Treasure Hunt", prize: "₦20,000 each to 5 winners", winners: 5, starts_at: ago(7200), ends_at: ago(60), published: true, all_day: true, questions_per_trial: 2, seconds_per_question: 12, created_by: userId })
    .select("id").single();
  if (e2) throw e2;
  huntId = h.id;
  for (const n of [1, 2, 3, 4, 5, 6]) await admin.from("hunt_keys").insert({ hunt_id: huntId, n, riddle: "Sample.", category: "maths", area_lng: 3.5, area_lat: 6.6, area_radius_m: 800, spot_lng: 3.5, spot_lat: 6.6 });
  const start = 5400;
  await admin.from("hunt_players").insert({ hunt_id: huntId, user_id: userId, joined_at: ago(start), keys_held: 6, finished_at: ago(start - 52 * 60), place: 1 });
  const ends = [7, 15, 24, 31, 43, 52];
  await admin.from("trial_attempts").insert(ends.map((m, i) => ({ hunt_id: huntId, user_id: userId, key_n: i + 1, questions: [], status: "passed", started_at: ago(start - m * 60 + 60), ended_at: ago(start - m * 60) })));
  // 37 other hunters, still hunting (so the card reads "1st of 38 hunters")
  for (let i = 0; i < 37; i++) {
    const { data: o } = await admin.auth.admin.createUser({ email: `flyer-o${i}-${Date.now()}@example.com`, password: `T3st-${Math.random().toString(36).slice(2)}!`, email_confirm: true, user_metadata: { username: `Flyer${i}x${Date.now().toString().slice(-5)}` } });
    others.push(o.user.id);
    await admin.from("hunt_players").insert({ hunt_id: huntId, user_id: o.user.id, joined_at: ago(start - 60), keys_held: i % 6 });
  }
  const res = await fetch(`http://localhost:3000/card/${huntId}/${name}/image`);
  if (!res.ok) throw new Error(`card ${res.status}`);
  await writeFile(new URL("./sample-card.png", import.meta.url), Buffer.from(await res.arrayBuffer()));
  console.log("saved sample-card.png");
} finally {
  if (huntId) {
    await admin.from("trial_attempts").delete().eq("hunt_id", huntId);
    await admin.from("hunt_players").delete().eq("hunt_id", huntId);
    await admin.from("hunt_keys").delete().eq("hunt_id", huntId);
    await admin.from("hunts").delete().eq("id", huntId);
  }
  for (const id of [userId, ...others]) if (id) await admin.auth.admin.deleteUser(id);
}
