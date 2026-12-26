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
  return waterTiles(keys, z, fetcher);
}

/** The water in a box (west, south, east, north), from every tile it covers. */
async function waterIn([w, s, e, nn]: [number, number, number, number], z: number, fetcher: typeof fetch): Promise<Water> {
  const n = 2 ** z;
  const keys = new Map<string, [number, number]>();
  for (let x = tileX(w, n); x <= tileX(e, n); x++) for (let y = tileY(nn, n); y <= tileY(s, n); y++) keys.set(`${x}/${y}`, [x, y]);
  return waterTiles(keys, z, fetcher);
}

async function waterTiles(keys: Map<string, [number, number]>, z: number, fetcher: typeof fetch): Promise<Water> {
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

/**
 * The Loota boat's way over the water (owner, 26 Dec 2026: "I am on the last road close to the shore. No more road… It
 * says Tarkwa Bay is out on the water"): from the water's edge nearest you (any side, within BOAT_SHORE_M), round the
 * land over the water, to the shore nearest the place, which may itself be out on the water (a bay, a lagoon). The water
 * in a box around both ends is laid on a grid; the boat goes from cell to cell over water, then the way is straightened.
 * `path` runs from you, down to the boat, over the water and ashore; `land` is where it puts you down.
 */
/** A metre walked down to the boat counts as this many sailed, when choosing where it picks you up. */
const WALK_COST = 4;

export type BoatRoute =
  | { ok: true; path: Coord[]; shoreM: number; waterM: number; land: Coord; metres: number }
  | { ok: false; reason: "no_water" | "far_shore" | "drain" | "not_closer"; shoreM?: number };

export async function boatRoute(from: Coord, to: Coord, fetcher: typeof fetch = fetch): Promise<BoatRoute> {
  const dist = distanceM(from, to);
  const midLat = ((from[1] + to[1]) / 2) * (Math.PI / 180);
  const kx = 111320 * Math.cos(midLat);
  const ky = 110574;
  const pad = Math.max(1500, dist * 0.3);
  const w = Math.min(from[0], to[0]) - pad / kx;
  const e = Math.max(from[0], to[0]) + pad / kx;
  const s = Math.min(from[1], to[1]) - pad / ky;
  const n = Math.max(from[1], to[1]) + pad / ky;
  const widthM = (e - w) * kx;
  const heightM = (n - s) * ky;
  const side = Math.max(widthM, heightM);
  const z = side <= 5000 ? 14 : side <= 12_000 ? 13 : 12;
  const water = await waterIn([w, s, e, n], z, fetcher);

  // The grid: a cell is water when its middle is
  const cell = Math.min(120, Math.max(30, Math.hypot(widthM, heightM) / 250));
  const cols = Math.max(1, Math.ceil(widthM / cell));
  const rows = Math.max(1, Math.ceil(heightM / cell));
  const dx = (e - w) / cols;
  const dy = (n - s) / rows;
  const grid = new Uint8Array(cols * rows);
  const tn = 2 ** z;
  const colTile = Array.from({ length: cols }, (_, c) => tileX(w + (c + 0.5) * dx, tn));
  const rowTile = Array.from({ length: rows }, (_, r) => tileY(s + (r + 0.5) * dy, tn));
  if (water.sea.size) for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) if (water.sea.has(`${colTile[c]}/${rowTile[r]}`)) grid[r * cols + c] = 1;
  for (const sh of water.shapes) {
    const r0 = Math.max(0, Math.floor((sh.s - s) / dy - 0.5));
    const r1 = Math.min(rows - 1, Math.ceil((sh.n - s) / dy));
    for (let r = r0; r <= r1; r++) {
      const lat = s + (r + 0.5) * dy;
      const xs: number[] = [];
      for (const ring of sh.rings) {
        for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
          const [xi, yi] = ring[i];
          const [xj, yj] = ring[j];
          if (yi > lat !== yj > lat) xs.push(xi + ((lat - yi) * (xj - xi)) / (yj - yi));
        }
      }
      xs.sort((a, b) => a - b);
      for (let k = 0; k + 1 < xs.length; k += 2) {
        const c0 = Math.max(0, Math.ceil((xs[k] - w) / dx - 0.5));
        const c1 = Math.min(cols - 1, Math.floor((xs[k + 1] - w) / dx - 0.5));
        for (let c = c0; c <= c1; c++) grid[r * cols + c] = 1;
      }
    }
  }
  const centre = (i: number): Coord => [w + ((i % cols) + 0.5) * dx, s + (Math.floor(i / cols) + 0.5) * dy];
  const cellAt = ([lng, lat]: Coord) => {
    const c = Math.min(cols - 1, Math.max(0, Math.floor((lng - w) / dx)));
    const r = Math.min(rows - 1, Math.max(0, Math.floor((lat - s) / dy)));
    return r * cols + c;
  };

  // Where the boat can pick you up: every water cell within BOAT_SHORE_M of you
  const seeds: number[] = [];
  const reachC = Math.ceil(BOAT_SHORE_M / cell) + 1;
  const me = cellAt(from);
  const mc = me % cols;
  const mr = Math.floor(me / cols);
  for (let r = Math.max(0, mr - reachC); r <= Math.min(rows - 1, mr + reachC); r++) {
    for (let c = Math.max(0, mc - reachC); c <= Math.min(cols - 1, mc + reachC); c++) {
      const i = r * cols + c;
      if (grid[i] && distanceM(from, centre(i)) <= BOAT_SHORE_M) seeds.push(i);
    }
  }
  if (!seeds.length) {
    let best = Infinity;
    for (let i = 0; i < grid.length; i++) if (grid[i]) best = Math.min(best, distanceM(from, centre(i)));
    return best < Infinity ? { ok: false, reason: "far_shore", shoreM: best } : { ok: false, reason: "no_water" };
  }

  // Over the water from all of them at once, cheapest first: walking down to the boat costs WALK_COST times a metre
  // sailed, so it picks you up at the water nearest you unless another bit of shore saves a long way round (no
  // squeezing between two land corners)
  const parent = new Int32Array(grid.length).fill(-1);
  const cost = new Float64Array(grid.length).fill(Infinity);
  const done = new Uint8Array(grid.length);
  const heap: number[] = [];
  const push = (i: number) => {
    heap.push(i);
    for (let k = heap.length - 1; k > 0; ) {
      const p = (k - 1) >> 1;
      if (cost[heap[p]] <= cost[heap[k]]) break;
      [heap[p], heap[k]] = [heap[k], heap[p]];
      k = p;
    }
  };
  const pop = () => {
    const top = heap[0];
    const last = heap.pop()!;
    if (heap.length) {
      heap[0] = last;
      for (let k = 0; ; ) {
        const a = 2 * k + 1;
        const b = a + 1;
        let m = k;
        if (a < heap.length && cost[heap[a]] < cost[heap[m]]) m = a;
        if (b < heap.length && cost[heap[b]] < cost[heap[m]]) m = b;
        if (m === k) break;
        [heap[m], heap[k]] = [heap[k], heap[m]];
        k = m;
      }
    }
    return top;
  };
  for (const i of seeds) {
    parent[i] = i;
    cost[i] = distanceM(from, centre(i)) * WALK_COST;
    push(i);
  }
  const steps = [
    [1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1],
  ];
  let land = -1;
  let landFrom = -1;
  let landD = Infinity;
  while (heap.length) {
    const i = pop();
    if (done[i]) continue;
    done[i] = 1;
    const c = i % cols;
    const r = Math.floor(i / cols);
    for (const [ddx, ddy] of steps) {
      const cc = c + ddx;
      const rr = r + ddy;
      if (cc < 0 || rr < 0 || cc >= cols || rr >= rows) continue;
      const j = rr * cols + cc;
      if (!grid[j]) {
        // A shore the boat reaches: the one nearest the place is where it lands
        const d = distanceM(centre(j), to);
        if (d < landD) {
          landD = d;
          land = j;
          landFrom = i;
        }
        continue;
      }
      if (done[j]) continue;
      if (ddx && ddy && !grid[r * cols + cc] && !grid[rr * cols + c]) continue;
      const next = cost[i] + (ddx && ddy ? cell * Math.SQRT2 : cell);
      if (next >= cost[j]) continue;
      cost[j] = next;
      parent[j] = i;
      push(j);
    }
  }
  if (land < 0) return { ok: false, reason: "no_water" };

  // Ashore: at the place itself when it's right there, else the shore nearest it
  const ashore: Coord = landD <= cell * 1.5 ? to : centre(land);
  const walkAfter = distanceM(ashore, to);
  if (walkAfter > dist * 0.6) return { ok: false, reason: "not_closer", shoreM: distanceM(from, centre(seeds[0])) };

  // The cells back to where it picks you up, then straightened: each leg as long as it stays on water
  const cells: number[] = [];
  for (let i = landFrom; ; i = parent[i]) {
    cells.push(i);
    if (parent[i] === i) break;
  }
  cells.reverse();
  const wet = (a: Coord, b: Coord) => {
    const count = Math.max(1, Math.ceil(distanceM(a, b) / (cell / 2)));
    for (let k = 1; k < count; k++) {
      const f = k / count;
      if (!grid[cellAt([a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f])]) return false;
    }
    return true;
  };
  const way: Coord[] = [centre(cells[0])];
  for (let i = 0; i < cells.length - 1; ) {
    let j = cells.length - 1;
    while (j > i + 1 && !wet(centre(cells[i]), centre(cells[j]))) j--;
    way.push(centre(cells[j]));
    i = j;
  }
  // (the server takes up to 80 points)
  while (way.length > 76) for (let k = way.length - 2; k > 0; k -= 2) way.splice(k, 1);
  let waterM = 0;
  for (let k = 1; k < way.length; k++) waterM += distanceM(way[k - 1], way[k]);
  waterM += distanceM(way[way.length - 1], ashore);
  if (waterM < BOAT_WATER_M) return { ok: false, reason: "drain", shoreM: distanceM(from, way[0]) };
  const path: Coord[] = [from, ...way, ashore];
  let metres = 0;
  for (let k = 1; k < path.length; k++) metres += distanceM(path[k - 1], path[k]);
  return { ok: true, path, shoreM: distanceM(from, way[0]), waterM, land: ashore, metres };
}
