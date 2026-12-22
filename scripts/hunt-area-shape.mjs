// Give state and country hunts their area's outline (hunts.area_shape), so supply drops land inside the state or
// country (owner, 22 Dec 2026). New hunts get it when they're made (src/app/admin/actions.ts); this fills hunts made
// before, or one whose fetch failed.
//   node scripts/hunt-area-shape.mjs            every hunt not yet over that has a state or country and no outline
//   node scripts/hunt-area-shape.mjs <hunt id>  that hunt (fetched again)
import { createRequire } from "node:module";
import { fetchAreaShape } from "../src/lib/area-shape.ts";
const app = createRequire(new URL("../package.json", import.meta.url));
const { createClient } = app("@supabase/supabase-js");
process.loadEnvFile(new URL("../.env.local", import.meta.url));
const admin = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SECRET_KEY, { auth: { persistSession: false } });

const one = process.argv[2];
let q = admin.from("hunts").select("id, title, region, area_country, area_state");
q = one ? q.eq("id", one) : q.in("region", ["state", "country"]).is("area_shape", null).gt("ends_at", new Date().toISOString());
const { data: hunts, error } = await q;
if (error) throw error;
if (!hunts.length) console.log("No hunt needs an outline.");
for (const h of hunts) {
  const shape = await fetchAreaShape(h);
  const where = h.region === "state" ? `${h.area_state}, ${h.area_country}` : h.region === "country" ? h.area_country : "worldwide";
  if (!shape) {
    console.log(`${h.title}: ${where}: no outline${h.region === "world" ? " (worldwide: none needed)" : " found"}`);
  } else {
    const { error: upErr } = await admin.from("hunts").update({ area_shape: shape }).eq("id", h.id);
    if (upErr) throw upErr;
    const points = shape.rings.reduce((t, r) => t + r.length / 2, 0);
    console.log(`${h.title}: ${where}: outline saved (${shape.rings.length} ring${shape.rings.length === 1 ? "" : "s"}, ${points} points, box ${shape.box.join(", ")})`);
  }
  await new Promise((r) => setTimeout(r, 1100)); // OpenStreetMap asks for one request a second
}
