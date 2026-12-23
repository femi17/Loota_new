// Reply to a player's "Get help" request (owner, 23 Dec 2026: "I will share it with you their message so you can reply
// them via resend. Resend does not have reply"). Sent through Resend from support@playloota.com, so the player's answer
// comes back to the support inbox. Without --send it only shows what would go (always look first).
//
//   node scripts/support-reply.mjs --request 12 --file reply.txt            (a look: who, subject, the words)
//   node scripts/support-reply.mjs --request 12 --file reply.txt --send     (sends it, and records it on the request)
//   node scripts/support-reply.mjs --to someone@gmail.com --subject "…" --file reply.txt [--send]   (no request number)
//
// The reply file is plain text; a blank line starts a new paragraph.
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
const app = createRequire(new URL("../package.json", import.meta.url));
const { createClient } = app("@supabase/supabase-js");
process.loadEnvFile(new URL("../.env.local", import.meta.url));

const FROM = "Loota Support <support@playloota.com>";
const SUPPORT = "support@playloota.com";
const args = process.argv.slice(2);
const opt = (name) => { const i = args.indexOf(`--${name}`); return i >= 0 ? args[i + 1] : undefined; };
const send = args.includes("--send");
const fail = (m) => { console.error(m); process.exit(1); };

const file = opt("file");
if (!file) fail("Give the reply's words: --file reply.txt");
const words = readFileSync(file, "utf8").replace(/\r\n/g, "\n").trim();
if (words.length < 2) fail("The reply is empty.");

const admin = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SECRET_KEY, { auth: { persistSession: false } });
let to = opt("to");
let subject = opt("subject");
let request = null;
let name = null;
if (opt("request")) {
  const { data, error } = await admin.from("help_requests").select("id, user_id, message, created_at, replied_at").eq("id", Number(opt("request"))).maybeSingle();
  if (error || !data) fail(`No help request #${opt("request")}.`);
  request = data;
  if (!data.user_id) fail("That request's account has been deleted: give --to instead.");
  const { data: u } = await admin.auth.admin.getUserById(data.user_id);
  const { data: p } = await admin.from("profiles").select("username").eq("id", data.user_id).maybeSingle();
  to = to ?? u?.user?.email;
  name = p?.username ?? null;
  subject = subject ?? `Re: your Loota help request #${data.id}`;
}
if (!to || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(to)) fail("No email address to send to (give --request or --to).");
if (/@example\.com$/i.test(to)) fail("That's a test account: not sent.");
subject = subject ?? "Loota support";

const esc = (s) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const paras = words.split(/\n{2,}/);
const quoted = request ? `\n\n---\nYou wrote (request #${request.id}):\n${request.message.split("\n").map((l) => `> ${l}`).join("\n")}` : "";
const text = `${words}\n\nThe Loota team${quoted}`;
const html = `<div style="font-family:Arial,sans-serif;max-width:560px;color:#1b1206;font-size:15px">
${paras.map((p) => `<p style="white-space:pre-wrap">${esc(p)}</p>`).join("\n")}
<p>The Loota team</p>
${request ? `<blockquote style="margin:16px 0 0;padding-left:12px;border-left:3px solid #ddd;color:#6b5a3e;font-size:13px">You wrote (request #${request.id}):<br><span style="white-space:pre-wrap">${esc(request.message)}</span></blockquote>` : ""}
</div>`;

console.log(`To:      ${to}${name ? ` (${name})` : ""}`);
console.log(`From:    ${FROM}`);
console.log(`Subject: ${subject}`);
if (request?.replied_at) console.log(`Note:    this request was already answered on ${request.replied_at}`);
console.log(`\n${text}\n`);
if (!send) {
  console.log("(Not sent: add --send to send it.)");
  process.exit(0);
}
if (!process.env.RESEND_API_KEY) fail("RESEND_API_KEY isn't set.");
const res = await fetch("https://api.resend.com/emails", {
  method: "POST",
  headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, "Content-Type": "application/json" },
  body: JSON.stringify({ from: FROM, to: [to], reply_to: SUPPORT, subject, text, html }),
  signal: AbortSignal.timeout(20_000),
});
const out = await res.json().catch(() => ({}));
if (!res.ok) fail(`Resend refused it (${res.status}): ${out?.message ?? JSON.stringify(out)}`);
if (request) await admin.from("help_requests").update({ replied_at: new Date().toISOString(), reply: words }).eq("id", request.id);
console.log(`Sent (Resend id ${out.id}).`);
