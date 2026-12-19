import { connection } from "next/server";
import { sendDueReminders } from "@/lib/reminders";

export const maxDuration = 60;

/**
 * GET /api/hunt/reminders: sends the hunt reminder emails that are due (src/lib/reminders.ts). pg_cron calls it every
 * 10 minutes. Safe for anyone to call: it only sends what the database says is due, once per player, so a stranger
 * calling it can't send anything extra. While developing: ?now=<ISO time> pretends it's then, ?user=<id> keeps one
 * player, ?dry=1 shows the emails without recording or sending them.
 */
export async function GET(request: Request) {
  await connection();
  const url = new URL(request.url);
  const dev = process.env.NODE_ENV !== "production";
  const nowParam = dev ? url.searchParams.get("now") : null;
  const now = nowParam ? new Date(nowParam) : undefined;
  if (now && Number.isNaN(now.getTime())) return Response.json({ error: "Bad now" }, { status: 400 });
  const site = process.env.VERCEL_ENV === "production" ? "https://www.playloota.com" : url.origin;
  try {
    const r = await sendDueReminders(site, {
      now,
      only: dev ? (url.searchParams.get("user") ?? undefined) : undefined,
      dry: dev && url.searchParams.get("dry") === "1",
    });
    return Response.json(r, { headers: { "Cache-Control": "no-store" } });
  } catch (e) {
    console.error("reminders:", e);
    return Response.json({ error: "Failed" }, { status: 500 });
  }
}
