// Grammar's hearts in the Key Trial (owner, 21 Dec 2026: "if 2 misses before the end of all the questions. It is
// counted as all fails"), through the real database and the game's server (the dev server must be running). A test hunt
// (admins only) with two grammar keys at one spot. Key 1: a miss leaves one heart and the same question; the rest right
// wins the key. Key 2: two misses fail the trial at once and throw the hunter about 2 km. The hunt and the temporary
// player (an admin who can't win prizes) are deleted.
//   node scripts/tests/trial-grammar-hearts-api-test.mjs
import { createRequire } from "node:module";
const app = createRequire(new URL("../../package.json", import.meta.url));
const { createClient } = app("@supabase/supabase-js");
const { createServerClient } = app("@supabase/ssr");
process.loadEnvFile(new URL("../../.env.local", import.meta.url));
const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const admin = createClient(url, process.env.SUPABASE_SECRET_KEY, { auth: { persistSession: false } });
const ago = (s) => new Date(Date.now() - s * 1000).toISOString();
let id = null, huntId = null;
let fails = 0;
const check = (label, ok, extra = "") => { if (!ok) fails++; console.log(`${ok ? "PASS" : "FAIL"}  ${label}${extra ? `  (${extra})` : ""}`); };
const spot = { lng: 3.378214, lat: 6.500147 }; // on a road in Yaba

try {
  const email = `hearts-${Date.now()}@example.com`, password = `T3st-${Math.random().toString(36).slice(2)}!`;
  const { data } = await admin.auth.admin.createUser({ email, password, email_confirm: true });
  id = data.user.id;
  await admin.from("profiles").update({ is_admin: true, prize_eligible: false, home_lng: spot.lng, home_lat: spot.lat, home_set_at: new Date().toISOString() }).eq("id", id);
  await admin.from("player_positions").upsert({ user_id: id, lng: spot.lng, lat: spot.lat, mode: "walk", energy: 100, updated_at: ago(30) });
  const { data: hunt, error } = await admin.from("hunts")
    .insert({ title: "🧪 Grammar hearts test (automated)", prize: "none", winners: 1, starts_at: ago(600), ends_at: new Date(Date.now() + 3600e3).toISOString(), published: true, all_day: true, test_only: true })
    .select("id").single();
  if (error) throw error;
  huntId = hunt.id;
  const key = (n) => ({ hunt_id: huntId, n, riddle: `Test key ${n}.`, category: "maths", trial_kind: "grammar", area_lng: spot.lng, area_lat: spot.lat, area_radius_m: 800, spot_lng: spot.lng, spot_lat: spot.lat });
  await admin.from("hunt_keys").insert([key(1), key(2), key(3)]);
  await admin.from("hunt_players").insert({ hunt_id: huntId, user_id: id });

  const jar = new Map();
  const c = createServerClient(url, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY, { cookies: {
    getAll: () => [...jar].map(([n, value]) => ({ name: n, value })),
    setAll: (list) => list.forEach(({ name: n, value }) => (value ? jar.set(n, value) : jar.delete(n))) } });
  await c.auth.signInWithPassword({ email, password });
  const cookie = [...jar].map(([n, v]) => `${n}=${v}`).join("; ");
  const post = async (path, body) => {
    const res = await fetch(`http://localhost:3000${path}`, { method: "POST", headers: { cookie, "content-type": "application/json" }, body: body ? JSON.stringify(body) : undefined });
    return res.json();
  };
  const search = async () => {
    await admin.from("hunt_players").update({ last_search_at: null }).eq("hunt_id", huntId).eq("user_id", id);
    await admin.from("player_positions").update({ lng: spot.lng, lat: spot.lat, updated_at: ago(30) }).eq("user_id", id);
    return (await c.rpc("search_here", { p_hunt: huntId, p_lng: spot.lng, p_lat: spot.lat, p_mode: "walk" })).data;
  };
  const open = async (n) => {
    const r = await search();
    const p = await post("/api/trial/puzzle");
    const { data: t } = await admin.from("trial_attempts").select("solution, lives").eq("id", p.attempt).single();
    check(`key ${n}: a grammar trial with two hearts`, r?.result === "trial" && p.puzzleKind === "grammar" && p.lives === 2 && t.lives === 2, `${r?.result}, ${p.puzzleKind}, lives ${p.lives}`);
    const wrong = (i) => (Number(t.solution[i]) + 1) % Math.max(2, p.puzzle.items[i].options.length);
    return { p, sol: t.solution, wrong };
  };

  // Key 1: one miss, then all right
  {
    const { p, sol, wrong } = await open(1);
    const m = await post("/api/trial/check", { attempt: p.attempt, index: 0, answer: wrong(0) });
    check("…a miss: not right, one heart left, still playing", m?.ok && m.right === false && m.livesLeft === 1 && m.out === false, JSON.stringify(m));
    for (let i = 0; i < sol.length; i++) {
      const r = await post("/api/trial/check", { attempt: p.attempt, index: i, answer: Number(sol[i]) });
      if (!r?.right) check(`…question ${i + 1} right`, false, JSON.stringify(r));
    }
    const s = await post("/api/trial/solve", { attempt: p.attempt, answer: sol.map(Number) });
    check("…then every question right: Key 1", s?.result === "key" && s.keysHeld === 1, JSON.stringify(s).slice(0, 120));
  }

  // Key 2: two misses fail the trial at once (thrown about 2 km)
  {
    const { p, sol, wrong } = await open(2);
    await post("/api/trial/check", { attempt: p.attempt, index: 0, answer: wrong(0) });
    await post("/api/trial/check", { attempt: p.attempt, index: 0, answer: Number(sol[0]) });
    const out = await post("/api/trial/check", { attempt: p.attempt, index: 1, answer: wrong(1) });
    check("…a second miss: no hearts left, the trial fails", out?.ok && out.out === true && out.livesLeft === 0 && out.result?.result === "failed", JSON.stringify(out).slice(0, 160));
    const { data: t } = await admin.from("trial_attempts").select("status").eq("id", p.attempt).single();
    check("…the trial is over on the server", t.status !== "active", t.status);
    const after = await post("/api/trial/check", { attempt: p.attempt, index: 1, answer: Number(sol[1]) });
    check("…no more answers taken", after?.ok === false, JSON.stringify(after));
    const { data: pos } = await admin.from("player_positions").select("lng, lat").eq("user_id", id).single();
    const away = Math.hypot((pos.lng - spot.lng) * 110400, (pos.lat - spot.lat) * 110574);
    check("…thrown about 2 km from the key", away >= 1450 && away <= 2550, `${Math.round(away)} m`);
  }

  // Key 2 again: a wrong whole answer sent straight to /api/trial/solve (skipping the checks) also costs a heart
  {
    const { p, sol } = await open(2);
    const bad = sol.map((v, i) => (i === 0 ? (Number(v) + 1) % Math.max(2, p.puzzle.items[0].options.length) : Number(v)));
    const w = await post("/api/trial/solve", { attempt: p.attempt, answer: bad });
    check("…a wrong answer to solve: a heart gone", w?.result === "wrong" && w.lives === 1, JSON.stringify(w).slice(0, 120));
    const f = await post("/api/trial/solve", { attempt: p.attempt, answer: bad });
    check("…and a second: the trial fails", f?.result === "failed" && f.reason === "wrong", JSON.stringify(f).slice(0, 120));
  }
} catch (e) {
  fails++;
  console.log("ERROR", e);
} finally {
  if (huntId) {
    await admin.from("hunts").update({ published: false }).eq("id", huntId);
    await admin.from("trial_attempts").delete().eq("hunt_id", huntId);
    await admin.from("hunt_bonuses").delete().eq("hunt_id", huntId);
    await admin.from("hunt_events").delete().eq("hunt_id", huntId);
    await admin.from("hunt_players").delete().eq("hunt_id", huntId);
    await admin.from("hunt_keys").delete().eq("hunt_id", huntId);
    await admin.from("hunts").delete().eq("id", huntId);
  }
  if (id) await admin.auth.admin.deleteUser(id);
  console.log(`hunt and test player deleted; ${fails ? `${fails} FAILED` : "all passed"}`);
  process.exit(fails ? 1 : 0);
}
