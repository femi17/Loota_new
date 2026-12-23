import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Logo } from "@/components/Logo";
import { getPlayer } from "@/lib/player";
import { createAdminClient } from "@/lib/supabase/admin";

export const metadata: Metadata = { title: "Spending · Owner tools · Loota" };

type Search = Promise<{ hunt?: string; pool?: string; winners?: string; keys?: string }>;

export default function SpendingPage({ searchParams }: { searchParams: Search }) {
  return (
    <div className="min-h-screen">
      <header className="border-b border-line">
        <div className="mx-auto flex max-w-5xl items-center gap-4 px-4 py-4 sm:px-6">
          <Logo />
          <span className="text-muted">Spending</span>
          <Link href="/admin" className="ml-auto text-sm font-bold text-gold">
            Back to owner tools
          </Link>
        </div>
      </header>
      <Suspense fallback={<p className="p-6 text-muted">Loading…</p>}>
        <Spending searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

/** The coins every player is given on joining Loota (the "Welcome to Loota" 500): spending up to this costs nothing. */
const FREE_COINS = 500;
/** Naira a coin, at the smallest pack (500 coins for ₦500); the bigger packs give more coins a naira (src/game/coinPacks.ts). */
const NAIRA_A_COIN = 1;

type Row = { user_id: string; username: string; counts: boolean; keys_held: number; finished: boolean; spent: number; earned: number; bought: number; refunded: number; charges: number };
type Reason = { reason: string; charges: number; players: number; spent: number };

const n0 = (v: number) => Math.round(v).toLocaleString("en-NG");
const naira = (coins: number) => `₦${n0(coins * NAIRA_A_COIN)}`;
const lagos = (iso: string) => new Date(iso).toLocaleString("en-NG", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit", timeZone: "Africa/Lagos" });
/** The value a share of the way up a sorted list (0.5 = the middle one). */
const pick = (sorted: number[], at: number) => (sorted.length ? sorted[Math.min(sorted.length - 1, Math.floor(at * sorted.length))] : 0);
const num = (v: string | undefined, fallback: number) => {
  const x = Number(String(v ?? "").replace(/[^0-9.]/g, ""));
  return Number.isFinite(x) && x > 0 ? x : fallback;
};

/**
 * What players spend in a hunt (owner, 23 Dec 2026: "track the fees spent by each users of the xmas hunt… the charge
 * not the deposit… minus the initial 500 we gave them… how much we can expect each user to spend… also help determine
 * the number of keys the hunt will have"). Every charge made while a player is in a running hunt is marked with that
 * hunt (coin_transactions.hunt_id, from 23 Dec 2026); free roam isn't counted. Staff, admins and test accounts are
 * listed but left out of the sums in a real hunt.
 */
async function Spending({ searchParams }: { searchParams: Search }) {
  const player = await getPlayer();
  if (!player) redirect("/login?next=/admin/spending");
  if (!player.isAdmin) redirect("/lobby");
  const q = await searchParams;
  const db = createAdminClient();

  const { data: huntRows } = await db
    .from("hunts")
    .select("id, title, prize, winners, starts_at, ends_at, test_only")
    .eq("published", true)
    .gte("ends_at", new Date(Date.now() - 180 * 86_400_000).toISOString())
    .order("starts_at", { ascending: false });
  const hunts = huntRows ?? [];
  const now = Date.now();
  // The hunt asked for, else the newest real hunt that has begun, else the next real one
  const real = hunts.filter((h) => !h.test_only);
  const hunt =
    hunts.find((h) => h.id === q.hunt) ?? real.find((h) => Date.parse(h.starts_at) <= now) ?? [...real].reverse().find((h) => Date.parse(h.starts_at) > now) ?? hunts[0];
  if (!hunt) return <p className="p-6 text-muted">No published hunts yet.</p>;

  const [{ data: spendRows, error: e1 }, { data: reasonRows, error: e2 }, { count: keyCount }] = await Promise.all([
    db.rpc("hunt_spend", { p_hunt: hunt.id }),
    db.rpc("hunt_spend_reasons", { p_hunt: hunt.id }),
    db.from("hunt_keys").select("n", { count: "exact", head: true }).eq("hunt_id", hunt.id),
  ]);
  if (e1 || e2) return <p className="p-6 text-danger-text">Couldn&apos;t read the spending: {(e1 ?? e2)?.message}</p>;
  const rows = ((spendRows ?? []) as Row[]).map((r) => ({ ...r, spent: Number(r.spent), earned: Number(r.earned), bought: Number(r.bought), refunded: Number(r.refunded) }));
  const reasons = ((reasonRows ?? []) as Reason[]).map((r) => ({ ...r, spent: Number(r.spent) }));
  const keys = keyCount ?? 0;

  const counted = rows.filter((r) => r.counts);
  const spenders = counted.filter((r) => r.spent > 0);
  // The owner's measure: what each one spent beyond the free 500 (what they'd have had to buy)
  const beyond = (r: Row) => Math.max(0, r.spent - FREE_COINS);
  const spentSorted = spenders.map((r) => r.spent).sort((a, b) => a - b);
  const beyondSorted = spenders.map(beyond).sort((a, b) => a - b);
  const total = spenders.reduce((s, r) => s + r.spent, 0);
  const totalBeyond = spenders.reduce((s, r) => s + beyond(r), 0);
  const avg = spenders.length ? total / spenders.length : 0;
  const avgBeyond = spenders.length ? totalBeyond / spenders.length : 0;
  const keysFound = counted.reduce((s, r) => s + r.keys_held, 0);
  const finishers = counted.filter((r) => r.finished).length;
  const perKey = keysFound ? total / keysFound : 0;
  const started = Date.parse(hunt.starts_at) <= now;
  const over = Date.parse(hunt.ends_at) <= now;

  // Planning a future hunt: a prize pool and its keys
  const pool = num(q.pool, 50_000);
  const winnersPlan = Math.round(num(q.winners, 10));
  const keysPlan = Math.round(num(q.keys, keys || 10));
  const perPlayer = avgBeyond * NAIRA_A_COIN; // naira an average spender pays beyond the free coins
  const playersNeeded = perPlayer > 0 ? Math.ceil(pool / perPlayer) : null;
  const allKeysCost = perKey * keysPlan; // coins a hunter spends going for every key, at this hunt's cost a key

  const stat = (label: string, coins: number, sub?: string) => (
    <div className="flex flex-col rounded-2xl bg-ink p-4">
      <span className="text-xs font-bold uppercase tracking-wide text-muted">{label}</span>
      <span className="font-display text-2xl font-extrabold tabular-nums">{n0(coins)} coins</span>
      <span className="text-sm text-muted">{sub ?? `≈ ${naira(coins)}`}</span>
    </div>
  );

  return (
    <main className="mx-auto flex max-w-5xl flex-col gap-8 px-4 py-8 sm:px-6">
      <section className="flex flex-col gap-3">
        <h1 className="font-display text-2xl font-extrabold">What hunters spend</h1>
        <p className="text-sm text-muted">
          Every charge a hunter pays while they&apos;re in a running hunt (fares, fuel, vehicles, fines, tools, stakes), not coins bought. &ldquo;Beyond the free 500&rdquo; takes off the 500
          coins everyone gets on joining. Staff, admins and test accounts are listed but not counted. Charges are marked with their hunt from 23 Dec 2026. ₦ at ₦1 a coin (the
          smallest pack; bigger packs give more coins a naira).
        </p>
        <div className="flex flex-wrap gap-2">
          {hunts.map((h) => (
            <Link
              key={h.id}
              href={`/admin/spending?hunt=${h.id}`}
              className={`rounded-full px-3 py-1 text-sm font-bold ${h.id === hunt.id ? "bg-gold text-ink" : "bg-ink-2 text-paper"}`}
            >
              {h.test_only && !h.title.startsWith("🧪") ? "🧪 " : ""}
              {h.title} · {lagos(h.starts_at)}
            </Link>
          ))}
        </div>
      </section>

      <section className="flex flex-col gap-4 rounded-3xl bg-ink-2 p-6">
        <div>
          <h2 className="font-display text-xl font-extrabold">{hunt.title}</h2>
          <p className="text-sm text-muted">
            {lagos(hunt.starts_at)} – {lagos(hunt.ends_at)} · {over ? "over" : started ? "running now" : "not started yet"} · {keys} keys · prize {hunt.prize} ({hunt.winners}{" "}
            winner{hunt.winners === 1 ? "" : "s"}) · {counted.length} hunters joined, {spenders.length} spent coins{finishers ? `, ${finishers} found every key` : ""}
          </p>
        </div>
        {!started && <p className="text-sm text-gold">The hunt hasn&apos;t started: its charges show here as hunters pay them.</p>}
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {stat("Spent in all", total, `≈ ${naira(total)} · beyond the free 500: ${naira(totalBeyond)}`)}
          {stat("Average a hunter", avg, `beyond the free 500: ${n0(avgBeyond)} coins ≈ ${naira(avgBeyond)}`)}
          {stat("Middle hunter", pick(spentSorted, 0.5), `beyond the free 500: ${naira(pick(beyondSorted, 0.5))} · top quarter from ${naira(pick(beyondSorted, 0.75))}`)}
          {stat("Spent a key found", perKey, `${keysFound} keys found · most by one hunter: ${n0(spentSorted.at(-1) ?? 0)} coins`)}
        </div>
      </section>

      <section className="flex flex-col gap-4 rounded-3xl bg-ink-2 p-6">
        <div>
          <h2 className="font-display text-xl font-extrabold">Plan a hunt from this one</h2>
          <p className="text-sm text-muted">Uses this hunt&apos;s average spend beyond the free 500 and its coins spent a key found.</p>
        </div>
        <form method="get" className="flex flex-wrap items-end gap-3 text-sm">
          <input type="hidden" name="hunt" value={hunt.id} />
          <label className="flex flex-col gap-1">
            <span className="text-muted">Prize pool (₦)</span>
            <input name="pool" inputMode="numeric" defaultValue={pool} className="w-32 rounded-xl bg-ink px-3 py-2 tabular-nums" />
          </label>
          <label className="flex flex-col gap-1">
            <span className="text-muted">Winners</span>
            <input name="winners" inputMode="numeric" defaultValue={winnersPlan} className="w-20 rounded-xl bg-ink px-3 py-2 tabular-nums" />
          </label>
          <label className="flex flex-col gap-1">
            <span className="text-muted">Keys</span>
            <input name="keys" inputMode="numeric" defaultValue={keysPlan} className="w-20 rounded-xl bg-ink px-3 py-2 tabular-nums" />
          </label>
          <button type="submit" className="rounded-xl bg-gold px-4 py-2 font-bold text-ink">
            Work it out
          </button>
        </form>
        {spenders.length === 0 ? (
          <p className="text-sm text-muted">Nothing to go on yet: no counted hunter has spent coins in this hunt.</p>
        ) : (
          <ul className="flex list-disc flex-col gap-1 pl-5 text-sm">
            <li>
              ₦{n0(pool)} for {winnersPlan} winner{winnersPlan === 1 ? "" : "s"} is ₦{n0(pool / winnersPlan)} each.
            </li>
            <li>
              A hunter here spent {naira(avgBeyond)} beyond the free 500 on average, so ₦{n0(pool)} back needs about{" "}
              <strong>{playersNeeded != null ? n0(playersNeeded) : "—"} hunters who spend</strong>
              {spenders.length < counted.length ? ` (here ${Math.round((100 * spenders.length) / Math.max(1, counted.length))}% of those who joined spent anything)` : ""}.
            </li>
            <li>
              A key found cost {n0(perKey)} coins here, so going for all {keysPlan} keys costs a hunter about <strong>{n0(allKeysCost)} coins ≈ {naira(allKeysCost)}</strong>
              {allKeysCost > FREE_COINS ? `, ${naira(allKeysCost - FREE_COINS)} beyond the free 500` : ""}. More keys, more spent a hunter.
            </li>
            <li className="text-muted">
              Coins are free while the shop is on test keys, so hunters may spend more freely now than with real money: treat these as the top of the range.
            </li>
          </ul>
        )}
      </section>

      {reasons.length > 0 && (
        <section className="flex flex-col gap-3 rounded-3xl bg-ink-2 p-6">
          <h2 className="font-display text-xl font-extrabold">What the coins went on</h2>
          <table className="w-full text-left text-sm">
            <thead className="text-muted">
              <tr>
                <th className="py-1 pr-3 font-semibold">Charge</th>
                <th className="py-1 pr-3 text-right font-semibold">Times</th>
                <th className="py-1 pr-3 text-right font-semibold">Hunters</th>
                <th className="py-1 text-right font-semibold">Coins</th>
              </tr>
            </thead>
            <tbody>
              {reasons.slice(0, 25).map((r) => (
                <tr key={r.reason} className="border-t border-line">
                  <td className="py-1 pr-3">{r.reason}</td>
                  <td className="py-1 pr-3 text-right tabular-nums">{n0(r.charges)}</td>
                  <td className="py-1 pr-3 text-right tabular-nums">{n0(r.players)}</td>
                  <td className="py-1 text-right tabular-nums">{n0(r.spent)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      )}

      <section className="flex flex-col gap-3 rounded-3xl bg-ink-2 p-6">
        <h2 className="font-display text-xl font-extrabold">Each hunter</h2>
        {rows.length === 0 ? (
          <p className="text-sm text-muted">No one has joined yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="text-muted">
                <tr>
                  <th className="py-1 pr-3 font-semibold">Hunter</th>
                  <th className="py-1 pr-3 text-right font-semibold">Keys</th>
                  <th className="py-1 pr-3 text-right font-semibold">Spent</th>
                  <th className="py-1 pr-3 text-right font-semibold">Beyond the free 500</th>
                  <th className="py-1 pr-3 text-right font-semibold">Earned in play</th>
                  <th className="py-1 text-right font-semibold">Bought</th>
                </tr>
              </thead>
              <tbody>
                {[...rows]
                  .sort((a, b) => Number(b.counts) - Number(a.counts) || b.spent - a.spent || a.username.localeCompare(b.username))
                  .map((r) => (
                    <tr key={r.user_id} className={`border-t border-line ${r.counts ? "" : "text-muted"}`}>
                      <td className="py-1 pr-3">
                        {r.username}
                        {r.finished ? " 🏆" : ""}
                        {r.counts ? "" : " (not counted)"}
                      </td>
                      <td className="py-1 pr-3 text-right tabular-nums">{r.keys_held}</td>
                      <td className="py-1 pr-3 text-right tabular-nums">{n0(r.spent)}</td>
                      <td className="py-1 pr-3 text-right tabular-nums">{n0(beyond(r))}</td>
                      <td className="py-1 pr-3 text-right tabular-nums">{n0(r.earned)}</td>
                      <td className="py-1 text-right tabular-nums">{n0(r.bought)}</td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </main>
  );
}
