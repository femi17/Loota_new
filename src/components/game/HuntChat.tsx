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

export const MOODS = [
  { id: "joy", emoji: "😄", label: "Joy" },
  { id: "rant", emoji: "😤", label: "Rant" },
  { id: "vex", emoji: "😠", label: "Vex" },
  { id: "lol", emoji: "😂", label: "LOL" },
  { id: "shock", emoji: "😱", label: "Shock" },
] as const;
type Mood = (typeof MOODS)[number]["id"];
const moodOf = (id: string) => MOODS.find((m) => m.id === id) ?? MOODS[0];

export type ChatMessage = { id: number; name: string; mood: Mood; text: string; at: string; mine: boolean };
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

export function HuntChatPanel({ feed, onClose, refresh }: { feed: Feed; onClose: () => void; refresh: () => Promise<void> }) {
  const [supabase] = useState(createClient);
  const keys = useGameKeys();
  const [mood, setMood] = useState<Mood>("joy");
  const [text, setText] = useState("");
  const [note, setNote] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const [waitUntil, setWaitUntil] = useState(0);
  const [now, setNow] = useState(() => Date.now());
  const list = useRef<HTMLOListElement>(null);
  const messages = feed?.messages ?? [];
  const lastId = messages.length ? messages[messages.length - 1].id : 0;

  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);
  useEffect(() => {
    requestAnimationFrame(() => list.current?.scrollTo({ top: list.current.scrollHeight }));
  }, [lastId]);

  const wait = Math.max(0, Math.ceil((waitUntil - now) / 1000));

  async function send() {
    const body = text.replace(/\s+/g, " ").trim();
    if (!body || sending || wait > 0) return;
    setSending(true);
    const { data, error } = await supabase.rpc("chat_post", { p_mood: mood, p_body: body });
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
    setWaitUntil(Date.now() + 30_000);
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
        {feed && messages.length === 0 && <li className="text-muted">{"Quiet so far. How's the hunt going? Rant, vex or cheer."}</li>}
        {messages.map((m) => {
          const md = moodOf(m.mood);
          return (
            <li key={m.id} className={`flex max-w-[90%] items-start gap-2 ${m.mine ? "flex-row-reverse self-end" : "self-start"}`} data-chat-msg={m.id}>
              <span className="mt-0.5 text-xl leading-none" role="img" aria-label={md.label}>
                {md.emoji}
              </span>
              <div className={`min-w-0 rounded-2xl px-3 py-1.5 ${m.mine ? "bg-gold text-ink" : "bg-ink-2"}`}>
                <span className="flex items-baseline gap-2 text-[11px] font-bold opacity-70">
                  <span className="truncate">{m.mine ? "You" : m.name}</span>
                  <span className="font-normal">{ago(m.at, now)}</span>
                  {feed?.admin && !m.mine && (
                    <button type="button" onClick={() => void hide(m.id)} className="ml-auto font-bold text-danger-text underline" aria-label={`Hide ${m.name}'s message`}>
                      hide
                    </button>
                  )}
                </span>
                <span className="break-words">{m.text}</span>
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

      {note && <p className="text-xs text-danger-text" data-chat-note="">{note}</p>}
      <form
        className="flex gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          void send();
        }}
      >
        <div className="relative min-w-0 flex-1">
          <input
            value={text}
            onChange={(e) => {
              setText(e.target.value.slice(0, CHAT_MAX));
              if (note) setNote(null);
            }}
            maxLength={CHAT_MAX}
            disabled={!feed}
            placeholder={`${moodOf(mood).emoji} What's on your mind?`}
            aria-label="Your message"
            inputMode={keys ? "none" : undefined}
            data-keys="text"
            autoComplete="off"
            className="h-11 w-full rounded-xl border-[1.5px] border-line bg-ink pl-3 pr-12 text-sm text-paper outline-none focus:border-gold disabled:opacity-50"
          />
          <span className={`pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-[11px] tabular-nums ${text.length >= CHAT_MAX ? "text-danger-text" : "text-muted"}`} aria-hidden="true">
            {CHAT_MAX - text.length}
          </span>
        </div>
        <button type="submit" disabled={!feed || sending || wait > 0 || !text.trim()} className="h-11 min-w-[4.5rem] shrink-0 rounded-xl bg-gold px-4 text-sm font-bold tabular-nums text-ink disabled:opacity-50">
          {wait > 0 ? `${wait}s` : "Send"}
        </button>
      </form>
      <p className="-mt-1 text-[11px] text-muted">Everyone in this hunt can read it. Keep it friendly: no insults, numbers, links or answers.</p>
      <GameKeys follow className="rounded-xl" />
    </div>
  );
}
