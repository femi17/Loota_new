import type { NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";

/** Where help requests go (owner, 23 Dec 2026: "the issue should be sent to the support@playloota.com"). */
const SUPPORT = process.env.SUPPORT_EMAIL || "support@playloota.com";
/** Requests a player may send in an hour (keeps one player from using up the day's emails). */
const PER_HOUR = 5;

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
const lagos = (d: Date) => d.toLocaleString("en-NG", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit", second: "2-digit", timeZone: "Africa/Lagos" });

/**
 * POST /api/help { message, stuck, screen }: a player's "Get help" from the game's ? drawer. The server adds what we
 * need to help without asking them: who they are, the hunt they're in and the key they're on, where they are on the map,
 * how they're travelling, their phone or browser. Saved in help_requests and emailed to support, replying to the player.
 * Test accounts (@example.com) are saved but never emailed.
 */
export async function POST(request: NextRequest) {
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getClaims();
  const id = auth?.claims?.sub;
  if (!id) return Response.json({ error: "Please sign in again." }, { status: 401 });
  const email = typeof auth.claims.email === "string" ? auth.claims.email : null;

  const body = (await request.json().catch(() => null)) as { message?: unknown; stuck?: unknown; screen?: unknown } | null;
  const message = typeof body?.message === "string" ? body.message.trim().slice(0, 2000) : "";
  if (message.length < 3) return Response.json({ error: "Tell us a little about what went wrong." }, { status: 400 });
  const stuck = body?.stuck === true;
  const screen = typeof body?.screen === "string" ? body.screen.slice(0, 40) : "";
  const device = `${(request.headers.get("user-agent") ?? "").slice(0, 300)}${screen ? ` · screen ${screen}` : ""}`;

  const db = createAdminClient();
  const since = new Date(Date.now() - 3_600_000).toISOString();
  const { count } = await db.from("help_requests").select("id", { count: "exact", head: true }).eq("user_id", id).gte("created_at", since);
  if ((count ?? 0) >= PER_HOUR) return Response.json({ error: `You've sent ${PER_HOUR} in the last hour. We'll get back to you, or email ${SUPPORT}.` }, { status: 429 });

  const now = new Date().toISOString();
  const [{ data: profile }, { data: pos }, { data: joined }] = await Promise.all([
    db.from("profiles").select("username").eq("id", id).maybeSingle(),
    db.from("player_positions").select("lng, lat, mode, updated_at").eq("user_id", id).maybeSingle(),
    db.from("hunt_players").select("hunt_id, keys_held, finished_at, hunts!inner(id, title, published, test_only, starts_at, ends_at)").eq("user_id", id).lte("hunts.starts_at", now).gt("hunts.ends_at", now).eq("hunts.published", true),
  ]);
  type Joined = { hunt_id: string; keys_held: number; finished_at: string | null; hunts: { id: string; title: string; test_only: boolean; starts_at: string } };
  // The hunt they're in now: a real one before a test one, the newest first (as coins are marked)
  const live = ((joined ?? []) as unknown as Joined[]).sort((a, b) => Number(a.hunts.test_only) - Number(b.hunts.test_only) || Date.parse(b.hunts.starts_at) - Date.parse(a.hunts.starts_at))[0] ?? null;
  const { count: keyCount } = live ? await db.from("hunt_keys").select("n", { count: "exact", head: true }).eq("hunt_id", live.hunt_id) : { count: null };
  const keyN = live ? Math.min(live.keys_held + 1, keyCount ?? live.keys_held + 1) : null;

  const name = profile?.username ?? "A player";
  const { data: saved, error } = await db
    .from("help_requests")
    .insert({ user_id: id, message, stuck, hunt_id: live?.hunt_id ?? null, key_n: keyN, lng: pos?.lng ?? null, lat: pos?.lat ?? null, mode: pos?.mode ?? null, device })
    .select("id, created_at")
    .single();
  if (error || !saved) return Response.json({ error: `Couldn't send it. Please email ${SUPPORT}.` }, { status: 500 });

  const huntLine = live
    ? `${live.hunts.title}${live.hunts.test_only ? " (test hunt)" : ""}: ${live.finished_at ? "finished, every key" : `${live.keys_held} of ${keyCount ?? "?"} keys, going for Key ${keyN}`}`
    : "Not in a hunt (free roam)";
  const map = pos ? `https://www.google.com/maps?q=${pos.lat},${pos.lng}` : null;
  const facts: [string, string][] = [
    ["Player", `${name}${email ? ` (${email})` : ""}`],
    ["Hunt", huntLine],
    ["On the map", map ? `${pos!.lat.toFixed(5)}, ${pos!.lng.toFixed(5)} · ${pos!.mode ?? "?"}` : "unknown"],
    ["Sent", `${lagos(new Date(saved.created_at))} (Lagos)`],
    ["Device", device || "unknown"],
    ["Request", `#${saved.id}`],
  ];
  const subject = `${stuck ? "🆘 STUCK · " : ""}Help: ${name} · ${message.replace(/\s+/g, " ").slice(0, 60)}${message.length > 60 ? "…" : ""}`;
  const text = [`${stuck ? "STUCK IN THE HUNT RIGHT NOW\n\n" : ""}${message}`, "", ...facts.map(([k, v]) => `${k}: ${v}`), ...(map ? [`Map: ${map}`] : []), "", "Reply to this email to answer the player."].join("\n");
  const html = `<div style="font-family:Arial,sans-serif;max-width:560px;color:#1b1206">
${stuck ? `<p style="background:#d62828;color:#fff;font-weight:bold;padding:8px 12px;border-radius:8px">🆘 Stuck in the hunt right now</p>` : ""}
<p style="white-space:pre-wrap;font-size:16px;border-left:4px solid #f4b41a;padding-left:12px">${esc(message)}</p>
<table style="font-size:14px;border-collapse:collapse">${facts
    .map(([k, v]) => `<tr><td style="padding:3px 12px 3px 0;color:#6b5a3e;vertical-align:top">${k}</td><td style="padding:3px 0">${k === "On the map" && map ? `<a href="${map}">${esc(v)}</a>` : esc(v)}</td></tr>`)
    .join("")}</table>
<p style="color:#6b5a3e;font-size:13px">Reply to this email to answer the player.</p>
</div>`;

  let emailed = false;
  if (process.env.RESEND_API_KEY && !(email ?? "").toLowerCase().endsWith("@example.com")) {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        from: process.env.EMAIL_FROM || "Loota <prizes@playloota.com>",
        to: [SUPPORT],
        subject,
        html,
        text,
        ...(email ? { reply_to: email } : {}),
      }),
      signal: AbortSignal.timeout(15_000),
    }).catch(() => null);
    emailed = Boolean(res?.ok);
    if (emailed) await db.from("help_requests").update({ emailed: true }).eq("id", saved.id);
  }
  return Response.json({ ok: true, id: saved.id, emailed });
}
