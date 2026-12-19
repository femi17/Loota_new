import { createHmac, timingSafeEqual } from "node:crypto";
import { createAdminClient } from "@/lib/supabase/admin";

/**
 * Hunt reminder emails (owner, 20 Dec 2026): the evening before a hunt opens ('eve', from 7 pm Lagos) and half an hour
 * before ('soon'), to every real player with an account. Who is due comes from the database (reminders_due, which
 * skips test accounts, unconfirmed emails, players who switched reminders off and anyone already sent that one);
 * each send is recorded in hunt_reminders first, so two runs at once never email anyone twice. pg_cron calls
 * /api/hunt/reminders every 10 minutes. Sent through Resend's batch API (up to 100 a call).
 */

export type Due = {
  hunt_id: string;
  title: string;
  prize: string;
  starts_at: string;
  keys: number;
  winners: number;
  user_id: string;
  email: string;
  username: string;
  joined: boolean;
  kind: "eve" | "soon";
};

export type Mail = { to: string; subject: string; html: string; text: string; stopUrl: string };

const RESEND = process.env.RESEND_API_BASE || "https://api.resend.com";
const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
const lagosDate = (d: Date) => d.toLocaleDateString("en-CA", { timeZone: "Africa/Lagos" });
const lagosTime = (d: Date) => d.toLocaleTimeString("en-US", { timeZone: "Africa/Lagos", hour: "numeric", minute: "2-digit" });
const lagosDay = (d: Date) => d.toLocaleDateString("en-GB", { timeZone: "Africa/Lagos", weekday: "long", day: "numeric", month: "long" });

/** The "stop hunt reminders" link's token: only our server can make one for a player. */
export function stopToken(userId: string) {
  return createHmac("sha256", process.env.SUPABASE_SECRET_KEY ?? "").update(`stop-reminders:${userId}`).digest("base64url").slice(0, 32);
}

export function stopTokenOk(userId: string, token: string) {
  const want = Buffer.from(stopToken(userId));
  const got = Buffer.from(token);
  return /^[0-9a-f-]{36}$/i.test(userId) && want.length === got.length && timingSafeEqual(want, got);
}

export function stopUrl(site: string, userId: string) {
  return `${site}/stop-emails?u=${userId}&t=${stopToken(userId)}`;
}

/** Writes one reminder. */
export function reminderMail(r: Due, site: string, now = new Date()): Mail {
  const start = new Date(r.starts_at);
  const time = lagosTime(start);
  const lobby = `${site}/lobby`;
  const guide = `${site}/how-to-play`;
  const stop = stopUrl(site, r.user_id);
  const minutes = Math.round((start.getTime() - now.getTime()) / 60_000);
  const open = minutes <= 0;
  const when =
    r.kind === "soon"
      ? open
        ? "is open now"
        : `opens in ${minutes} minute${minutes === 1 ? "" : "s"}`
      : `opens ${lagosDate(now) < lagosDate(start) ? "tomorrow" : "today"} at ${time}`;
  const subject = r.kind === "soon" ? `${r.title} ${when}` : `${r.title} ${when} (Lagos time)`;
  const race =
    r.winners === 1
      ? `The first hunter to find all ${r.keys} keys wins ${r.prize}.`
      : `The first ${r.winners} hunters to find all ${r.keys} keys win ${r.prize}.`;
  const ask = r.joined
    ? r.kind === "soon"
      ? "You're in. Open Loota now so you're ready for the first riddle."
      : `You're in. Set an alarm: the first riddle opens at ${time}.`
    : 'You signed up, but you haven\'t joined this hunt yet. Tap the button below, then press "Join the hunt, free" to save your place.';
  const button = r.joined ? (open ? "Play now" : "Open Loota") : "Join the hunt";
  const lines = [
    `${r.title} ${when}${r.kind === "eve" ? ` (Lagos time), ${lagosDay(start)}` : ""}.`,
    ask,
    race,
    "It's free to play: no entry fee, nothing to pay to win. You play on your phone or computer; you never go anywhere in person.",
  ];
  const text = [`Hi ${r.username},`, ...lines, `${button}: ${lobby}`, `How to play: ${guide}`, `Stop hunt reminders: ${stop}`].join("\n\n");
  const html = `<div style="font-family:Arial,sans-serif;max-width:520px;margin:auto;color:#1b1206">
<p style="font-size:13px;color:#6b5a3e;margin:0 0 4px">LOOTA</p>
<h1 style="color:#b8860b;margin:0 0 16px;font-size:24px">${esc(r.title)} ${esc(when)}</h1>
<p>Hi ${esc(r.username)},</p>
${r.kind === "eve" ? `<p><b>${esc(lagosDay(start))}, ${esc(time)}</b> (Lagos time).</p>` : ""}
<p>${r.joined ? "<b>You're in.</b> " + esc(ask.replace("You're in. ", "")) : esc(ask).replace("&quot;Join the hunt, free&quot;", "<b>Join the hunt, free</b>")}</p>
<p>${esc(race)}</p>
<p><a href="${lobby}" style="display:inline-block;background:#f4b41a;color:#1b1206;font-weight:bold;text-decoration:none;padding:14px 28px;border-radius:14px;font-size:17px">${button}</a></p>
<p style="color:#1e7a4a"><b>100% free:</b> no entry fee, nothing to pay to win. You play on your phone or computer; you never go anywhere in person.</p>
<p><a href="${guide}" style="color:#b8860b">How to play, in six pictures</a></p>
<p style="color:#8a7a5e;font-size:12px;margin-top:28px">You're getting this because you have a Loota account. <a href="${stop}" style="color:#8a7a5e">Stop hunt reminders</a></p>
</div>`;
  return { to: r.email, subject, html, text, stopUrl: stop };
}

export type RunResult =
  | { status: "no-email-service"; due: number }
  | { status: "dry-run"; due: number; mails: Mail[] }
  | { status: "done"; due: number; sent: number; failed: number };

/** Sends what's due (up to 100 a run; the rest go 10 minutes later). */
export async function sendDueReminders(site: string, opts: { now?: Date; only?: string; dry?: boolean } = {}): Promise<RunResult> {
  const db = createAdminClient();
  const now = opts.now ?? new Date();
  const { data, error } = await db.rpc("reminders_due", { p_now: now.toISOString() });
  if (error) throw new Error(`reminders_due: ${error.message}`);
  let due = (data ?? []) as Due[];
  if (opts.only) due = due.filter((r) => r.user_id === opts.only);
  if (opts.dry) return { status: "dry-run", due: due.length, mails: due.map((r) => reminderMail(r, site, now)) };
  if (!process.env.RESEND_API_KEY) return { status: "no-email-service", due: due.length };
  if (!due.length) return { status: "done", due: 0, sent: 0, failed: 0 };

  // Claim them first: a player is only ever emailed by the run whose claim went in.
  const batch = due.slice(0, 100);
  const { data: claimed, error: claimError } = await db
    .from("hunt_reminders")
    .upsert(
      batch.map((r) => ({ hunt_id: r.hunt_id, user_id: r.user_id, kind: r.kind })),
      { onConflict: "hunt_id,user_id,kind", ignoreDuplicates: true },
    )
    .select("hunt_id, user_id, kind");
  if (claimError) throw new Error(`claim: ${claimError.message}`);
  const mine = new Set((claimed ?? []).map((c) => `${c.hunt_id}|${c.user_id}|${c.kind}`));
  const toSend = batch.filter((r) => mine.has(`${r.hunt_id}|${r.user_id}|${r.kind}`));
  if (!toSend.length) return { status: "done", due: due.length, sent: 0, failed: 0 };

  const mails = toSend.map((r) => reminderMail(r, site, now));
  const res = await fetch(`${RESEND}/emails/batch`, {
    method: "POST",
    headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, "Content-Type": "application/json" },
    body: JSON.stringify(
      mails.map((m) => ({
        from: process.env.EMAIL_FROM || "Loota <prizes@playloota.com>",
        to: [m.to],
        subject: m.subject,
        html: m.html,
        text: m.text,
        headers: { "List-Unsubscribe": `<${m.stopUrl.replace("/stop-emails?", "/api/email/stop?")}>`, "List-Unsubscribe-Post": "List-Unsubscribe=One-Click" },
        ...(process.env.EMAIL_REPLY_TO ? { reply_to: process.env.EMAIL_REPLY_TO } : {}),
      })),
    ),
    signal: AbortSignal.timeout(30_000),
  }).catch(() => null);

  if (!res?.ok) {
    // Not sent: give the claims back so the next run tries again.
    for (const r of toSend) await db.from("hunt_reminders").delete().eq("hunt_id", r.hunt_id).eq("user_id", r.user_id).eq("kind", r.kind);
    console.error("reminders: send failed", res?.status, await res?.text().catch(() => ""));
    return { status: "done", due: due.length, sent: 0, failed: toSend.length };
  }
  return { status: "done", due: due.length, sent: toSend.length, failed: 0 };
}
