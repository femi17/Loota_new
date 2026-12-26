import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Logo } from "@/components/Logo";
import { FormMessage } from "@/components/FormField";
import { getPlayer } from "@/lib/player";
import { createAdminClient } from "@/lib/supabase/admin";
import { emailReady, maskEmail } from "@/lib/prize";
import { CheckCode } from "./CheckCode";
import { SendOnce } from "./SendOnce";
import { resendPrizeEmail, sendCustomEmail, setReviewStatus } from "./actions";

export const metadata: Metadata = { title: "Prizes · Owner tools · Loota" };

type Search = Promise<{ message?: string; error?: string }>;

export default function PrizesPage({ searchParams }: { searchParams: Search }) {
  return (
    <div className="min-h-screen">
      <header className="border-b border-line">
        <div className="mx-auto flex max-w-5xl items-center gap-4 px-4 py-4 sm:px-6">
          <Logo />
          <span className="text-muted">Prizes</span>
          <Link href="/admin" className="ml-auto text-sm font-bold text-gold">
            Back to owner tools
          </Link>
        </div>
      </header>
      <Suspense fallback={<p className="p-6 text-muted">Loading…</p>}>
        <Prizes searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

const lagos = (iso: string) => new Date(iso).toLocaleString("en-NG", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit", timeZone: "Africa/Lagos" });

/** An ISO time n days ago (read per request: the page is dynamic). */
const daysAgo = (n: number) => new Date(Date.now() - n * 86_400_000).toISOString();

type Winner = { hunt: string; title: string; prize: string; user: string; name: string; place: number; finishedAt: string; emailedAt: string | null; emailTo: string | null; paidAt: string | null; paidNote: string | null };
/** Fair play (owner, 4 Dec 2026): answers named faster than the chapter can be read, and other accounts on the same
 * device (strong: the browser's own ID) or network (weak: mobile networks share addresses). */
type Fair = { fast: { key: number; seconds: number; needed: number }[]; device: string[]; network: string[] };

/**
 * The winners and their prizes (owner, 23 Nov 2026: an email with a code when a hunter gets every key, and the code
 * checked against the database before paying). Winners of the last 60 days, newest first.
 */
async function Prizes({ searchParams }: { searchParams: Search }) {
  const player = await getPlayer();
  if (!player) redirect("/login?next=/admin/prizes");
  if (!player.isAdmin) redirect("/lobby");
  const { message, error } = await searchParams;
  const db = createAdminClient();
  const since = daysAgo(60);
  // Real hunts only (owner, 20 Dec 2026: "remove the other prize winners… those are not real"): a test hunt is never published.
  const { data: hunts } = await db.from("hunts").select("id, title, prize, winners").gte("ends_at", since).eq("published", true).eq("test_only", false);
  const byId = new Map((hunts ?? []).map((h) => [h.id as string, h]));
  const ids = [...byId.keys()];
  const [{ data: finishers }, { data: claims }] = ids.length
    ? await Promise.all([
        db.from("hunt_players").select("hunt_id, user_id, place, finished_at").in("hunt_id", ids).not("finished_at", "is", null).lte("place", 1000),
        db.from("prize_claims").select("hunt_id, user_id, emailed_at, email_to, paid_at, paid_note").in("hunt_id", ids),
      ])
    : [{ data: [] }, { data: [] }];
  const placed = (finishers ?? []).filter((f) => f.place != null && f.place <= (byId.get(f.hunt_id)?.winners ?? 0));
  const { data: names } = placed.length
    ? await db.from("profiles").select("id, username, prize_eligible, is_admin").in("id", [...new Set(placed.map((w) => w.user_id))])
    : { data: [] };
  // Never the team's own accounts (staff, family, test: profiles.prize_eligible), whatever place an old finish recorded
  const canWin = new Set((names ?? []).filter((n) => n.prize_eligible !== false && !n.is_admin).map((n) => n.id as string));
  const won = placed.filter((w) => canWin.has(w.user_id));
  const nameOf = new Map((names ?? []).map((n) => [n.id as string, n.username as string]));
  const claimOf = new Map((claims ?? []).map((c) => [`${c.hunt_id}:${c.user_id}`, c]));
  const winners: Winner[] = won
    .map((w) => {
      const h = byId.get(w.hunt_id)!;
      const c = claimOf.get(`${w.hunt_id}:${w.user_id}`);
      return {
        hunt: w.hunt_id,
        title: h.title,
        prize: h.prize,
        user: w.user_id,
        name: nameOf.get(w.user_id) ?? "?",
        place: w.place,
        finishedAt: w.finished_at,
        emailedAt: c?.emailed_at ?? null,
        emailTo: c?.email_to ?? null,
        paidAt: c?.paid_at ?? null,
        paidNote: c?.paid_note ?? null,
      };
    })
    .sort((a, b) => Date.parse(b.finishedAt) - Date.parse(a.finishedAt));

  // Fair play, per winner
  const fair = new Map<string, Fair>();
  const winnerIds = [...new Set(winners.map((w) => w.user))];
  if (winnerIds.length) {
    const [{ data: flags }, { data: mine }] = await Promise.all([
      db.from("cheat_flags").select("hunt_id, user_id, key_n, seconds, needed").in("user_id", winnerIds).in("hunt_id", ids),
      db.from("device_sightings").select("user_id, device, ip").in("user_id", winnerIds),
    ]);
    const devices = [...new Set((mine ?? []).map((m) => m.device as string))];
    const ips = [...new Set((mine ?? []).map((m) => m.ip as string).filter(Boolean))];
    const [{ data: sameDevice }, { data: sameIp }] = await Promise.all([
      devices.length ? db.from("device_sightings").select("user_id, device").in("device", devices) : Promise.resolve({ data: [] as { user_id: string; device: string }[] }),
      ips.length ? db.from("device_sightings").select("user_id, ip").in("ip", ips) : Promise.resolve({ data: [] as { user_id: string; ip: string }[] }),
    ]);
    const others = [...new Set([...(sameDevice ?? []), ...(sameIp ?? [])].map((r) => r.user_id as string))];
    const { data: otherNames } = others.length ? await db.from("profiles").select("id, username").in("id", others) : { data: [] };
    const nameOfAny = new Map((otherNames ?? []).map((n) => [n.id as string, n.username as string]));
    for (const w of winners) {
      const myDevices = new Set((mine ?? []).filter((m) => m.user_id === w.user).map((m) => m.device as string));
      const myIps = new Set((mine ?? []).filter((m) => m.user_id === w.user && m.ip).map((m) => m.ip as string));
      const shared = (rows: { user_id: string }[], mineOf: (r: { user_id: string } & Record<string, unknown>) => boolean) =>
        [...new Set(rows.filter((r) => r.user_id !== w.user && mineOf(r as { user_id: string } & Record<string, unknown>)).map((r) => nameOfAny.get(r.user_id) ?? "an account"))];
      fair.set(`${w.hunt}:${w.user}`, {
        fast: (flags ?? [])
          .filter((f) => f.hunt_id === w.hunt && f.user_id === w.user)
          .map((f) => ({ key: f.key_n as number, seconds: Number(f.seconds), needed: Number(f.needed) })),
        device: shared(sameDevice ?? [], (r) => myDevices.has(r.device as string)),
        network: shared(sameIp ?? [], (r) => myIps.has(r.ip as string)),
      });
    }
  }

  return (
    <main className="mx-auto flex max-w-5xl flex-col gap-8 px-4 py-8 sm:px-6">
      <FormMessage error={error} message={message} />
      {!emailReady() && (
        <p role="alert" className="rounded-xl border border-danger/60 bg-danger/10 px-4 py-3 text-sm text-danger-text">
          Emails aren&apos;t set up yet, so winners get no code. Create a free account at resend.com, verify playloota.com there, and add its API key to
          Vercel as RESEND_API_KEY (and EMAIL_REPLY_TO: the address winners reply to). Then use “Send the email” below for anyone who missed it.
        </p>
      )}
      <section className="flex flex-col gap-4 rounded-3xl bg-ink-2 p-6">
        <div>
          <h1 className="font-display text-2xl font-extrabold">Check a prize code</h1>
          <p className="text-sm text-muted">Paste the code a winner replied with. It&apos;s checked against the one we emailed them (only a fingerprint of it is stored).</p>
        </div>
        <CheckCode />
      </section>

      <section className="flex flex-col gap-4">
        <h2 className="font-display text-xl font-extrabold">Winners (last 60 days)</h2>
        {winners.length === 0 && <p className="text-muted">No winners yet.</p>}
        {winners.map((w) => (
          <div key={`${w.hunt}:${w.user}`} className="flex flex-wrap items-center gap-3 rounded-2xl border-[1.5px] border-line p-4 text-sm" data-winner={w.name}>
            <div className="min-w-0 flex-1">
              <p>
                <b>{w.name}</b> · place {w.place} in <b>{w.title}</b> · {w.prize}
              </p>
              <p className="text-muted">
                Finished {lagos(w.finishedAt)} · {w.emailedAt ? `code emailed to ${maskEmail(w.emailTo ?? "")} ${lagos(w.emailedAt)}` : "no email sent yet"} ·{" "}
                {w.paidAt ? `paid ${lagos(w.paidAt)}${w.paidNote ? ` (${w.paidNote})` : ""}` : "not paid"}
              </p>
              {!w.paidAt && (
                <p className="text-xs text-muted">
                  Before paying: their reply has the code, and a link or screenshot of their{" "}
                  <a className="underline" href={`/card/${w.hunt}/${encodeURIComponent(w.name)}`} target="_blank" rel="noreferrer">hunt card</a> shared publicly.
                </p>
              )}
              <FairPlay fair={fair.get(`${w.hunt}:${w.user}`)} />
            </div>
            {!w.paidAt && (
              <form action={resendPrizeEmail}>
                <input type="hidden" name="hunt" value={w.hunt} />
                <input type="hidden" name="user" value={w.user} />
                <input type="hidden" name="again" value={w.emailedAt ? "1" : "0"} />
                <button type="submit" className="h-10 rounded-xl border-[1.5px] border-gold px-4 font-bold">
                  {w.emailedAt ? "Send a new code" : "Send the email"}
                </button>
              </form>
            )}
          </div>
        ))}
      </section>

      <Reviews />

      {/* Send an email from support (owner, 25 Dec 2026: "send from support"): to a winner or any player */}
      <section className="mt-10 rounded-2xl bg-ink-2 p-5 ring-1 ring-line" data-custom-email="">
        <h2 className="font-display text-xl font-extrabold">✉️ Send an email</h2>
        <p className="mt-1 text-sm text-muted">Goes from support@playloota.com to one person. Their reply comes back to the support inbox.</p>
        <form action={sendCustomEmail} className="mt-4 flex flex-col gap-3">
          <label className="flex flex-col gap-1 text-sm font-bold">
            To
            <input name="to" type="email" required autoComplete="off" placeholder="winner@example.com" className="h-11 rounded-xl border-[1.5px] border-line bg-ink px-3 font-normal text-paper outline-none focus:border-gold" />
          </label>
          <label className="flex flex-col gap-1 text-sm font-bold">
            Subject
            <input name="subject" required maxLength={150} autoComplete="off" className="h-11 rounded-xl border-[1.5px] border-line bg-ink px-3 font-normal text-paper outline-none focus:border-gold" />
          </label>
          <label className="flex flex-col gap-1 text-sm font-bold">
            Message
            <textarea name="body" required rows={10} maxLength={5000} placeholder="A blank line starts a new paragraph." className="rounded-xl border-[1.5px] border-line bg-ink p-3 font-normal text-paper outline-none focus:border-gold" />
          </label>
          <SendOnce />
        </form>
      </section>
    </main>
  );
}

/** Winners' reviews (owner, 26 Dec 2026): each waits here till it's approved for the front page and the lobby. */
async function Reviews() {
  const db = createAdminClient();
  const { data: rows } = await db.from("winner_reviews").select("hunt_id, user_id, body, rating, status, updated_at").order("updated_at", { ascending: false }).limit(50);
  const list = rows ?? [];
  const [{ data: names }, { data: titles }] = await Promise.all([
    db.from("profiles").select("id, username").in("id", list.length ? list.map((r) => r.user_id) : ["00000000-0000-0000-0000-000000000000"]),
    db.from("hunts").select("id, title").in("id", list.length ? list.map((r) => r.hunt_id) : ["00000000-0000-0000-0000-000000000000"]),
  ]);
  const nameOf = new Map((names ?? []).map((p) => [p.id as string, p.username as string]));
  const titleOf = new Map((titles ?? []).map((h) => [h.id as string, h.title as string]));
  return (
    <section className="flex flex-col gap-4" data-admin-reviews="">
      <div>
        <h2 className="font-display text-xl font-extrabold">Winner reviews</h2>
        <p className="text-sm text-muted">Winners write these at playloota.com/review. Approve one and it shows on the front page and in the lobby, with their card.</p>
      </div>
      {list.length === 0 && <p className="text-muted">No reviews yet.</p>}
      {list.map((r) => (
        <div key={`${r.hunt_id}:${r.user_id}`} className="flex flex-wrap items-start gap-3 rounded-2xl border-[1.5px] border-line p-4 text-sm" data-admin-review={nameOf.get(r.user_id) ?? ""}>
          <div className="min-w-0 flex-1">
            <p>
              <b>{nameOf.get(r.user_id) ?? "?"}</b> · {titleOf.get(r.hunt_id) ?? "?"} · <span className="text-gold">{"★".repeat(r.rating)}</span> ·{" "}
              <span className={r.status === "approved" ? "text-gold" : "text-muted"}>{r.status === "approved" ? "on the front page" : r.status === "hidden" ? "hidden" : "waiting for you"}</span> · {lagos(r.updated_at)}
            </p>
            <p className="mt-1 leading-relaxed">&ldquo;{r.body}&rdquo;</p>
          </div>
          <div className="flex gap-2">
            {r.status !== "approved" && (
              <form action={setReviewStatus}>
                <input type="hidden" name="hunt" value={r.hunt_id} />
                <input type="hidden" name="user" value={r.user_id} />
                <input type="hidden" name="status" value="approved" />
                <button type="submit" className="h-10 rounded-xl bg-gold px-4 font-bold text-ink">Approve</button>
              </form>
            )}
            {r.status !== "hidden" && (
              <form action={setReviewStatus}>
                <input type="hidden" name="hunt" value={r.hunt_id} />
                <input type="hidden" name="user" value={r.user_id} />
                <input type="hidden" name="status" value="hidden" />
                <button type="submit" className="h-10 rounded-xl border-[1.5px] border-line px-4 font-bold">Hide</button>
              </form>
            )}
          </div>
        </div>
      ))}
    </section>
  );
}

/** A winner's fair-play line: clear, or what to look at before paying. */
function FairPlay({ fair }: { fair: Fair | undefined }) {
  if (!fair) return null;
  const clear = !fair.fast.length && !fair.device.length && !fair.network.length;
  if (clear) return <p className="mt-1 text-xs font-bold text-[#3DD68C]" data-fair="clear">✓ Fair play: no flags</p>;
  return (
    <ul className="mt-1 flex flex-col gap-0.5 text-xs font-bold" data-fair="flagged">
      {fair.fast.map((f) => (
        <li key={f.key} className="text-danger-text">
          🚔 Key {f.key}: named the place in {f.seconds}s (reading it needs about {f.needed}s). Arrested in the game.
        </li>
      ))}
      {fair.device.length > 0 && <li className="text-danger-text">📱 Same device as: {fair.device.join(", ")}</li>}
      {fair.network.length > 0 && (
        <li className="text-gold">🌐 Same network as: {fair.network.join(", ")} (weak sign alone: mobile networks share addresses)</li>
      )}
    </ul>
  );
}
