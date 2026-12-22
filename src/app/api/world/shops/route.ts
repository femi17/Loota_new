import type { NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { shopsFromTiles } from "@/lib/fill-area";

type Spot = { id: number; kind: string; name: string; lng: number; lat: number; metres: number };
const CELL = 0.1; // a square (~11 km) looked up at once, both kinds
/** A square looked up with nothing in it is looked at again after this (the map gains places). */
const LOOK_AGAIN_MS = 30 * 24 * 3600_000;
/** The nearest one is given within this (further: none near; travel to a town). */
const REACH_M = 40_000;

/**
 * GET /api/world/shops?kind=office|store&lng=…&lat=…: the nearest licensing office or shop to a point (owner, 22 Dec
 * 2026: gear and papers are got in person, "go to the license office to register their car, and get driver's license,
 * go to store to buy helmet or flashlight"). From our own places; the first time anyone needs them around here, the
 * map's own tiles over the square (and the squares next to it, if it has none) are read and kept. Null: none near.
 * Signed-in players only; it shares the fill quota (15 a minute).
 */
export async function GET(request: NextRequest) {
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getClaims();
  if (!auth?.claims?.sub) return Response.json({ error: "Not signed in" }, { status: 401 });
  const kind = request.nextUrl.searchParams.get("kind");
  const lng = Number(request.nextUrl.searchParams.get("lng"));
  const lat = Number(request.nextUrl.searchParams.get("lat"));
  if ((kind !== "office" && kind !== "store") || !Number.isFinite(lng) || !Number.isFinite(lat) || Math.abs(lng) > 180 || Math.abs(lat) > 85) {
    return Response.json({ error: "What, where?" }, { status: 400 });
  }
  const { data: allowed } = await supabase.rpc("take_quota", { p_kind: "fill" });
  if (!allowed) return Response.json({ error: "Too many at once: wait a moment" }, { status: 429 });

  const admin = createAdminClient();
  const nearest = async () => {
    const { data } = await admin.rpc("places_near", { p_kinds: [kind], p_lng: lng, p_lat: lat, p_limit: 1 });
    const s = ((data ?? []) as Spot[])[0];
    return s && s.metres <= REACH_M ? { name: s.name, lng: s.lng, lat: s.lat, metres: s.metres } : null;
  };

  // The square the point is in, then (none of this kind there) the 8 around it, nearest first
  const ix = Math.floor(lng / CELL), iy = Math.floor(lat / CELL);
  const squares = [{ ix, iy, d: 0 }];
  for (let dx = -1; dx <= 1; dx++)
    for (let dy = -1; dy <= 1; dy++)
      if (dx || dy) squares.push({ ix: ix + dx, iy: iy + dy, d: Math.hypot((ix + dx + 0.5) * CELL - lng, (iy + dy + 0.5) * CELL - lat) });
  squares.sort((a, b) => a.d - b.d);
  const keyOf = (s: { ix: number; iy: number }) => `${s.ix}_${s.iy}`;
  const { data: looked } = await admin.from("place_lookups").select("cell, kind, looked_at").in("cell", squares.map(keyOf));
  const fresh = (cell: string) =>
    (looked ?? []).some((l) => l.cell === cell && l.kind === kind && Date.now() - Date.parse(l.looked_at) < LOOK_AGAIN_MS);

  let filled = 0;
  for (const sq of squares) {
    if (sq.d > 0) {
      const got = await nearest();
      if (got || filled >= 3) return Response.json({ place: got });
    }
    const cell = keyOf(sq);
    if (fresh(cell)) continue;
    filled++;
    const box = { w: sq.ix * CELL, s: sq.iy * CELL, e: (sq.ix + 1) * CELL, n: (sq.iy + 1) * CELL };
    try {
      const { found, reached } = await shopsFromTiles(box);
      if (!reached) continue; // the tiles unreachable: asked again next time
      const { data: had } = await admin.from("places").select("kind, lng, lat").in("kind", ["office", "store"]).gte("lng", box.w).lt("lng", box.e).gte("lat", box.s).lt("lat", box.n);
      const add = found.filter((f) => !(had ?? []).some((h) => h.kind === f.kind && Math.abs(h.lng - f.lng) < 0.0002 && Math.abs(h.lat - f.lat) < 0.0002));
      if (add.length) await admin.from("places").insert(add);
      const now = new Date().toISOString();
      await admin.from("place_lookups").upsert([
        { cell, kind: "office", looked_at: now, found: found.filter((f) => f.kind === "office").length },
        { cell, kind: "store", looked_at: now, found: found.filter((f) => f.kind === "store").length },
      ]);
    } catch {
      // (the tiles unreachable: on to what's known)
    }
  }
  return Response.json({ place: await nearest() });
}
