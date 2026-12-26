// Asks a hunt's prize winners for a review (owner, 26 Dec 2026: "Email the winners asking for one… use the reviews on
// the landing page, and share their card"). Real prize places only (within the hunt's winners), real players (not test
// or staff accounts), and not anyone who stopped hunt emails. Each email has their card and the "Stop hunt emails" link.
// Who was sent to is kept in a file so a second run never writes to anyone twice.
//
//   node scripts/winner-review-email.mjs --hunt <id> --log <file.json>           (a look: who, and the email)
//   node scripts/winner-review-email.mjs --hunt <id> --log <file.json> --send    (sends)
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
const { data: hunt } = await db.from("hunts").select("id, title, prize, winners, published, test_only").eq("id", huntId).single();
if (!hunt?.published || hunt.test_only) fail("Only a published, real hunt.");
const { data: claims } = await db.from("prize_claims").select("user_id, place").eq("hunt_id", huntId).eq("winner", true).lte("place", hunt.winners).order("place");
const { data: profiles } = await db.from("profiles").select("id, username, email_reminders, prize_eligible, is_admin").in("id", (claims ?? []).map((c) => c.user_id));
const { data: reviews } = await db.from("winner_reviews").select("user_id").eq("hunt_id", huntId);
const prof = new Map((profiles ?? []).map((p) => [p.id, p]));
const reviewed = new Set((reviews ?? []).map((r) => r.user_id));
const sent = new Set(existsSync(logFile) ? JSON.parse(readFileSync(logFile, "utf8")) : []);
const to = [];
for (const c of claims ?? []) {
  const p = prof.get(c.user_id);
  const { data } = await db.auth.admin.getUserById(c.user_id);
  const u = data?.user;
  const why = !u?.email ? "no email" : /@example\.com$/i.test(u.email) ? "test account" : !p || p.prize_eligible === false || p.is_admin ? "staff or test" : !p.email_reminders ? "stopped emails" : reviewed.has(c.user_id) ? "already reviewed" : sent.has(c.user_id) ? "already sent" : null;
  if (why) console.log(`skip ${p?.username ?? c.user_id} (place ${c.place}): ${why}`);
  else to.push({ id: c.user_id, email: u.email, name: p.username, place: c.place });
}

const esc = (s) => s.replace(/[&<>"']/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[ch]);
const ordinal = (n) => (n === 1 ? "1st" : n === 2 ? "2nd" : n === 3 ? "3rd" : `${n}th`);
const stopUrl = (id) => `${SITE}/stop-emails?u=${id}&t=${createHmac("sha256", process.env.SUPABASE_SECRET_KEY ?? "").update(`stop-reminders:${id}`).digest("base64url").slice(0, 32)}`;
const subject = `${hunt.title}: tell other hunters what it was like?`;
function mail(w) {
  const stop = stopUrl(w.id);
  const card = `${SITE}/card/${hunt.id}/${encodeURIComponent(w.name)}`;
  const lines = [
    `Congratulations again on coming ${ordinal(w.place)} in ${hunt.title}! You found every key, and that took real skill and staying power.`,
    `Would you write a few words about it for other hunters? The best moment, the hardest key, or what you'd tell someone new. It takes a minute, and you can give it stars too.`,
    `With your OK, we'll put your review on Loota's front page next to your winner's card, so new hunters can see real people win.`,
  ];
  const text = [`Hi ${w.name},`, ...lines, `Write your review: ${SITE}/review`, `Your winner's card: ${card}`, `Thank you,\nThe Loota team`, `Stop hunt emails: ${stop}`].join("\n\n");
  const html = `<div style="font-family:Arial,sans-serif;max-width:520px;margin:auto;color:#1b1206">
<p style="font-size:13px;color:#6b5a3e;margin:0 0 4px">LOOTA</p>
<h1 style="color:#b8860b;margin:0 0 16px;font-size:24px">You won. Tell other hunters what it was like?</h1>
<p>Hi ${esc(w.name)},</p>
${lines.map((l) => `<p>${esc(l)}</p>`).join("\n")}
<p><a href="${SITE}/review" style="display:inline-block;background:#f4b41a;color:#1b1206;font-weight:bold;text-decoration:none;padding:14px 28px;border-radius:14px;font-size:17px">Write my review</a></p>
<p><a href="${card}" style="color:#b8860b">See your winner's card</a></p>
<p>Thank you,<br>The Loota team</p>
<p style="color:#8a7a5e;font-size:12px;margin-top:28px">You're getting this because you won a prize in a Loota hunt. <a href="${stop}" style="color:#8a7a5e">Stop hunt emails</a></p>
</div>`;
  return {
    from: FROM,
    to: [w.email],
    subject,
    html,
    text,
    headers: { "List-Unsubscribe": `<${stop.replace("/stop-emails?", "/api/email/stop?")}>`, "List-Unsubscribe-Post": "List-Unsubscribe=One-Click" },
    ...(process.env.EMAIL_REPLY_TO ? { reply_to: process.env.EMAIL_REPLY_TO } : {}),
  };
}

console.log(`${hunt.title}: ${to.length} winner${to.length === 1 ? "" : "s"} to write to: ${to.map((w) => `${w.name} (${ordinal(w.place)})`).join(", ") || "none"}.`);
if (to.length) {
  const m = mail(to[0]);
  console.log(`\nFrom: ${m.from}\nSubject: ${m.subject}\n\n${m.text.replace(/u=[0-9a-f-]+&t=\S+/g, "u=…&t=…")}\n`);
}
if (!send) { console.log("(Not sent: add --send.)"); process.exit(0); }
if (!process.env.RESEND_API_KEY) fail("RESEND_API_KEY isn't set.");
const res = await fetch("https://api.resend.com/emails/batch", {
  method: "POST",
  headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, "Content-Type": "application/json" },
  body: JSON.stringify(to.map(mail)),
  signal: AbortSignal.timeout(60_000),
});
if (!res.ok) fail(`Resend refused it (${res.status}): ${await res.text()}`);
to.forEach((w) => sent.add(w.id));
writeFileSync(logFile, JSON.stringify([...sent]));
console.log(`Sent ${to.length}.`);
