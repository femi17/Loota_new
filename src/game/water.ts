/**
 * Where the water is, for the Loota boat (owner, 26 Dec 2026: "include loota boat, so users can travel on way to the other
 * side should they need to cross"). From the map's own tiles (OpenFreeMap, OpenMapTiles' "water" layer: sea, lagoons,
 * lakes, rivers drawn as areas), fetched along the line the boat would sail, so the whole crossing is known, not only what
 * is on screen. A tile the service has nothing for (204) is open sea.
 */
import { VectorTile } from "@mapbox/vector-tile";
import { PbfReader } from "pbf";
import { distanceM, type Coord } from "./geo";
import { BOAT_SHORE_M, BOAT_WATER_M } from "./transit";

const TILES = "https://tiles.openfreemap.org/planet";
/** The most detailed tiles for a short crossing; coarser for a long one, so it stays a handful of tiles. */
const zoomFor = (metres: number) => (metres <= 4000 ? 14 : metres <= 10_000 ? 13 : 12);
const STEP_M = 20;

type Ring = Coord[];
/** An area of water: its outline and any islands in it, with its box to skip it quickly. */
type Shape = { rings: Ring[]; w: number; s: number; e: number; n: number };
/** What's known about the water around a line: the shapes, and tiles that were open sea. */
export type Water = { shapes: Shape[]; sea: Set<string>; z: number };

let template: { url: string; at: number } | null = null;
async function tileTemplate(fetcher: typeof fetch) {
  // The current build's address, from the service's own description (it moves with each weekly build).
  if (!template || Date.now() - template.at > 6 * 3600_000) {
    const res = await fetcher(TILES);
    if (!res.ok) throw new Error(`tiles ${res.status}`);
    template = { url: ((await res.json()) as { tiles: string[] }).tiles[0], at: Date.now() };
  }
  return template.url;
}

const tileX = (lng: number, n: number) => Math.floor(((lng + 180) / 360) * n);
const tileY = (lat: number, n: number) => Math.floor(((1 - Math.log(Math.tan((lat * Math.PI) / 180) + 1 / Math.cos((lat * Math.PI) / 180)) / Math.PI) / 2) * n);

/** Points every STEP_M along the line (at most 1,000), with how far along each is. */
export function samples(from: Coord, to: Coord) {
  const total = distanceM(from, to);
  const count = Math.max(1, Math.min(1000, Math.ceil(total / STEP_M)));
  const out: { at: Coord; m: number }[] = [];
  for (let i = 0; i <= count; i++) {
    const f = i / count;
    out.push({ at: [from[0] + (to[0] - from[0]) * f, from[1] + (to[1] - from[1]) * f], m: total * f });
  }
  return out;
}

/** The water along the line from `from` to `to`, from the tiles it passes over. Throws if the tiles can't be had. */
export async function waterAlong(from: Coord, to: Coord, fetcher: typeof fetch = fetch): Promise<Water> {
  const z = zoomFor(distanceM(from, to));
  const n = 2 ** z;
  const keys = new Map<string, [number, number]>();
  for (const { at } of samples(from, to)) {
    const x = tileX(at[0], n);
    const y = tileY(at[1], n);
    keys.set(`${x}/${y}`, [x, y]);
  }
  const url = await tileTemplate(fetcher);
  const shapes: Shape[] = [];
  const sea = new Set<string>();
  await Promise.all(
    [...keys].map(async ([key, [x, y]]) => {
      const res = await fetcher(url.replace("{z}", String(z)).replace("{x}", String(x)).replace("{y}", String(y)));
      if (res.status === 204 || res.status === 404) {
        sea.add(key);
        return;
      }
      if (!res.ok) throw new Error(`tile ${res.status}`);
      const layer = new VectorTile(new PbfReader(new Uint8Array(await res.arrayBuffer()))).layers.water;
      for (let i = 0; i < (layer?.length ?? 0); i++) {
        const g = layer.feature(i).toGeoJSON(x, y, z).geometry;
        const polys = g.type === "Polygon" ? [g.coordinates] : g.type === "MultiPolygon" ? g.coordinates : [];
        for (const rings of polys as Ring[][]) {
          let w = Infinity, s = Infinity, e = -Infinity, nn = -Infinity;
          for (const [lng, lat] of rings[0] ?? []) {
            w = Math.min(w, lng);
            e = Math.max(e, lng);
            s = Math.min(s, lat);
            nn = Math.max(nn, lat);
          }
          if (rings.length) shapes.push({ rings, w, s, e, n: nn });
        }
      }
    }),
  );
  return { shapes, sea, z };
}

function inRing(ring: Ring, lng: number, lat: number) {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i];
    const [xj, yj] = ring[j];
    if (yi > lat !== yj > lat && lng < ((xj - xi) * (lat - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

/** Is this point on water? */
export function isWater(water: Water, [lng, lat]: Coord) {
  const n = 2 ** water.z;
  if (water.sea.has(`${tileX(lng, n)}/${tileY(lat, n)}`)) return true;
  for (const sh of water.shapes) {
    if (lng < sh.w || lng > sh.e || lat < sh.s || lat > sh.n) continue;
    // Inside the outline and not on an island in it (the tiles cut shapes at their edges; any piece will do)
    if (inRing(sh.rings[0], lng, lat) && !sh.rings.slice(1).some((r) => inRing(r, lng, lat))) return true;
  }
  return false;
}

/**
 * Can the boat take you straight from `from` towards `to`? The water must start within BOAT_SHORE_M of you and run for at
 * least BOAT_WATER_M. `land` is where it puts you ashore: a little past the last water on the way, or `to` itself when
 * that's on the water's edge or the water runs right up to it.
 */
export type Crossing =
  | { ok: true; shoreM: number; waterM: number; land: Coord; landM: number }
  | { ok: false; reason: "no_water" | "far_shore" | "drain" | "into_water"; shoreM?: number };

export function crossing(water: Water, from: Coord, to: Coord): Crossing {
  const pts = samples(from, to);
  const wet = pts.map((p) => isWater(water, p.at));
  const first = wet.indexOf(true);
  if (first < 0) return { ok: false, reason: "no_water" };
  const shoreM = pts[first].m;
  if (shoreM > BOAT_SHORE_M) return { ok: false, reason: "far_shore", shoreM };
  const step = pts.length > 1 ? pts[1].m : 0;
  const waterM = wet.filter(Boolean).length * step;
  if (waterM < BOAT_WATER_M) return { ok: false, reason: "drain", shoreM };
  const last = wet.lastIndexOf(true);
  if (last === pts.length - 1) {
    // The water runs right up to where you're going: fine if that's the edge (a jetty, a beach), not out at sea.
    if (isWater(water, to) && wet.slice(-4).every(Boolean)) return { ok: false, reason: "into_water", shoreM };
    return { ok: true, shoreM, waterM, land: to, landM: pts[last].m };
  }
  // Ashore about 40 m past the last water (the game then steps onto the nearest road)
  const ashore = pts[Math.min(pts.length - 1, last + 2)];
  return { ok: true, shoreM, waterM, land: ashore.at, landM: ashore.m };
}
