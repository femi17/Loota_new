// Look places up on the game's own map search (through the live site, like story:import), to try names before writing
// them into a story:  node scripts/story-engine/lookup.mjs "Cocoa House Ibadan" "First Storey Building Badagry" …
// Prints what each finds (name and spot), and the distance in metres from the first one.
import { createHmac } from "node:crypto";
process.loadEnvFile(".env.local");
const site = process.env.STORY_CHECK_SITE ?? "https://loota-plum.vercel.app";
const pass = createHmac("sha256", process.env.SUPABASE_SECRET_KEY).update(`loota story map check ${new Date().toISOString().slice(0, 10)}`).digest("hex");
const metres = (a, b) => Math.round(Math.hypot((a.lng - b.lng) * 111320 * Math.cos((a.lat * Math.PI) / 180), (a.lat - b.lat) * 110574));
let first = null;
for (const q of process.argv.slice(2)) {
  const res = await fetch(`${site}/api/admin/map-check?q=${encodeURIComponent(q)}`, { headers: { Authorization: `Bearer ${pass}` }, signal: AbortSignal.timeout(70_000) }).catch((e) => ({ ok: false, status: e.message }));
  const spot = res.ok ? (await res.json()).spot : undefined;
  if (spot && !first) first = spot;
  console.log(`${q.padEnd(44)} ${spot === undefined ? `ERROR ${res.status}` : spot ? `${spot.name} | ${spot.lat.toFixed(5)},${spot.lng.toFixed(5)}${first && first !== spot ? ` | ${metres(first, spot)} m` : ""}` : "NOT FOUND"}`);
}
