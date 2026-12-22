/**
 * A hunt's area as an outline (owner, 22 Dec 2026: supply drops "within the state" for a state hunt, within the country
 * for a nationwide one, anywhere for a worldwide one): the state's or country's boundary from OpenStreetMap
 * (Nominatim), simplified to about 200 m for a state and 500 m for a country, kept on the hunt as `area_shape` and
 * checked in the database by `public.in_area`. No outline for a worldwide hunt.
 *
 * Kept free of imports so a plain node script (scripts/hunt-area-shape.mjs) can use it too.
 */
export type AreaShape = { box: [number, number, number, number]; rings: number[][] };
type Area = { region: string; area_country?: string | null; area_state?: string | null };
type Found = { addresstype?: string; geojson?: { type: string; coordinates: unknown } };

/** OpenStreetMap's search services ask every app to identify itself. */
const USER_AGENT = "Loota/0.1 (real-map treasure hunt game)";

/** The outline for a state or country hunt; null for a worldwide one, or when the map has no boundary for it. */
export async function fetchAreaShape(area: Area): Promise<AreaShape | null> {
  const country = area.area_country?.toUpperCase();
  if (!country || (area.region !== "state" && area.region !== "country")) return null;
  const state = area.region === "state" ? area.area_state?.trim() : null;
  if (area.region === "state" && !state) return null;
  const want = state ? "state" : "country";
  const q = state ? `state=${encodeURIComponent(state)}&countrycodes=${country.toLowerCase()}` : `country=${country}`;
  const threshold = state ? 0.002 : 0.005;
  const url = `https://nominatim.openstreetmap.org/search?format=jsonv2&limit=5&polygon_geojson=1&polygon_threshold=${threshold}&${q}`;
  const res = await fetch(url, { headers: { "User-Agent": USER_AGENT }, signal: AbortSignal.timeout(10000) });
  if (!res.ok) throw new Error(`nominatim ${res.status}`);
  const found = (await res.json()) as Found[];
  // The boundary itself (a state's search can also find a city of the same name: Lagos the city, Lagos the state).
  const hit =
    found.find((f) => f.addresstype === want && (f.geojson?.type === "Polygon" || f.geojson?.type === "MultiPolygon")) ??
    (state ? found.find((f) => /^(state|province|region)$/.test(f.addresstype ?? "") && (f.geojson?.type === "Polygon" || f.geojson?.type === "MultiPolygon")) : undefined);
  if (!hit?.geojson) return null;
  const polygons = (hit.geojson.type === "Polygon" ? [hit.geojson.coordinates] : hit.geojson.coordinates) as number[][][][];
  const rings: number[][] = [];
  let w = Infinity, s = Infinity, e = -Infinity, n = -Infinity;
  for (const polygon of polygons) {
    for (const ring of polygon) {
      if (ring.length < 4) continue;
      const flat: number[] = [];
      for (const [lng, lat] of ring) {
        flat.push(Math.round(lng * 1e5) / 1e5, Math.round(lat * 1e5) / 1e5);
        w = Math.min(w, lng);
        e = Math.max(e, lng);
        s = Math.min(s, lat);
        n = Math.max(n, lat);
      }
      rings.push(flat);
    }
  }
  if (!rings.length) return null;
  const r = (x: number) => Math.round(x * 1e5) / 1e5;
  return { box: [r(w), r(s), r(e), r(n)], rings };
}
