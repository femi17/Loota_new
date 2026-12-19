import { createAdminClient } from "@/lib/supabase/admin";
import { stopTokenOk } from "@/lib/reminders";

/**
 * POST /api/email/stop?u=<player>&t=<token>: the one-click "unsubscribe" that email apps (Gmail, Outlook) offer beside
 * a reminder (List-Unsubscribe-Post). Switches that player's hunt reminders off. People clicking the link in the email
 * land on /stop-emails instead, which asks before switching them off (link checkers open links by themselves).
 */
export async function POST(request: Request) {
  const url = new URL(request.url);
  const u = url.searchParams.get("u") ?? "";
  const t = url.searchParams.get("t") ?? "";
  if (!stopTokenOk(u, t)) return Response.json({ error: "Bad link" }, { status: 400 });
  await createAdminClient().from("profiles").update({ email_reminders: false }).eq("id", u);
  return Response.json({ ok: true });
}
