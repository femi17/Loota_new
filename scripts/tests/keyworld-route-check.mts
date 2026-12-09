// The way a tapped walk takes in the key's place (owner, 10 Dec 2026: "I can tap on the house, and the avatar moves
// there which is cool. However, in doing so, the avatar walks into building walls just to get there, it doesn't follow
// any path or walk way"): the town built as the game builds it (src/game/keyworld.ts), and many walks from free spots
// to tapped spots anywhere (on walls, in houses, in a locked yard). Every walk keeps clear of every wall all the way;
// a tap in a small house ends inside it (through its door); a tap in a locked place ends outside it.
//   node --import ./scripts/tests/ts-ext.mjs scripts/tests/keyworld-route-check.mts
// (No browser: the textures draw on a stand-in canvas.)
const ctx = new Proxy({} as Record<string | symbol, unknown>, {
  get: (t, k) => (k in t ? t[k] : () => ({ addColorStop() {}, width: 10 })),
  set: (t, k, v) => ((t[k] = v), true),
});
(globalThis as unknown as { document: unknown }).document = { createElement: () => ({ width: 0, height: 0, getContext: () => ctx }) };
const { buildKeyWorld, BODY } = await import("../../src/game/keyworld.ts");
type Point = { x: number; z: number };

let fails = 0;
const check = (label: string, ok: boolean, extra = "") => {
  if (!ok) fails++;
  console.log(`${ok ? "PASS" : "FAIL"}  ${label}${extra ? `  (${extra})` : ""}`);
};
let seed = 12345;
const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);

const rooms = [
  { id: "shop", name: "The comic book stall", kind: "kitchen", locked: false, chest: false },
  { id: "well", name: "The old well", kind: "cellar", locked: false, chest: false, outdoor: true },
  { id: "yard", name: "The locked yard", kind: "garden", locked: true, chest: false, outdoor: true },
  { id: "noodle", name: "The noodle stall", kind: "kitchen", locked: false, chest: true },
];
const kw = buildKeyWorld(rooms, [], { ground: "city" }, "The test quarter", "seat-1");
kw.setLocked(2, true);

/** Through a wall anywhere along the way (checked every 5 cm, for a body a little thinner than the hunter's)? */
const hitsWall = (from: Point, path: Point[]) => {
  let at = from;
  for (const p of path) {
    const n = Math.ceil(Math.hypot(p.x - at.x, p.z - at.z) / 0.05);
    for (let k = 1; k <= n; k++) if (kw.blocked({ x: at.x + ((p.x - at.x) * k) / n, z: at.z + ((p.z - at.z) * k) / n }, BODY * 0.6)) return true;
    at = p;
  }
  return false;
};
const freeSpot = (): Point => {
  for (;;) {
    const p = { x: (rnd() - 0.5) * 80, z: (rnd() - 0.5) * 80 };
    if (!kw.blocked(p)) return p;
  }
};

// Many walks, from free spots to anywhere (on walls too)
let through = 0, walks = 0, slowest = 0;
for (let i = 0; i < 400; i++) {
  const from = freeSpot();
  const to = { x: (rnd() - 0.5) * 84, z: (rnd() - 0.5) * 84 };
  const t0 = performance.now();
  const path = kw.route(from, to);
  slowest = Math.max(slowest, performance.now() - t0);
  walks++;
  if (hitsWall(from, path)) through++;
}
check("400 tapped walks across the town: none through a wall", through === 0, `${through} of ${walks} through a wall`);
check("…each worked out quickly", slowest < 150, `slowest ${slowest.toFixed(0)} ms`);

// Into the small houses (their boxes), from the start and from across town; and taps right against their walls
const spots = Object.entries(kw.boxSpots());
let inHome = 0, homeWalls = 0, homeTries = 0;
for (const [, spot] of spots) {
  const home = kw.homeAt(spot);
  for (const from of [kw.start, freeSpot(), freeSpot()]) {
    // the box spot, and spots 10–30 cm off it towards each side (on or by the walls inside)
    for (const off of [[0, 0], [0.3, 0], [-0.3, 0], [0, 0.3], [0, -0.3], [1.4, 0], [-1.4, 0], [0, -1.6]]) {
      const to = { x: spot.x + off[0], z: spot.z + off[1] };
      const path = kw.route(from, to);
      homeTries++;
      if (hitsWall(from, path)) homeWalls++;
      const end = path.at(-1) ?? from;
      if (kw.homeAt(end) === home) inHome++;
    }
  }
}
check(`taps inside the small houses (${spots.length} with boxes): never through a wall`, homeWalls === 0, `${homeWalls} of ${homeTries}`);
check("…and the walk ends inside that house (in by its door)", inHome >= homeTries * 0.9, `${inHome} of ${homeTries}`);

// A locked place: tapped inside it, the walk ends outside, never through its gate or walls
const yard = kw.places[2];
const mid = { x: (yard.area.x0 + yard.area.x1) / 2, z: (yard.area.z0 + yard.area.z1) / 2 };
let outside = 0, gateWalls = 0;
for (let i = 0; i < 20; i++) {
  const from = freeSpot();
  if (kw.placeAt(from) === 2) continue;
  const path = kw.route(from, mid);
  if (hitsWall(from, path)) gateWalls++;
  if (kw.placeAt(path.at(-1) ?? from) !== 2) outside++;
}
check("a tap inside a locked place: not through its walls or gate", gateWalls === 0, `${gateWalls} through`);
check("…the walk ends outside it (as near as the way goes)", outside >= 18, `${outside} of 20`);

// A hunter standing right against a wall (inside a house, by its back wall) walks out by the door
const [, firstSpot] = spots[0] ?? [];
if (firstSpot) {
  const against = { x: firstSpot.x, z: firstSpot.z };
  let p = against;
  for (const [dx, dz] of [[0.05, 0], [-0.05, 0], [0, 0.05], [0, -0.05]]) {
    let q = { ...against };
    while (!kw.blocked({ x: q.x + dx, z: q.z + dz }) ) q = { x: q.x + dx, z: q.z + dz };
    if (Math.hypot(q.x - against.x, q.z - against.z) > Math.hypot(p.x - against.x, p.z - against.z)) p = q;
  }
  const out = kw.route(p, kw.start);
  check("from right against a wall inside a house: out by the door, not through the wall", !hitsWall(p, out) && out.length > 1, `${out.length} turns`);
}
console.log(fails ? `${fails} FAILED` : "all passed");
process.exit(fails ? 1 : 0);
