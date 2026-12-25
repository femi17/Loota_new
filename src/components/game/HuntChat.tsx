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
  pinned?: boolean; // pinned to the top by an admin
  replies?: ChatMessage[]; // replies under it, oldest first (the newest 20)
  reply_count?: number;
};
type Feed = { admin: boolean; messages: ChatMessage[]; pinned?: ChatMessage | null } | null;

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
  poll_open: "You can start another poll 10 minutes after your last one.",
  admin: "Only Loota can do that.",
  voted: "You've already voted.",
  closed: "Voting closed when the hunt ended.",
  no_poll: "That poll is gone.",
  choice: "Pick one of the answers.",
  no_reply: "That message is gone, so you can't reply to it.",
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
    if (openRef.current && ok) setSeenId((s) => Math.max(s, newestId(ok.messages)));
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
  const unread = open ? 0 : everyItem(shown?.messages ?? []).filter((m) => m.id > seenId && !m.mine).length;
  return { feed: shown, unread, refresh: pull };
}

/** Every message and reply in the feed, for counting what's new. */
function everyItem(list: ChatMessage[]) {
  return list.flatMap((m) => [m, ...(m.replies ?? [])]);
}
const newestId = (list: ChatMessage[]) => everyItem(list).reduce((n, m) => Math.max(n, m.id), 0);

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

/**
 * A poll in the feed: tap an answer to vote (once). After voting, or once the hunt ends, each answer shows its count with
 * a thin line under it. Open until the hunt ends (owner, 25 Dec 2026: "vote close when the hunt ends"), and no boxes
 * ("do not box the chat").
 */
function PollCard({ m, now, onVote }: { m: ChatMessage; now: number; onVote: (id: number, choice: number) => void }) {
  const options = m.options ?? [];
  const votes = m.votes ?? options.map(() => 0);
  const total = votes.reduce((a, b) => a + b, 0);
  const open = m.closes ? Date.parse(m.closes) > now : false;
  const voted = m.my != null;
  const showCounts = voted || !open;
  return (
    <div className="mt-1 flex flex-col gap-2" data-poll={m.id}>
      <span className="break-words font-bold">📊 {m.text}</span>
      {options.map((o, i) => {
        const pct = total ? Math.round((votes[i] / total) * 100) : 0;
        return showCounts ? (
          <div key={i} className="flex flex-col gap-1 text-xs" data-poll-result={i}>
            <span className="flex justify-between gap-2">
              <span className={`truncate ${m.my === i ? "font-bold text-gold" : "text-paper"}`}>
                {m.my === i ? "✓ " : ""}
                {o}
              </span>
              <span className="tabular-nums text-muted">
                {votes[i]} · {pct}%
              </span>
            </span>
            <span className="h-1 overflow-hidden rounded-full bg-paper/10" aria-hidden="true">
              <span className={`block h-full rounded-full ${m.my === i ? "bg-gold" : "bg-paper/40"}`} style={{ width: `${pct}%` }} />
            </span>
          </div>
        ) : (
          <button key={i} type="button" onClick={() => onVote(m.id, i)} className="flex items-center gap-2 text-left text-sm text-paper active:opacity-70" data-poll-option={i}>
            <span className="size-4 shrink-0 rounded-full border-2 border-gold" aria-hidden="true" />
            {o}
          </button>
        );
      })}
      <span className="text-[11px] text-muted">
        {total} vote{total === 1 ? "" : "s"} · {open ? (voted ? "open until the hunt ends" : "tap an answer · open until the hunt ends") : "closed"}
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
  // Replying to a message (owner, 25 Dec 2026: "an option of reply in the thread so the convo, is organised")
  const [replyTo, setReplyTo] = useState<{ id: number; name: string } | null>(null);
  const [opened, setOpened] = useState<number[]>([]); // threads showing all their replies
  const input = useRef<HTMLInputElement>(null);
  const [pinOpen, setPinOpen] = useState(false); // the pinned item opened out (it shows as one line)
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
      : await supabase.rpc("chat_post", { p_mood: mood, p_body: body, p_official: admin, p_reply_to: replyTo?.id ?? null });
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
    if (replyTo && !opened.includes(replyTo.id)) setOpened([...opened, replyTo.id]);
    setReplyTo(null);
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

  /** Admins: pin one message or poll to the top (owner, 25 Dec 2026: "pin this poll so user do not miss it"). */
  async function pin(id: number, on: boolean) {
    await supabase.rpc("chat_pin", { p_id: id, p_pin: on });
    await refresh();
  }

  async function hide(id: number) {
    await supabase.rpc("chat_hide", { p_id: id });
    await refresh();
  }

  /** One message, poll or reply as an open row. `thread` is the message a reply goes under. */
  const item = (m: ChatMessage, thread: number) => {
    const md = moodOf(m.mood);
    const isReply = m.id !== thread;
    return (
      <div className="flex items-start gap-2.5">
        <span className={`mt-0.5 leading-none ${isReply ? "text-base" : "text-xl"}`} role="img" aria-label={md.label}>
          {md.emoji}
        </span>
        <div className={`min-w-0 flex-1 ${m.official ? "border-l-2 border-gold pl-2.5" : ""}`}>
          <span className="flex items-baseline gap-2 text-xs">
            {m.official ? <span className="font-bold"><LootaName /></span> : <span className={`truncate font-bold ${m.mine ? "text-gold" : "text-paper"}`}>{m.mine ? "You" : m.name}</span>}
            <span className="text-[11px] text-muted">{ago(m.at, now)}</span>
            <span className="ml-auto flex gap-3 text-[11px]">
              {feed && (
                <button
                  type="button"
                  onClick={() => {
                    setReplyTo({ id: thread, name: m.official ? "Loota" : m.mine ? "yourself" : m.name });
                    setPolling(false);
                    setNote(null);
                    input.current?.focus();
                  }}
                  className="text-muted underline"
                  aria-label={`Reply to ${m.official ? "Loota" : m.name}`}
                  data-chat-reply-to={m.id}
                >
                  reply
                </button>
              )}
              {/* Only Loota's own posts and polls can be pinned (owner, 25 Dec 2026: "I still pin on a user non admin chat, remove that") */}
              {admin && !isReply && m.official && (
                <button type="button" onClick={() => void pin(m.id, !m.pinned)} className="text-gold underline" aria-label={`${m.pinned ? "Unpin" : "Pin"} this ${m.kind === "poll" ? "poll" : "message"}`} data-chat-pin={m.id}>
                  {m.pinned ? "unpin" : "pin"}
                </button>
              )}
              {admin && !m.mine && (
                <button type="button" onClick={() => void hide(m.id)} className="text-danger-text underline" aria-label={`Hide ${m.name}'s ${m.kind === "poll" ? "poll" : "message"}`}>
                  hide
                </button>
              )}
            </span>
          </span>
          {m.kind === "poll" ? <PollCard m={m} now={now} onVote={(id, c) => void vote(id, c)} /> : <p className="break-words leading-snug text-paper/90">{m.text}</p>}
        </div>
      </div>
    );
  };

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-3 p-4 text-paper [&[data-keys-on]]:gap-2 short:[&[data-keys-on]]:pt-2" data-keys-scope="" data-hunt-chat="">
      <div className="flex items-center justify-between short:[[data-keys-on]_&]:hidden">
        <p className="font-display text-lg font-extrabold">💬 Hunt chat</p>
        <button type="button" aria-label="Close" onClick={onClose} className="flex size-9 items-center justify-center rounded-lg bg-ink-2 text-paper">
          ✕
        </button>
      </div>

      {/* The pinned item as one line, tap to open (owner, 25 Dec 2026: "reduce the space the pin comment or poll takes");
          out of the way while typing */}
      {feed?.pinned && (
        <div className="-mt-1 border-b border-gold/30 pb-2 [[data-keys-on]_&]:hidden" data-chat-pinned={feed.pinned.id}>
          <button type="button" onClick={() => setPinOpen(!pinOpen)} aria-expanded={pinOpen} className="flex w-full min-w-0 items-center gap-1.5 text-left text-xs" data-chat-pin-line="">
            <span aria-hidden="true">📌</span>
            <span className="shrink-0 font-bold text-gold">{feed.pinned.official ? "Loota" : feed.pinned.name}:</span>
            <span className="min-w-0 flex-1 truncate text-paper/90">
              {feed.pinned.kind === "poll" ? `📊 ${feed.pinned.text}` : feed.pinned.text}
            </span>
            {feed.pinned.kind === "poll" && !pinOpen && <span className="shrink-0 font-bold text-gold">{feed.pinned.my != null ? "voted" : "vote"}</span>}
            <span className="shrink-0 text-muted" aria-hidden="true">{pinOpen ? "▴" : "▾"}</span>
          </button>
          {pinOpen && (
            <div className="mt-1.5 pl-5 text-sm">
              {feed.pinned.kind === "poll" ? <PollCard m={feed.pinned} now={now} onVote={(id, c) => void vote(id, c)} /> : <p className="break-words leading-snug text-paper/90">{feed.pinned.text}</p>}
              {admin && (
                <button type="button" onClick={() => void pin(feed.pinned!.id, false)} className="mt-1 text-[11px] text-muted underline">
                  unpin
                </button>
              )}
            </div>
          )}
        </div>
      )}

      <ol ref={list} className="-mx-1 flex min-h-[8rem] flex-1 flex-col gap-3.5 [[data-keys-on]_&]:min-h-[3rem] overflow-y-auto overscroll-contain px-1 py-1 text-sm" aria-live="polite">
        {!feed && <li className="text-muted">{"The chat opens while you're in a live hunt."}</li>}
        {feed && messages.length === 0 && <li className="text-muted">{"Quiet so far. How's the hunt going? Rant, vex, cheer or start a poll."}</li>}
        {messages.map((m) => {
          const replies = m.replies ?? [];
          const all = opened.includes(m.id);
          const shownReplies = all ? replies : replies.slice(-2);
          const more = (m.reply_count ?? replies.length) - shownReplies.length;
          return (
            <li key={m.id} className="flex flex-col gap-2" data-chat-msg={m.id}>
              {item(m, m.id)}
              {(replies.length > 0 || replyTo?.id === m.id) && (
                <div className="ml-[1.1rem] flex flex-col gap-2 border-l border-line pl-4" data-chat-replies={m.id}>
                  {(all ? replies.length > 2 : more > 0) && (
                    <button type="button" onClick={() => setOpened(all ? opened.filter((x) => x !== m.id) : [...opened, m.id])} className="self-start text-[11px] font-bold text-muted underline">
                      {all ? "Show fewer replies" : `View ${more} more repl${more === 1 ? "y" : "ies"}`}
                    </button>
                  )}
                  {all && more > 0 && <span className="text-[11px] text-muted">Only the newest 20 replies show.</span>}
                  {shownReplies.map((r) => (
                    <div key={r.id} data-chat-reply={r.id}>
                      {item(r, m.id)}
                    </div>
                  ))}
                  {replyTo?.id === m.id && <span className="text-[11px] text-gold">Writing a reply…</span>}
                </div>
              )}
            </li>
          );
        })}
      </ol>

      <div className="flex gap-1.5 [[data-keys-on]_&]:-my-1" role="radiogroup" aria-label="Your mood">
        {MOODS.map((m) => (
          <button
            key={m.id}
            type="button"
            role="radio"
            aria-checked={mood === m.id}
            onClick={() => setMood(m.id)}
            className={`flex h-12 min-w-0 flex-1 flex-col items-center justify-center rounded-full text-[10px] font-bold leading-tight transition-colors [[data-keys-on]_&]:h-8 ${mood === m.id ? "bg-gold/15 text-gold" : "text-muted"}`}
            data-mood={m.id}
          >
            <span className="text-lg leading-none" aria-hidden="true">
              {m.emoji}
            </span>
            <span className="[[data-keys-on]_&]:hidden">{m.label}</span>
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
      {replyTo && (
        <p className="-mb-1 flex items-center gap-2 text-xs text-muted" data-chat-replying={replyTo.id}>
          <span aria-hidden="true">↩</span>
          <span className="min-w-0 truncate">
            Replying to <span className="font-bold text-paper">{replyTo.name}</span>
          </span>
          <button type="button" onClick={() => setReplyTo(null)} className="ml-auto underline" aria-label="Cancel the reply">
            cancel
          </button>
        </p>
      )}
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
          disabled={!feed || !!replyTo}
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
            ref={input}
            value={text}
            onChange={(e) => {
              setText(e.target.value.slice(0, CHAT_MAX));
              if (note) setNote(null);
            }}
            maxLength={CHAT_MAX}
            disabled={!feed}
            placeholder={polling ? "📊 Ask the hunt a question" : replyTo ? `${moodOf(mood).emoji} Your reply` : `${moodOf(mood).emoji} What's on your mind?`}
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
          {wait > 0 ? `${wait}s` : polling ? "Ask" : replyTo ? "Reply" : "Send"}
        </button>
      </form>
      <p className="-mt-1 text-[11px] text-muted [[data-keys-on]_&]:hidden">
        {admin ? "You post as Loota. Everyone in this hunt can read it." : "Everyone in this hunt can read it. Keep it friendly: no insults, numbers, links or answers. Polls stay open until the hunt ends."}
      </p>
      <GameKeys follow className="rounded-xl" />
    </div>
  );
}
