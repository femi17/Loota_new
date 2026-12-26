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
  const box: Box = [
    Math.min(from[0], to[0]) - pad / kx,
    Math.min(from[1], to[1]) - pad / ky,
    Math.max(from[0], to[0]) + pad / kx,
    Math.max(from[1], to[1]) + pad / ky,
  ];
  const side = Math.max((box[2] - box[0]) * kx, (box[3] - box[1]) * ky);
  const z = side <= 5000 ? 14 : side <= 12_000 ? 13 : 12;
  const diag = Math.hypot((box[2] - box[0]) * kx, (box[3] - box[1]) * ky);
  // A rough way first, over the whole box (coarser tiles and squares for a long trip)
  const rough = searchWater(await waterIn(box, z, fetcher), box, Math.min(120, Math.max(30, diag / 250)), from, to);
  if (!rough.ok || (z === 14 && rough.cell <= 25)) return finish(rough, from);
  // Then again, close up, on the most detailed tiles (the ones the map draws) along a strip round the rough way, so it
  // never cuts over a spit of land or a corner the coarse squares missed (owner, 26 Dec 2026: "the boat sometimes cross
  // lands, it should solely travel on water")
  const n = 2 ** 14;
  const keys = new Map<string, [number, number]>();
  const around = (p: Coord, m: number) => {
    for (const [ox, oy] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1], [0.7, 0.7], [0.7, -0.7], [-0.7, 0.7], [-0.7, -0.7]]) {
      const x = tileX(p[0] + (ox * m) / kx, n);
      const y = tileY(p[1] + (oy * m) / ky, n);
      keys.set(`${x}/${y}`, [x, y]);
    }
  };
  around(from, BOAT_SHORE_M);
  around(to, 600);
  for (let k = 1; k < rough.cells.length; k++) {
    const a = rough.cells[k - 1];
    const b = rough.cells[k];
    const parts = Math.max(1, Math.ceil(distanceM(a, b) / 300));
    for (let q = 0; q <= parts; q++) around([a[0] + ((b[0] - a[0]) * q) / parts, a[1] + ((b[1] - a[1]) * q) / parts], STRIP_M);
  }
  if (keys.size > 90) return finish(rough, from); // (a very long winding way: the rough one)
  let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
  for (const [x, y] of keys.values()) {
    x0 = Math.min(x0, x);
    x1 = Math.max(x1, x);
    y0 = Math.min(y0, y);
    y1 = Math.max(y1, y);
  }
  const fine: Box = [tileLng(x0, n), tileLat(y1 + 1, n), tileLng(x1 + 1, n), tileLat(y0, n)];
  const fineDiag = Math.hypot((fine[2] - fine[0]) * kx, (fine[3] - fine[1]) * ky);
  // (squares outside the strip's tiles count as land: the boat stays in the strip)
  return finish(searchWater(await waterTiles(keys, 14, fetcher), fine, Math.min(40, Math.max(15, fineDiag / 700)), from, to, true), from);
}

/** How far either side of the rough way the close-up search may go. */
const STRIP_M = 700;
/** Each metre in a square beside the shore counts as this many: the boat keeps off the land where it can. */
const SHORE_COST = 1.6;

type Box = [number, number, number, number];
const tileLng = (x: number, n: number) => (x / n) * 360 - 180;
const tileLat = (y: number, n: number) => (Math.atan(Math.sinh(Math.PI * (1 - (2 * y) / n))) * 180) / Math.PI;

type Search =
  | { ok: true; way: Coord[]; cells: Coord[]; ashore: Coord; cell: number }
  | { ok: false; reason: "no_water" | "far_shore" | "not_closer"; shoreM?: number };

function finish(r: Search, from: Coord): BoatRoute {
  if (!r.ok) return r;
  const { way, ashore } = r;
  let waterM = 0;
  for (let k = 1; k < way.length; k++) waterM += distanceM(way[k - 1], way[k]);
  waterM += distanceM(way[way.length - 1], ashore);
  if (waterM < BOAT_WATER_M) return { ok: false, reason: "drain", shoreM: distanceM(from, way[0]) };
  const path: Coord[] = [from, ...way, ashore];
  let metres = 0;
  for (let k = 1; k < path.length; k++) metres += distanceM(path[k - 1], path[k]);
  return { ok: true, path, shoreM: distanceM(from, way[0]), waterM, land: ashore, metres };
}

/** The water laid on a grid of `cellM` squares over `box`; the boat's way across it (see boatRoute). */
function searchWater(water: Water, [w, s, e, n]: Box, cellM: number, from: Coord, to: Coord, whole = false): Search {
  const dist = distanceM(from, to);
  const midLat = ((s + n) / 2) * (Math.PI / 180);
  const widthM = (e - w) * 111320 * Math.cos(midLat);
  const heightM = (n - s) * 110574;
  // The grid. Rough: a cell is water when its middle is. Close up (`whole`): only when it's water all the way across,
  // on four lines through it, so a thin spit or jetty between two cells' middles still stops the boat. The water on each
  // line is joined up first from every shape and sea tile, so the tiles' own edges don't make walls.
  const cell = cellM;
  const cols = Math.max(1, Math.ceil(widthM / cell));
  const rows = Math.max(1, Math.ceil(heightM / cell));
  const dx = (e - w) / cols;
  const dy = (n - s) / rows;
  const grid = new Uint8Array(cols * rows);
  const tn = 2 ** water.z;
  const seaRows = new Map<number, number[]>(); // tile row → the sea tiles' columns in it
  for (const key of water.sea) {
    const [x, y] = key.split("/").map(Number);
    const list = seaRows.get(y);
    if (list) list.push(x);
    else seaRows.set(y, [x]);
  }
  const lines = whole ? [0.125, 0.375, 0.625, 0.875] : [0.5];
  const count = new Uint8Array(cols);
  for (let r = 0; r < rows; r++) {
    count.fill(0);
    for (const at of lines) {
      const lat = s + (r + at) * dy;
      const spans: [number, number][] = [];
      for (const x of seaRows.get(tileY(lat, tn)) ?? []) spans.push([tileLng(x, tn), tileLng(x + 1, tn)]);
      for (const sh of water.shapes) {
        if (lat < sh.s || lat > sh.n) continue;
        const xs: number[] = [];
        for (const ring of sh.rings) {
          for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
            const [xi, yi] = ring[i];
            const [xj, yj] = ring[j];
            if (yi > lat !== yj > lat) xs.push(xi + ((lat - yi) * (xj - xi)) / (yj - yi));
          }
        }
        xs.sort((p, q) => p - q);
        for (let k = 0; k + 1 < xs.length; k += 2) spans.push([xs[k], xs[k + 1]]);
      }
      spans.sort((p, q) => p[0] - q[0]);
      const joined: [number, number][] = [];
      for (const sp of spans) {
        const last = joined[joined.length - 1];
        if (last && sp[0] <= last[1] + dx * 1e-3) last[1] = Math.max(last[1], sp[1]);
        else joined.push([sp[0], sp[1]]);
      }
      for (const [x0, x1] of joined) {
        // whole: the cell's edges inside the water; rough: its middle
        const c0 = Math.max(0, Math.ceil((x0 - w) / dx - (whole ? 0 : 0.5)));
        const c1 = Math.min(cols - 1, Math.floor((x1 - w) / dx - (whole ? 1 : 0.5)));
        for (let c = c0; c <= c1; c++) count[c]++;
      }
    }
    for (let c = 0; c < cols; c++) if (count[c] === lines.length) grid[r * cols + c] = 1;
  }
  const centre = (i: number): Coord => [w + ((i % cols) + 0.5) * dx, s + (Math.floor(i / cols) + 0.5) * dy];
  const cellAt = ([lng, lat]: Coord) => {
    const c = Math.min(cols - 1, Math.max(0, Math.floor((lng - w) / dx)));
    const r = Math.min(rows - 1, Math.max(0, Math.floor((lat - s) / dy)));
    return r * cols + c;
  };
  /** Beside the shore: a square of land next to it (the boat keeps off it where it can). */
  const byShore = (i: number) => {
    const c = i % cols;
    const r = Math.floor(i / cols);
    return (c > 0 && !grid[i - 1]) || (c < cols - 1 && !grid[i + 1]) || (r > 0 && !grid[i - cols]) || (r < rows - 1 && !grid[i + cols]);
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
      if (ddx && ddy && (!grid[r * cols + cc] || !grid[rr * cols + c])) continue; // never cut a land corner
      const next = cost[i] + (ddx && ddy ? cell * Math.SQRT2 : cell) * (byShore(j) ? SHORE_COST : 1);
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
  /** A straight leg on water all the way: every square it passes over (checked each third of a square). */
  const wet = (a: Coord, b: Coord) => {
    const count = Math.max(1, Math.ceil(distanceM(a, b) / (cell / 3)));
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
  // (the server takes up to 80 points) Fewer: drop a corner only where the shortcut stays on water
  for (let pass = 0; way.length > 76 && pass < 20; pass++) {
    for (let k = way.length - 2; k > 0 && way.length > 76; k -= 2) if (wet(way[k - 1], way[k + 1])) way.splice(k, 1);
  }
  while (way.length > 76) for (let k = way.length - 2; k > 0 && way.length > 76; k -= 2) way.splice(k, 1);
  return { ok: true, way, cells: cells.map(centre), ashore, cell };
}
