// A one-off email to players who have an account but haven't joined a hunt yet (owner, 23 Dec 2026: "send a message
// out to those who registered and never joined the hunt yet"). The same people the hunt reminders write to (a
// confirmed email, reminders on, not a test account), and only real players (not staff or admins), who aren't in the
// hunt. Each email has the "Stop hunt reminders" link. Sent through Resend's batch API; who was sent to is kept in a
// file so a second run never writes to anyone twice.
//
//   node scripts/email-not-joined.mjs --hunt <id> --log <file.json>           (a look: how many, and one email)
//   node scripts/email-not-joined.mjs --hunt <id> --log <file.json> --send    (sends)
import { createHmac } from "node:crypto";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
const app = createRequire(new URL("../package.json", import.meta.url));
const { createClient } = app("@supabase/supabase-js");
process.loadEnvFile(new URL("../.env.local", import.meta.url));

const SITE = "https://www.playloota.com";
const FROM = process.env.EMAIL_FROM || "Loota <prizes@playloota.com>";
const args = process.argv.slice(2);
const opt = (n) => { const i = args.indexOf(`--${n}`); return i >= 0 ? args[i + 1] : undefined; };
const fail = (m) => { console.error(m); process.exit(1); };
const huntId = opt("hunt") ?? fail("--hunt <id>");
const logFile = opt("log") ?? fail("--log <file.json> (who was sent to)");
const send = args.includes("--send");

const db = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SECRET_KEY, { auth: { persistSession: false } });
const { data: hunt } = await db.from("hunts").select("id, title, prize, winners, starts_at, published, test_only").eq("id", huntId).single();
if (!hunt?.published || hunt.test_only) fail("Only a published, real hunt.");
const { count: keys } = await db.from("hunt_keys").select("n", { count: "exact", head: true }).eq("hunt_id", huntId).or("relay.is.null,relay.eq.false");

// Everyone with an account
const users = [];
for (let page = 1; ; page++) {
  const { data, error } = await db.auth.admin.listUsers({ page, perPage: 1000 });
  if (error) fail(error.message);
  users.push(...data.users);
  if (data.users.length < 1000) break;
}
const { data: profiles } = await db.from("profiles").select("id, username, email_reminders, prize_eligible, is_admin");
const { data: joined } = await db.from("hunt_players").select("user_id").eq("hunt_id", huntId);
const prof = new Map((profiles ?? []).map((p) => [p.id, p]));
const inHunt = new Set((joined ?? []).map((j) => j.user_id));
const sent = new Set(existsSync(logFile) ? JSON.parse(readFileSync(logFile, "utf8")) : []);
const to = users.filter((u) => {
  const p = prof.get(u.id);
  return u.email && u.email_confirmed_at && !u.deleted_at && !/@example\.com$/i.test(u.email) && p && p.email_reminders && p.prize_eligible !== false && !p.is_admin && !inHunt.has(u.id) && !sent.has(u.id);
});

const esc = (s) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const start = new Date(hunt.starts_at);
const day = start.toLocaleDateString("en-GB", { timeZone: "Africa/Lagos", weekday: "long", day: "numeric", month: "long" });
const time = start.toLocaleTimeString("en-US", { timeZone: "Africa/Lagos", hour: "numeric", minute: "2-digit" });
const stopUrl = (id) => `${SITE}/stop-emails?u=${id}&t=${createHmac("sha256", process.env.SUPABASE_SECRET_KEY ?? "").update(`stop-reminders:${id}`).digest("base64url").slice(0, 32)}`;
const race = hunt.winners === 1 ? `The first hunter to find all ${keys} keys wins ${hunt.prize}.` : `The first ${hunt.winners} hunters to find all ${keys} keys win ${hunt.prize}.`;
const subject = `Your place in ${hunt.title} is still open`;
function mail(u) {
  const name = prof.get(u.id)?.username ?? "hunter";
  const stop = stopUrl(u.id);
  const lines = [
    `You signed up to Loota, but you haven't joined our Christmas hunt yet.`,
    `${hunt.title} opens on ${day} at ${time} (Lagos time). ${race}`,
    `It's 100% free. Join now so your place is saved: tap the button below, then press "Join the hunt, free".`,
  ];
  const text = [`Hi ${name},`, ...lines, `Join the hunt: ${SITE}/lobby`, `How to play: ${SITE}/how-to-play`, `See you on Christmas Day,\nThe Loota team`, `Stop hunt reminders: ${stop}`].join("\n\n");
  const html = `<div style="font-family:Arial,sans-serif;max-width:520px;margin:auto;color:#1b1206">
<p style="font-size:13px;color:#6b5a3e;margin:0 0 4px">LOOTA</p>
<h1 style="color:#b8860b;margin:0 0 16px;font-size:24px">Your place in ${esc(hunt.title)} is still open</h1>
<p>Hi ${esc(name)},</p>
<p>${esc(lines[0])}</p>
<p><b>${esc(hunt.title)}</b> opens on <b>${esc(day)} at ${esc(time)}</b> (Lagos time). ${esc(race)}</p>
<p>It's <b>100% free</b>. Join now so your place is saved: tap the button below, then press <b>Join the hunt, free</b>.</p>
<p><a href="${SITE}/lobby" style="display:inline-block;background:#f4b41a;color:#1b1206;font-weight:bold;text-decoration:none;padding:14px 28px;border-radius:14px;font-size:17px">Join the hunt</a></p>
<p><a href="${SITE}/how-to-play" style="color:#b8860b">How to play, in six pictures</a></p>
<p>See you on Christmas Day,<br>The Loota team</p>
<p style="color:#8a7a5e;font-size:12px;margin-top:28px">You're getting this because you have a Loota account. <a href="${stop}" style="color:#8a7a5e">Stop hunt reminders</a></p>
</div>`;
  return { from: FROM, to: [u.email], subject, html, text };
}

console.log(`${hunt.title}: ${to.length} to write to${sent.size ? ` (${sent.size} already sent, skipped)` : ""}.`);
if (to.length) {
  const m = mail(to[0]);
  console.log(`\nFrom: ${m.from}\nSubject: ${m.subject}\n\n${m.text.replace(/u=[0-9a-f-]+&t=\S+/, "u=…&t=…")}\n`);
}
if (!send) { console.log("(Not sent: add --send.)"); process.exit(0); }
if (!process.env.RESEND_API_KEY) fail("RESEND_API_KEY isn't set.");
let ok = 0;
for (let i = 0; i < to.length; i += 100) {
  const batch = to.slice(i, i + 100);
  const res = await fetch("https://api.resend.com/emails/batch", {
    method: "POST",
    headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, "Content-Type": "application/json" },
    body: JSON.stringify(batch.map(mail)),
    signal: AbortSignal.timeout(60_000),
  });
  if (!res.ok) fail(`Resend refused a batch (${res.status}): ${await res.text()}. Sent so far: ${ok}.`);
  batch.forEach((u) => sent.add(u.id));
  writeFileSync(logFile, JSON.stringify([...sent]));
  ok += batch.length;
}
console.log(`Sent ${ok}.`);
