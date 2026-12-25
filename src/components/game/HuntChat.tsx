"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { GameKeys, useGameKeys } from "@/components/game/puzzles/GameKeys";

/**
 * The hunt's chat (owner, 25 Dec 2026): a hunter taps 💬, picks a mood (😤 Rant, 😠 Vex, 😄 Joy…) and says one short
 * thing. Every hunter in the same hunt reads it in this panel, which slides in from the left like the other icons' panels
 * (owner: "Everyone, but not floating on their head… the chat icon can be opened and closed like others").
 * The server does the checking (chat_post): up to 80 characters, one post every 30 seconds, and no insults, swear words,
 * phone numbers, emails, links or key answers. Nothing here goes on the broadcast.
 */
export const CHAT_MAX = 80;
export const OPTION_MAX = 30;

export const MOODS = [
  { id: "joy", emoji: "😄", label: "Joy" },
  { id: "rant", emoji: "😤", label: "Rant" },
  { id: "vex", emoji: "😠", label: "Vex" },
  { id: "lol", emoji: "😂", label: "LOL" },
  { id: "shock", emoji: "😱", label: "Shock" },
] as const;
type Mood = (typeof MOODS)[number]["id"];
const moodOf = (id: string) => MOODS.find((m) => m.id === id) ?? MOODS[0];

export type ChatMessage = {
  id: number;
  name: string;
  mood: Mood;
  text: string;
  at: string;
  mine: boolean;
  official?: boolean; // posted by an admin: shown as Loota
  kind?: "msg" | "poll";
  options?: string[];
  votes?: number[];
  my?: number | null; // the reader's own vote
  closes?: string;
};
type Feed = { admin: boolean; messages: ChatMessage[] } | null;

const REFUSED: Record<string, string> = {
  rude: "That has a word we don't allow. Try saying it another way.",
  phone: "No phone numbers in the chat.",
  contact: "No emails or handles in the chat.",
  link: "No links in the chat.",
  spoiler: "That gives away a key's answer. Keep it to yourself!",
  long: `Keep it to ${CHAT_MAX} characters.`,
  empty: "Type something first.",
  mood: "Pick a mood first.",
  no_hunt: "The chat opens while you're in a live hunt.",
  options: "A poll needs 2 to 4 answers.",
  option_long: `Keep each answer to ${OPTION_MAX} characters.`,
  option_same: "Two answers are the same.",
  poll_open: "Your last poll is still open. Wait for it to close.",
  admin: "Only Loota can do that.",
  voted: "You've already voted.",
  closed: "That poll has closed.",
  no_poll: "That poll is gone.",
  choice: "Pick one of the answers.",
};

/**
 * The feed, read every few seconds: fast while the panel is open, slow while it's shut (enough to light the icon when
 * someone says something new). `unread` counts messages from others since the panel was last open.
 */
export function useHuntChat(huntId: string | null, open: boolean) {
  const [supabase] = useState(createClient);
  const [feed, setFeed] = useState<Feed>(null);
  const [seenId, setSeenId] = useState(0);
  const live = useRef(true);
  const openRef = useRef(open);

  const pull = useCallback(async () => {
    const { data } = await supabase.rpc("chat_feed");
    if (!live.current) return;
    const f = data as Feed;
    const ok = f && Array.isArray(f.messages) ? f : null;
    setFeed(ok);
    // Read while the panel is open: the icon's count starts again from here
    if (openRef.current && ok?.messages.length) setSeenId(ok.messages[ok.messages.length - 1].id);
  }, [supabase]);

  useEffect(() => {
    live.current = true;
    openRef.current = open;
    if (!huntId) return;
    void pull();
    const t = setInterval(() => {
      if (document.visibilityState === "visible") void pull();
    }, open ? 4000 : 20000);
    return () => {
      live.current = false;
      clearInterval(t);
    };
  }, [huntId, open, pull]);

  const shown = huntId ? feed : null; // out of a hunt: no chat
  const unread = open ? 0 : (shown?.messages ?? []).filter((m) => m.id > seenId && !m.mine).length;
  return { feed: shown, unread, refresh: pull };
}

function ago(at: string, now: number) {
  const s = Math.max(0, Math.round((now - Date.parse(at)) / 1000));
  if (s < 60) return "now";
  if (s < 3600) return `${Math.floor(s / 60)}m`;
  return `${Math.floor(s / 3600)}h`;
}

/** Loota's own mark on an admin's post (owner, 25 Dec 2026: "It will show loota and not the name of the hunter"). */
function LootaName() {
  return (
    <span className="inline-flex items-center gap-1 text-gold" data-official="">
      Loota
      <span className="rounded bg-gold px-1 text-[9px] font-extrabold leading-4 text-ink">OFFICIAL</span>
    </span>
  );
}

/** A poll in the feed: tap an answer to vote (once); after voting, or once it closes, the counts show as bars. */
function PollCard({ m, now, onVote }: { m: ChatMessage; now: number; onVote: (id: number, choice: number) => void }) {
  const options = m.options ?? [];
  const votes = m.votes ?? options.map(() => 0);
  const total = votes.reduce((a, b) => a + b, 0);
  const left = m.closes ? Math.max(0, Math.ceil((Date.parse(m.closes) - now) / 1000)) : 0;
  const open = left > 0;
  const voted = m.my != null;
  const showCounts = voted || !open;
  return (
    <div className="flex flex-col gap-1.5" data-poll={m.id}>
      <span className="break-words font-bold">📊 {m.text}</span>
      {options.map((o, i) => {
        const pct = total ? Math.round((votes[i] / total) * 100) : 0;
        return showCounts ? (
          <div key={i} className="relative overflow-hidden rounded-lg bg-ink/40 px-2.5 py-1.5 text-xs" data-poll-result={i}>
            <span className={`absolute inset-y-0 left-0 ${m.my === i ? "bg-gold/60" : "bg-paper/15"}`} style={{ width: `${pct}%` }} aria-hidden="true" />
            <span className="relative flex justify-between gap-2">
              <span className="truncate font-bold">
                {m.my === i ? "✓ " : ""}
                {o}
              </span>
              <span className="tabular-nums">
                {votes[i]} · {pct}%
              </span>
            </span>
          </div>
        ) : (
          <button key={i} type="button" onClick={() => onVote(m.id, i)} className="rounded-lg bg-ink px-2.5 py-1.5 text-left text-xs font-bold text-paper ring-1 ring-line active:scale-[0.98]" data-poll-option={i}>
            {o}
          </button>
        );
      })}
      <span className="text-[10px] opacity-70">
        {total} vote{total === 1 ? "" : "s"} · {open ? `closes in ${Math.floor(left / 60)}:${String(left % 60).padStart(2, "0")}` : "closed"}
      </span>
    </div>
  );
}

export function HuntChatPanel({ feed, onClose, refresh }: { feed: Feed; onClose: () => void; refresh: () => Promise<void> }) {
  const [supabase] = useState(createClient);
  const keys = useGameKeys();
  const [mood, setMood] = useState<Mood>("joy");
  const [text, setText] = useState("");
  const [polling, setPolling] = useState(false); // writing a poll instead of a message
  const [answers, setAnswers] = useState<string[]>(["", ""]);
  const [note, setNote] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const [waitUntil, setWaitUntil] = useState(0);
  const [now, setNow] = useState(() => Date.now());
  const list = useRef<HTMLOListElement>(null);
  const messages = feed?.messages ?? [];
  const lastId = messages.length ? messages[messages.length - 1].id : 0;
  const admin = !!feed?.admin; // an admin always posts as Loota, with no wait

  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);
  useEffect(() => {
    requestAnimationFrame(() => list.current?.scrollTo({ top: list.current.scrollHeight }));
  }, [lastId]);

  const wait = admin ? 0 : Math.max(0, Math.ceil((waitUntil - now) / 1000));
  const filled = answers.map((a) => a.trim()).filter(Boolean);
  const ready = polling ? !!text.trim() && filled.length >= 2 : !!text.trim();

  async function send() {
    const body = text.replace(/\s+/g, " ").trim();
    if (!ready || sending || wait > 0) return;
    setSending(true);
    const { data, error } = polling
      ? await supabase.rpc("chat_poll", { p_mood: mood, p_question: body, p_options: filled, p_official: admin })
      : await supabase.rpc("chat_post", { p_mood: mood, p_body: body, p_official: admin });
    setSending(false);
    const r = data as { ok: boolean; reason?: string; seconds?: number } | null;
    if (error || !r) {
      setNote("Couldn't send that. Check your connection.");
      return;
    }
    if (!r.ok) {
      if (r.reason === "wait") {
        setWaitUntil(Date.now() + (r.seconds ?? 30) * 1000);
        setNote(null);
      } else setNote(REFUSED[r.reason ?? ""] ?? "Couldn't send that.");
      return;
    }
    setText("");
    setNote(null);
    if (polling) {
      setPolling(false);
      setAnswers(["", ""]);
    }
    if (!admin) setWaitUntil(Date.now() + 30_000);
    await refresh();
  }

  async function vote(id: number, choice: number) {
    const { data } = await supabase.rpc("chat_vote", { p_id: id, p_choice: choice });
    const r = data as { ok: boolean; reason?: string } | null;
    if (r && !r.ok) setNote(REFUSED[r.reason ?? ""] ?? "Couldn't vote.");
    await refresh();
  }

  async function hide(id: number) {
    await supabase.rpc("chat_hide", { p_id: id });
    await refresh();
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-3 p-4 text-paper" data-keys-scope="" data-hunt-chat="">
      <div className="flex items-center justify-between">
        <p className="font-display text-lg font-extrabold">💬 Hunt chat</p>
        <button type="button" aria-label="Close" onClick={onClose} className="flex size-9 items-center justify-center rounded-lg bg-ink-2 text-paper">
          ✕
        </button>
      </div>

      <ol ref={list} className="flex min-h-[8rem] flex-1 flex-col gap-2 overflow-y-auto overscroll-contain rounded-xl bg-ink-2/60 p-3 text-sm" aria-live="polite">
        {!feed && <li className="text-muted">{"The chat opens while you're in a live hunt."}</li>}
        {feed && messages.length === 0 && <li className="text-muted">{"Quiet so far. How's the hunt going? Rant, vex, cheer or start a poll."}</li>}
        {messages.map((m) => {
          const md = moodOf(m.mood);
          const bubble = m.official ? "bg-ink ring-2 ring-gold" : m.mine ? "bg-gold text-ink" : "bg-ink-2";
          return (
            <li key={m.id} className={`flex items-start gap-2 ${m.kind === "poll" ? "w-[90%]" : "max-w-[90%]"} ${m.mine && !m.official ? "flex-row-reverse self-end" : "self-start"}`} data-chat-msg={m.id}>
              <span className="mt-0.5 text-xl leading-none" role="img" aria-label={md.label}>
                {md.emoji}
              </span>
              <div className={`min-w-0 flex-1 rounded-2xl px-3 py-1.5 ${bubble}`}>
                <span className="flex items-baseline gap-2 text-[11px] font-bold">
                  <span className="truncate opacity-90">{m.official ? <LootaName /> : <span className="opacity-70">{m.mine ? "You" : m.name}</span>}</span>
                  <span className="font-normal opacity-70">{ago(m.at, now)}</span>
                  {admin && !m.mine && (
                    <button type="button" onClick={() => void hide(m.id)} className="ml-auto font-bold text-danger-text underline" aria-label={`Hide ${m.name}'s ${m.kind === "poll" ? "poll" : "message"}`}>
                      hide
                    </button>
                  )}
                </span>
                {m.kind === "poll" ? <PollCard m={m} now={now} onVote={(id, c) => void vote(id, c)} /> : <span className="break-words">{m.text}</span>}
              </div>
            </li>
          );
        })}
      </ol>

      <div className="flex gap-1.5" role="radiogroup" aria-label="Your mood">
        {MOODS.map((m) => (
          <button
            key={m.id}
            type="button"
            role="radio"
            aria-checked={mood === m.id}
            onClick={() => setMood(m.id)}
            className={`flex h-12 min-w-0 flex-1 flex-col items-center justify-center rounded-xl text-[10px] font-bold leading-tight ${mood === m.id ? "bg-gold text-ink" : "bg-ink-2 text-paper"}`}
            data-mood={m.id}
          >
            <span className="text-lg leading-none" aria-hidden="true">
              {m.emoji}
            </span>
            {m.label}
          </button>
        ))}
      </div>

      {polling && (
        <div className="flex flex-col gap-1.5" data-poll-answers="">
          {answers.map((a, i) => (
            <div key={i} className="flex gap-1.5">
              <input
                value={a}
                onChange={(e) => {
                  const next = [...answers];
                  next[i] = e.target.value.slice(0, OPTION_MAX);
                  setAnswers(next);
                  if (note) setNote(null);
                }}
                maxLength={OPTION_MAX}
                placeholder={`Answer ${i + 1}`}
                aria-label={`Answer ${i + 1}`}
                inputMode={keys ? "none" : undefined}
                data-keys="text"
                autoComplete="off"
                className="h-10 min-w-0 flex-1 rounded-xl border-[1.5px] border-line bg-ink px-3 text-sm text-paper outline-none focus:border-gold"
              />
              {answers.length > 2 && (
                <button type="button" aria-label={`Remove answer ${i + 1}`} onClick={() => setAnswers(answers.filter((_, j) => j !== i))} className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-ink-2 text-muted">
                  ✕
                </button>
              )}
            </div>
          ))}
          {answers.length < 4 && (
            <button type="button" onClick={() => setAnswers([...answers, ""])} className="h-9 rounded-xl bg-ink-2 text-xs font-bold text-paper" data-poll-add="">
              + Add an answer
            </button>
          )}
        </div>
      )}

      {note && <p className="text-xs text-danger-text" data-chat-note="">{note}</p>}
      <form
        className="flex gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          void send();
        }}
      >
        <button
          type="button"
          aria-pressed={polling}
          aria-label={polling ? "Back to a message" : "Start a poll"}
          title={polling ? "Back to a message" : "Start a poll"}
          disabled={!feed}
          onClick={() => {
            setPolling(!polling);
            setNote(null);
          }}
          className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-lg disabled:opacity-50 ${polling ? "bg-gold text-ink" : "bg-ink-2 text-paper"}`}
          data-poll-toggle=""
        >
          📊
        </button>
        <div className="relative min-w-0 flex-1">
          <input
            value={text}
            onChange={(e) => {
              setText(e.target.value.slice(0, CHAT_MAX));
              if (note) setNote(null);
            }}
            maxLength={CHAT_MAX}
            disabled={!feed}
            placeholder={polling ? "📊 Ask the hunt a question" : `${moodOf(mood).emoji} What's on your mind?`}
            aria-label={polling ? "Your poll question" : "Your message"}
            inputMode={keys ? "none" : undefined}
            data-keys="text"
            autoComplete="off"
            className="h-11 w-full rounded-xl border-[1.5px] border-line bg-ink pl-3 pr-12 text-sm text-paper outline-none focus:border-gold disabled:opacity-50"
          />
          <span className={`pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-[11px] tabular-nums ${text.length >= CHAT_MAX ? "text-danger-text" : "text-muted"}`} aria-hidden="true">
            {CHAT_MAX - text.length}
          </span>
        </div>
        <button type="submit" disabled={!feed || sending || wait > 0 || !ready} className="h-11 min-w-[4.5rem] shrink-0 rounded-xl bg-gold px-4 text-sm font-bold tabular-nums text-ink disabled:opacity-50">
          {wait > 0 ? `${wait}s` : polling ? "Ask" : "Send"}
        </button>
      </form>
      <p className="-mt-1 text-[11px] text-muted">
        {admin ? "You post as Loota. Everyone in this hunt can read it." : "Everyone in this hunt can read it. Keep it friendly: no insults, numbers, links or answers. Polls stay open 10 minutes."}
      </p>
      <GameKeys follow className="rounded-xl" />
    </div>
  );
}
