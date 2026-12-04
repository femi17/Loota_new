import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";

/**
 * POST /api/device { device }: this device's random ID (kept in the browser) and the network address it plays from,
 * noted for the signed-in player (owner, 4 Dec 2026: "option 3… really works"): the Prizes page shows winners who share a
 * device or network with another account. Fair-play only: nothing is blocked here, and the privacy page says so.
 */
export async function POST(request: Request) {
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getClaims();
  const userId = auth?.claims?.sub;
  if (!userId) return Response.json({ ok: false }, { status: 401 });
  const body = (await request.json().catch(() => null)) as { device?: unknown } | null;
  const device = typeof body?.device === "string" && /^[A-Za-z0-9-]{8,64}$/.test(body.device) ? body.device : null;
  if (!device) return Response.json({ ok: false }, { status: 400 });
  // The address the request came from (Vercel puts the visitor's first)
  const ip = (request.headers.get("x-forwarded-for")?.split(",")[0] ?? request.headers.get("x-real-ip") ?? "").trim().slice(0, 64);
  const { error } = await createAdminClient()
    .from("device_sightings")
    .upsert({ user_id: userId, device, ip, last_at: new Date().toISOString() }, { onConflict: "user_id,device,ip" });
  return Response.json({ ok: !error });
}
