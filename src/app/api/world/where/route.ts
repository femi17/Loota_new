import type { NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";

/** OpenStreetMap's search services ask every app to identify itself. */
const USER_AGENT = "Loota/0.1 (real-map treasure hunt game)";
const known = new Map<string, { where: string | null }>();

type PhotonPlace = {
  name?: string;
  type?: string;
  street?: string;
  district?: string;
  locality?: string;
  city?: string;
  county?: string;
  state?: string;
  country?: string;
};

/** "Allen Avenue, Ikeja, Lagos": the street, the part of town, the state (each once, the ones it knows). */
function whereWords(p: PhotonPlace): string | null {
  const street = p.street ?? (p.type === "street" ? p.name : undefined);
  const town = p.district ?? p.locality ?? p.city ?? p.county;
  const parts: string[] = [];
  for (const part of [street, town, p.state]) {
    const t = part?.trim();
    if (t && !parts.some((x) => x.toLowerCase() === t.toLowerCase())) parts.push(t);
  }
  return parts.length ? parts.join(", ") : (p.name ?? p.country ?? null);
}

/**
 * GET /api/world/where?lng=…&lat=…: where a point is, in words ({ where: "Allen Avenue, Ikeja, Lagos" }), for the Eye of
 * the Djinn's card (owner, 23 Dec 2026: "showing the state or street name they are in"). Kept per ~100 m square.
 * Signed-in players only.
 */
export async function GET(request: NextRequest) {
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getClaims();
  if (!auth?.claims?.sub) return Response.json({ error: "Not signed in" }, { status: 401 });
  const lng = Number(request.nextUrl.searchParams.get("lng"));
  const lat = Number(request.nextUrl.searchParams.get("lat"));
  if (!Number.isFinite(lng) || !Number.isFinite(lat) || Math.abs(lng) > 180 || Math.abs(lat) > 90) {
    return Response.json({ error: "Where?" }, { status: 400 });
  }
  const key = `${lng.toFixed(3)},${lat.toFixed(3)}`;
  const hit = known.get(key);
  if (hit) return Response.json(hit);
  try {
    const res = await fetch(`https://photon.komoot.io/reverse?lon=${lng}&lat=${lat}&lang=en&limit=1`, {
      headers: { "User-Agent": USER_AGENT },
      signal: AbortSignal.timeout(6000),
    });
    if (!res.ok) throw new Error(`photon ${res.status}`);
    const p = ((await res.json()) as { features: { properties: PhotonPlace }[] }).features[0]?.properties;
    const found = { where: p ? whereWords(p) : null };
    if (known.size > 5000) known.clear();
    known.set(key, found);
    return Response.json(found);
  } catch {
    return Response.json({ error: "Couldn't tell just now" }, { status: 503 });
  }
}
