// The poll email (owner, 26 Dec 2026: "email everyone… create a poll page on loota"; then "It should be asking if they
// want another treaure hunt… mention dec 28 so if we have enough vote we can run it by 30th"). Everyone with a confirmed email and hunt reminders
// on, real players only (not test accounts, staff or admins). Hunters who joined the hunt and those who didn't get a
// slightly different first line. Each email has the "Stop hunt reminders" link and the List-Unsubscribe headers. Sent
// through Resend's batch API; who was sent to is kept in a file so a second run never writes to anyone twice.
//
//   node scripts/rerun-poll-email.mjs --hunt <id> --log <file.json>           (a look: how many, and both emails)
//   node scripts/rerun-poll-email.mjs --hunt <id> --log <file.json> --send    (sends)
//   add --max <n> to send only n now (those who joined the hunt first): Resend free sends 100 a day; run again tomorrow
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
const max = Number(opt("max") ?? Infinity);

const db = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SECRET_KEY, { auth: { persistSession: false } });
const { data: hunt } = await db.from("hunts").select("id, title, published, test_only").eq("id", huntId).single();
if (!hunt?.published || hunt.test_only) fail("Only a published, real hunt.");
const { data: poll } = await db.from("rerun_polls").select("closes_at, next_at").eq("hunt_id", huntId).single();
if (!poll) fail("That hunt has no rerun poll.");
if (new Date(poll.closes_at) <= new Date()) fail("The poll has closed.");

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
  return u.email && u.email_confirmed_at && !u.deleted_at && !/@example\.com$/i.test(u.email) && p && p.email_reminders && p.prize_eligible !== false && !p.is_admin && !sent.has(u.id);
});

const esc = (s) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const closes = new Date(poll.closes_at).toLocaleString("en-GB", { timeZone: "Africa/Lagos", weekday: "long", day: "numeric", month: "long", hour: "numeric", minute: "2-digit", hour12: true });
const closesDay = new Date(poll.closes_at).toLocaleDateString("en-GB", { timeZone: "Africa/Lagos", weekday: "long", day: "numeric", month: "long" });
const next = poll.next_at ? new Date(poll.next_at).toLocaleDateString("en-GB", { timeZone: "Africa/Lagos", weekday: "long", day: "numeric", month: "long" }) : null;
const pollUrl = `${SITE}/rerun/${hunt.id}`;
const stopUrl = (id) => `${SITE}/stop-emails?u=${id}&t=${createHmac("sha256", process.env.SUPABASE_SECRET_KEY ?? "").update(`stop-reminders:${id}`).digest("base64url").slice(0, 32)}`;
const subject = next ? `Another treasure hunt on ${next}? Vote now` : "Do you want another treasure hunt? Vote now";
function mail(u) {
  const name = prof.get(u.id)?.username ?? "hunter";
  const stop = stopUrl(u.id);
  const first = inHunt.has(u.id)
    ? `Thank you for hunting with us in ${hunt.title} on Christmas Day. Two hunters found every key and took the prizes.`
    : `On Christmas Day we ran our first big hunt, ${hunt.title}. Two hunters found every key and took the prizes. We know Christmas Day is a busy day for many of you.`;
  const lines = [
    first,
    `Do you want another treasure hunt? It would be a brand new story, with new places to find.${next ? ` If enough of you vote by ${closesDay}, we'll run it on ${next}.` : ""}`,
    `It takes 10 seconds: a few quick taps. The poll closes on ${closes} (Lagos time).`,
  ];
  const text = [`Hi ${name},`, ...lines, `Vote here: ${pollUrl}`, `Thank you,\nThe Loota team`, `Stop hunt emails: ${stop}`].join("\n\n");
  const html = `<div style="font-family:Arial,sans-serif;max-width:520px;margin:auto;color:#1b1206">
<p style="font-size:13px;color:#6b5a3e;margin:0 0 4px">LOOTA</p>
<h1 style="color:#b8860b;margin:0 0 16px;font-size:24px">Do you want another treasure hunt?</h1>
<p>Hi ${esc(name)},</p>
<p>${esc(lines[0])}</p>
<p>${esc(lines[1])}</p>
<p>It takes 10 seconds: a few quick taps. The poll closes on <b>${esc(closes)}</b> (Lagos time).</p>
<p><a href="${pollUrl}" style="display:inline-block;background:#f4b41a;color:#1b1206;font-weight:bold;text-decoration:none;padding:14px 28px;border-radius:14px;font-size:17px">Vote now</a></p>
<p>Thank you,<br>The Loota team</p>
<p style="color:#8a7a5e;font-size:12px;margin-top:28px">You're getting this because you have a Loota account. <a href="${stop}" style="color:#8a7a5e">Stop hunt emails</a></p>
</div>`;
  return {
    from: FROM,
    to: [u.email],
    subject,
    html,
    text,
    headers: { "List-Unsubscribe": `<${SITE}/api/email/stop?u=${u.id}&t=${new URL(stop).searchParams.get("t")}>`, "List-Unsubscribe-Post": "List-Unsubscribe=One-Click" },
    ...(process.env.EMAIL_REPLY_TO ? { reply_to: process.env.EMAIL_REPLY_TO } : {}),
  };
}

const nJoined = to.filter((u) => inHunt.has(u.id)).length;
console.log(`${hunt.title}: ${to.length} to write to (${nJoined} who joined the hunt, ${to.length - nJoined} who didn't)${sent.size ? `, ${sent.size} already sent, skipped` : ""}.`);
const mask = (s) => s.replace(/u=[0-9a-f-]+&t=\S+/g, "u=…&t=…");
for (const sample of [to.find((u) => inHunt.has(u.id)), to.find((u) => !inHunt.has(u.id))].filter(Boolean)) {
  const m = mail(sample);
  console.log(`\n--- ${inHunt.has(sample.id) ? "joined" : "didn't join"} ---\nFrom: ${m.from}\nSubject: ${m.subject}\n\n${mask(m.text)}\n`);
}
if (!send) { console.log("(Not sent: add --send.)"); process.exit(0); }
if (!process.env.RESEND_API_KEY) fail("RESEND_API_KEY isn't set.");
if (to.length > max) {
  to.sort((a, b) => Number(inHunt.has(b.id)) - Number(inHunt.has(a.id))); // those who joined first
  to.length = max;
  console.log(`Sending ${max} now (--max); run again later for the rest.`);
}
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
