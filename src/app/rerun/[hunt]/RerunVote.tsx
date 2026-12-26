"use client";

import { useState, type ReactNode } from "react";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";

export type RerunPoll = {
  hunt: string;
  title: string;
  prize: string;
  startsAt: string;
  endsAt: string;
  hunters: number;
  closesAt: string;
  /** The day the next hunt would run, or null. */
  nextAt: string | null;
  open: boolean;
  signedIn: boolean;
  votes: number;
  /** Votes that could play on nextAt. */
  onDate: number;
  play: { yes: number; maybe: number; no: number };
  day: { sat: number; sun: number; weekday: number };
  mine: { onDate: boolean; play: Play; day: Day | null } | null;
};
type Play = "yes" | "maybe" | "no";
type Day = "sat" | "sun" | "weekday";

const lagos = (iso: string, opts: Intl.DateTimeFormatOptions) => new Date(iso).toLocaleString("en-NG", { timeZone: "Africa/Lagos", ...opts });

/** One answer, as a big tappable chip. */
function Choice({ on, onClick, children, name }: { on: boolean; onClick: () => void; children: ReactNode; name: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={on}
      data-choice={name}
      className={`min-h-12 rounded-xl px-4 text-left text-sm font-bold transition-colors ${on ? "bg-gold text-ink" : "bg-ink text-paper ring-1 ring-line hover:ring-gold/60"}`}
    >
      {children}
    </button>
  );
}

/** A result line with its bar. */
function Bar({ label, n, of, gold }: { label: string; n: number; of: number; gold?: boolean }) {
  const pct = of ? Math.round((n / of) * 100) : 0;
  return (
    <div className="flex flex-col gap-1">
      <div className="flex items-baseline justify-between gap-3 text-sm">
        <span className="text-paper">{label}</span>
        <span className="tabular-nums text-muted">
          {n} · {pct}%
        </span>
      </div>
      <div className="h-2.5 overflow-hidden rounded-full bg-ink">
        <div className={`h-full rounded-full ${gold ? "bg-gold" : "bg-paper/50"}`} style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}

export function RerunVote({ initial }: { initial: RerunPoll }) {
  const [supabase] = useState(createClient);
  const [poll, setPoll] = useState(initial);
  const [onDate, setOnDate] = useState<boolean | null>(initial.mine?.onDate ?? null);
  const [play, setPlay] = useState<Play | null>(initial.mine?.play ?? null);
  const [day, setDay] = useState<Day | null>(initial.mine?.day ?? null);
  const [editing, setEditing] = useState(!initial.mine);
  const [sending, setSending] = useState(false);
  const [note, setNote] = useState<string | null>(null);

  const closes = lagos(poll.closesAt, { weekday: "long", day: "numeric", month: "long", hour: "numeric", minute: "2-digit" });
  const closesDay = lagos(poll.closesAt, { weekday: "long", day: "numeric", month: "long" });
  const next = poll.nextAt ? lagos(poll.nextAt, { weekday: "long", day: "numeric", month: "long" }) : null;
  const needsDate = !!next;
  const showResults = !poll.open || (!!poll.mine && !editing);

  async function send() {
    if (!play || (needsDate && onDate === null) || sending) return;
    setSending(true);
    setNote(null);
    const { data, error } = await supabase.rpc("rerun_vote", { p_hunt: poll.hunt, p_again: onDate ?? false, p_play: play, p_day: day });
    setSending(false);
    const r = data as { ok: boolean; reason?: string; poll?: RerunPoll } | null;
    if (error || !r) return setNote("Couldn't send your vote. Check your connection and try again.");
    if (!r.ok || !r.poll) {
      return setNote(r.reason === "closed" ? "This poll has closed." : r.reason === "signed_out" ? "Sign in to vote." : "Answer the first two questions.");
    }
    setPoll(r.poll);
    setEditing(false);
  }

  return (
    <>
      <div className="flex flex-col gap-2">
        <p className="text-sm font-bold uppercase tracking-wide text-gold">Poll</p>
        <h1 className="font-display text-3xl font-extrabold leading-tight">Do you want another treasure hunt?</h1>
        <p className="text-muted">
          Thank you to the {poll.hunters.toLocaleString("en-NG")} hunters who played &ldquo;{poll.title}&rdquo;. The next hunt would be a brand new story, with new places to find.
          {next && ` If enough of you vote by ${closesDay}, we'll run it on ${next}.`}
        </p>
      </div>

      {poll.open && !poll.signedIn && (
        <section className="flex flex-col gap-3 rounded-[22px] bg-ink-2 p-5">
          <p className="font-bold">Sign in to vote</p>
          <p className="text-sm text-muted">One vote per hunter. {poll.votes ? `${poll.votes} ${poll.votes === 1 ? "hunter has" : "hunters have"} voted so far.` : "Be the first to vote."}</p>
          <Link href={`/login?next=${encodeURIComponent(`/rerun/${poll.hunt}`)}`} className="flex h-12 items-center justify-center rounded-xl bg-gold px-5 font-bold text-ink" data-rerun-signin="">
            Sign in to vote
          </Link>
          <p className="text-xs text-muted">
            New to Loota?{" "}
            <Link href="/signup" className="font-bold text-paper underline">
              Make an account
            </Link>{" "}
            first, then come back to this page.
          </p>
        </section>
      )}

      {poll.open && poll.signedIn && editing && (
        <section className="flex flex-col gap-5 rounded-[22px] bg-ink-2 p-5" data-rerun-form="">
          <fieldset className="flex flex-col gap-2">
            <legend className="mb-2 font-bold">1. Do you want another treasure hunt?</legend>
            <Choice name="play-yes" on={play === "yes"} onClick={() => setPlay("yes")}>
              Yes, count me in
            </Choice>
            <Choice name="play-maybe" on={play === "maybe"} onClick={() => setPlay("maybe")}>
              Maybe
            </Choice>
            <Choice name="play-no" on={play === "no"} onClick={() => setPlay("no")}>
              No, not this time
            </Choice>
          </fieldset>
          {next && (
            <fieldset className="flex flex-col gap-2">
              <legend className="mb-2 font-bold">2. Could you play on {next}?</legend>
              <Choice name="date-yes" on={onDate === true} onClick={() => setOnDate(true)}>
                Yes, that day works
              </Choice>
              <Choice name="date-no" on={onDate === false} onClick={() => setOnDate(false)}>
                No, another day is better
              </Choice>
            </fieldset>
          )}
          <fieldset className="flex flex-col gap-2">
            <legend className="mb-2 font-bold">
              {next ? 3 : 2}. Which day of the week suits you best? <span className="font-normal text-muted">(if you like)</span>
            </legend>
            <div className="grid grid-cols-3 gap-2">
              {(
                [
                  ["sat", "Saturday"],
                  ["sun", "Sunday"],
                  ["weekday", "A weekday"],
                ] as const
              ).map(([k, label]) => (
                <Choice key={k} name={`day-${k}`} on={day === k} onClick={() => setDay(day === k ? null : k)}>
                  {label}
                </Choice>
              ))}
            </div>
          </fieldset>
          {note && (
            <p className="text-sm text-danger-text" data-rerun-note="">
              {note}
            </p>
          )}
          <button type="button" onClick={() => void send()} disabled={!play || (needsDate && onDate === null) || sending} className="h-12 rounded-xl bg-gold px-5 font-bold text-ink disabled:opacity-50" data-rerun-send="">
            {sending ? "Sending…" : poll.mine ? "Change my vote" : "Send my vote"}
          </button>
          <p className="text-xs text-muted">You can change your vote until {closes} (Lagos time).</p>
        </section>
      )}

      {showResults && (
        <section className="flex flex-col gap-5 rounded-[22px] bg-ink-2 p-5" data-rerun-results="">
          {poll.mine && poll.open && (
            <div className="flex flex-col gap-1">
              <p className="font-display text-xl font-extrabold text-gold">Thanks for voting!</p>
              <p className="text-sm text-muted">
                You said: {poll.mine.play === "yes" ? "you want another hunt" : poll.mine.play === "maybe" ? "maybe another hunt" : "not this time"}
                {next && (poll.mine.onDate ? `; ${next} works for you` : "; another day is better")}.{" "}
                <button type="button" onClick={() => setEditing(true)} className="font-bold text-paper underline" data-rerun-change="">
                  Change it
                </button>
              </p>
            </div>
          )}
          {!poll.open && <p className="font-display text-xl font-extrabold">This poll has closed</p>}
          <p className="text-sm text-muted">
            {poll.votes} {poll.votes === 1 ? "vote" : "votes"} so far{poll.open ? `. It closes ${closes}.` : "."}
          </p>
          <div className="flex flex-col gap-3">
            <p className="font-bold">Another treasure hunt?</p>
            <Bar label="Yes, count me in" n={poll.play.yes} of={poll.votes} gold />
            <Bar label="Maybe" n={poll.play.maybe} of={poll.votes} />
            <Bar label="No" n={poll.play.no} of={poll.votes} />
          </div>
          {next && (
            <div className="flex flex-col gap-3">
              <p className="font-bold">Could play on {next}?</p>
              <Bar label="Yes, that day works" n={poll.onDate} of={poll.votes} gold />
              <Bar label="No, another day" n={poll.votes - poll.onDate} of={poll.votes} />
            </div>
          )}
          {poll.day.sat + poll.day.sun + poll.day.weekday > 0 && (
            <div className="flex flex-col gap-3">
              <p className="font-bold">Best day</p>
              {(
                [
                  ["sat", "Saturday"],
                  ["sun", "Sunday"],
                  ["weekday", "A weekday"],
                ] as const
              ).map(([k, label]) => (
                <Bar key={k} label={label} n={poll.day[k]} of={poll.day.sat + poll.day.sun + poll.day.weekday} />
              ))}
            </div>
          )}
          <Link href="/lobby" className="flex h-12 items-center justify-center rounded-xl bg-ink px-5 font-bold text-paper ring-1 ring-line">
            Go to the lobby
          </Link>
        </section>
      )}
    </>
  );
}
