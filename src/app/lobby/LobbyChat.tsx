"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { SideDrawer } from "@/components/game/SideDrawer";

/**
 * The lobby chat (owner, 26 Dec 2026: "create a chat in the lobby, there should be likes, replies etc"). Every hunter can
 * read and post, in or out of a hunt. A message can be liked (♥, tap again to take it back) and replied to; replies sit
 * under their message. You can remove your own message. Admins post as Loota, and can pin a Loota post, hide a message or
 * mute a hunter for 24 hours. The server (lobby_chat_post) does the checking: up to 200 characters, one post every 15
 * seconds, no insults, numbers, links or key answers.
 *
 * It sits behind a 💬 icon and opens as a drawer from the left, like the play page's icons (owner, 26 Dec 2026: "should
 * use an icon, and open as a drawer like the icons in the play page… instead of having to scroll down everytime").
 *
 * Kind to the database (owner, 22 Dec 2026: phone polls froze it): the feed is read only while the drawer is open and the
 * tab is showing, every 8 seconds, never two reads at once. With the drawer shut, the icon's count of new messages is one
 * small call (lobby_chat_new_count) when the lobby opens, when you come back to the tab and once a minute.
 */
export const LOBBY_CHAT_MAX = 200;
const WAIT_SECONDS = 15;
const POLL_MS = 8000;
const COUNT_MS = 60_000;
const SEEN_KEY = "loota:lobby-chat-seen";

function readSeen() {
  try {
    return Number(localStorage.getItem(SEEN_KEY)) || 0;
  } catch {
    return 0;
  }
}

/** The 💬 icon (bottom right of the lobby) and its drawer. */
export function LobbyChat() {
  const [supabase] = useState(createClient);
  const [open, setOpen] = useState(false);
  const [unread, setUnread] = useState(0);
  const busy = useRef(false);
  const close = useCallback(() => setOpen(false), []);

  const count = useCallback(async () => {
    if (busy.current) return;
    busy.current = true;
    try {
      const { data, error } = await supabase.rpc("lobby_chat_new_count", { p_after: readSeen() });
      if (!error && typeof data === "number") setUnread(data);
    } finally {
      busy.current = false;
    }
  }, [supabase]);

  useEffect(() => {
    if (open) return;
    void count();
    const t = setInterval(() => {
      if (document.visibilityState === "visible") void count();
    }, COUNT_MS);
    const back = () => {
      if (document.visibilityState === "visible") void count();
    };
    document.addEventListener("visibilitychange", back);
    return () => {
      clearInterval(t);
      document.removeEventListener("visibilitychange", back);
    };
  }, [open, count]);

  const seen = useCallback((id: number) => {
    try {
      if (id > readSeen()) localStorage.setItem(SEEN_KEY, String(id));
    } catch {
      // private mode: the count just starts again next time
    }
    setUnread(0);
  }, []);

  return (
    <>
      <button
        type="button"
        data-lobby-chat-icon=""
        aria-label={`Lobby chat${unread ? `: ${unread > 98 ? "99+" : unread} new` : ""}`}
        title="Lobby chat"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
        className={`fixed bottom-[calc(1rem+env(safe-area-inset-bottom))] right-[calc(0.75rem+env(safe-area-inset-right))] z-40 flex size-12 items-center justify-center rounded-xl text-2xl shadow-[0_6px_20px_rgba(0,0,0,0.45)] ring-1 ring-line ${open ? "bg-gold text-ink" : "bg-ink"}`}
      >
        <span aria-hidden="true">💬</span>
        {unread > 0 && !open && (
          <span className="absolute -right-1.5 -top-1.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-gold px-1 text-[11px] font-extrabold leading-none text-ink ring-2 ring-ink" aria-hidden="true" data-lobby-chat-unread={unread}>
            {unread > 9 ? "9+" : unread}
          </span>
        )}
      </button>
      {open && (
        <SideDrawer id="lobby-chat" label="Lobby chat" onClose={close} bare>
          <ChatPanel onClose={close} onSeen={seen} />
        </SideDrawer>
      )}
    </>
  );
}

type Msg = {
  id: number;
  name: string;
  text: string;
  at: string;
  mine: boolean;
  official: boolean;
  pinned: boolean;
  likes: number;
  liked: boolean;
  replies?: Msg[];
  reply_count?: number;
};
type Feed = { admin: boolean; muted_until: string | null; messages: Msg[]; pinned: Msg | null };

const REFUSED: Record<string, string> = {
  rude: "That has a word we don't allow. Try saying it another way.",
  phone: "No phone numbers in the chat.",
  contact: "No emails or handles in the chat.",
  link: "No links in the chat.",
  spoiler: "That gives away a key's answer. Keep it to yourself!",
  long: `Keep it to ${LOBBY_CHAT_MAX} characters.`,
  empty: "Type something first.",
  no_reply: "That message is gone, so you can't reply to it.",
  muted: "Loota has paused your chat for a while.",
  gone: "That message is gone.",
};

function ago(at: string, now: number) {
  const s = Math.max(0, Math.round((now - Date.parse(at)) / 1000));
  if (s < 60) return "now";
  if (s < 3600) return `${Math.floor(s / 60)}m`;
  if (s < 86400) return `${Math.floor(s / 3600)}h`;
  return `${Math.floor(s / 86400)}d`;
}

/** A round badge with the hunter's first letter, its colour fixed by the name. */
const BADGE = ["#2F6FEB", "#7C3AED", "#DB2777", "#059669", "#D97706", "#0891B2", "#DC2626", "#4F46E5"];
function Badge({ m, small }: { m: Msg; small?: boolean }) {
  const size = small ? "size-7 text-xs" : "size-9 text-sm";
  if (m.official) {
    return (
      <span className={`${size} flex shrink-0 items-center justify-center rounded-full bg-gold font-extrabold text-ink`} aria-hidden="true">
        L
      </span>
    );
  }
  let h = 0;
  for (const c of m.name) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return (
    <span className={`${size} flex shrink-0 items-center justify-center rounded-full font-extrabold uppercase text-white`} style={{ background: BADGE[h % BADGE.length] }} aria-hidden="true">
      {[...m.name][0] ?? "?"}
    </span>
  );
}

function Heart({ on }: { on: boolean }) {
  return (
    <svg width="15" height="15" viewBox="0 0 24 24" aria-hidden="true" fill={on ? "#FF4D6D" : "none"} stroke={on ? "#FF4D6D" : "currentColor"} strokeWidth="2.2" strokeLinejoin="round">
      <path d="M12 20.5s-7.5-4.6-9.2-9.3C1.6 7.8 3.9 4.5 7.3 4.5c2 0 3.6 1.1 4.7 2.7 1.1-1.6 2.7-2.7 4.7-2.7 3.4 0 5.7 3.3 4.5 6.7-1.7 4.7-9.2 9.3-9.2 9.3z" />
    </svg>
  );
}

/** The chat itself, in the drawer: read while it's open. */
function ChatPanel({ onClose, onSeen }: { onClose: () => void; onSeen: (lastId: number) => void }) {
  const [supabase] = useState(createClient);
  const [feed, setFeed] = useState<Feed | null>(null);
  const [failed, setFailed] = useState(false);
  const [text, setText] = useState("");
  const [replyTo, setReplyTo] = useState<{ id: number; name: string } | null>(null);
  const [opened, setOpened] = useState<number[]>([]); // threads showing all their replies
  const [note, setNote] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const [waitUntil, setWaitUntil] = useState(0);
  const [sure, setSure] = useState<number | null>(null); // the message waiting for a second tap to remove it
  const [now, setNow] = useState(() => Date.now());
  const list = useRef<HTMLOListElement>(null);
  const input = useRef<HTMLTextAreaElement>(null);
  const busy = useRef(false);
  const atBottom = useRef(true);

  const pull = useCallback(async () => {
    if (busy.current) return;
    busy.current = true;
    try {
      const { data, error } = await supabase.rpc("lobby_chat_feed");
      const f = data as Feed | null;
      if (error || !f || !Array.isArray(f.messages)) {
        setFailed(true);
        return;
      }
      setFailed(false);
      setFeed(f);
    } finally {
      busy.current = false;
    }
  }, [supabase]);

  // Read while the drawer is open and the tab is showing
  useEffect(() => {
    void pull();
    const t = setInterval(() => {
      if (document.visibilityState === "visible") void pull();
    }, POLL_MS);
    const back = () => {
      if (document.visibilityState === "visible") void pull();
    };
    document.addEventListener("visibilitychange", back);
    return () => {
      clearInterval(t);
      document.removeEventListener("visibilitychange", back);
    };
  }, [pull]);

  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);

  // New messages scroll into view, unless you've scrolled up to read
  const messages = feed?.messages ?? [];
  const lastId = messages.reduce((n, m) => Math.max(n, m.id, ...(m.replies ?? []).map((r) => r.id)), 0);
  useEffect(() => {
    const el = list.current;
    if (el && atBottom.current) el.scrollTop = el.scrollHeight;
    if (lastId > 0) onSeen(lastId);
  }, [lastId, onSeen]);

  const admin = !!feed?.admin;
  const mutedUntil = feed?.muted_until ? Date.parse(feed.muted_until) : 0;
  const muted = !admin && mutedUntil > now;
  const wait = admin ? 0 : Math.max(0, Math.ceil((waitUntil - now) / 1000));

  async function send() {
    const body = text.replace(/\s+/g, " ").trim();
    if (!body || sending || wait > 0 || muted) return;
    setSending(true);
    const { data, error } = await supabase.rpc("lobby_chat_post", { p_body: body, p_reply_to: replyTo?.id ?? null });
    setSending(false);
    const r = data as { ok: boolean; reason?: string; seconds?: number } | null;
    if (error || !r) {
      setNote("Couldn't send that. Check your connection.");
      return;
    }
    if (!r.ok) {
      if (r.reason === "wait") {
        setWaitUntil(Date.now() + (r.seconds ?? WAIT_SECONDS) * 1000);
        setNote(null);
      } else setNote(REFUSED[r.reason ?? ""] ?? "Couldn't send that.");
      if (r.reason === "muted") void pull();
      return;
    }
    setText("");
    setNote(null);
    if (replyTo && !opened.includes(replyTo.id)) setOpened([...opened, replyTo.id]);
    if (!replyTo) atBottom.current = true;
    setReplyTo(null);
    if (!admin) setWaitUntil(Date.now() + WAIT_SECONDS * 1000);
    await pull();
  }

  /** The heart turns at once; the count is put right by the server's answer. */
  async function like(id: number) {
    const flip = (m: Msg): Msg => (m.id === id ? { ...m, liked: !m.liked, likes: m.likes + (m.liked ? -1 : 1) } : m);
    setFeed((f) => (f ? { ...f, messages: f.messages.map((m) => ({ ...flip(m), replies: m.replies?.map(flip) })), pinned: f.pinned ? flip(f.pinned) : null } : f));
    const { data } = await supabase.rpc("lobby_chat_like", { p_id: id });
    const r = data as { ok: boolean; liked?: boolean; likes?: number; reason?: string } | null;
    if (r && !r.ok) setNote(REFUSED[r.reason ?? ""] ?? "Couldn't like that.");
    if (r?.ok) {
      const set = (m: Msg): Msg => (m.id === id ? { ...m, liked: !!r.liked, likes: r.likes ?? m.likes } : m);
      setFeed((f) => (f ? { ...f, messages: f.messages.map((m) => ({ ...set(m), replies: m.replies?.map(set) })), pinned: f.pinned ? set(f.pinned) : null } : f));
    } else await pull();
  }

  async function act(fn: string, args: Record<string, unknown>) {
    const { data, error } = await supabase.rpc(fn, args);
    const r = data as { ok: boolean; reason?: string } | null;
    if (error || (r && !r.ok)) setNote(REFUSED[r?.reason ?? ""] ?? "Couldn't do that.");
    await pull();
  }

  function startReply(thread: number, m: Msg) {
    setReplyTo({ id: thread, name: m.official ? "Loota" : m.mine ? "yourself" : m.name });
    setNote(null);
    input.current?.focus();
  }

  /** One message or reply. `thread` is the message a reply goes under. */
  const row = (m: Msg, thread: number) => {
    const isReply = m.id !== thread;
    return (
      <div className="flex items-start gap-2.5">
        <Badge m={m} small={isReply} />
        <div className="min-w-0 flex-1">
          <p className="flex items-baseline gap-2 text-xs">
            {m.official ? (
              <span className="inline-flex items-center gap-1 font-bold text-gold" data-official="">
                Loota
                <span className="rounded bg-gold px-1 text-[9px] font-extrabold leading-4 text-ink">OFFICIAL</span>
              </span>
            ) : (
              <span className={`truncate font-bold ${m.mine ? "text-gold" : "text-paper"}`}>{m.mine ? "You" : m.name}</span>
            )}
            <span className="shrink-0 text-[11px] text-muted">{ago(m.at, now)}</span>
          </p>
          <p className="mt-0.5 whitespace-pre-wrap break-words text-sm leading-snug text-paper/90">{m.text}</p>
          <div className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted">
            <button
              type="button"
              onClick={() => void like(m.id)}
              aria-pressed={m.liked}
              aria-label={`${m.liked ? "Unlike" : "Like"}${m.likes ? `, ${m.likes} like${m.likes === 1 ? "" : "s"}` : ""}`}
              className={`-my-1 inline-flex min-h-7 items-center gap-1 font-bold tabular-nums active:scale-95 ${m.liked ? "text-[#FF4D6D]" : ""}`}
              data-lobby-like={m.id}
            >
              <Heart on={m.liked} />
              {m.likes > 0 && m.likes}
            </button>
            <button type="button" onClick={() => startReply(thread, m)} className="-my-1 min-h-7 font-bold" data-lobby-reply-to={m.id}>
              Reply
            </button>
            {m.mine && (
              <button
                type="button"
                onClick={() => {
                  if (sure === m.id) {
                    setSure(null);
                    void act("lobby_chat_remove", { p_id: m.id });
                  } else {
                    setSure(m.id);
                    setTimeout(() => setSure((s) => (s === m.id ? null : s)), 4000);
                  }
                }}
                className={`-my-1 min-h-7 ${sure === m.id ? "font-bold text-danger-text" : ""}`}
                data-lobby-remove={m.id}
              >
                {sure === m.id ? "Tap again to delete" : "Delete"}
              </button>
            )}
            {admin && !isReply && m.official && (
              <button type="button" onClick={() => void act("lobby_chat_pin", { p_id: m.id, p_pin: !m.pinned })} className="-my-1 min-h-7 text-gold" data-lobby-pin={m.id}>
                {m.pinned ? "Unpin" : "Pin"}
              </button>
            )}
            {admin && !m.mine && (
              <button type="button" onClick={() => void act("lobby_chat_hide", { p_id: m.id })} className="-my-1 min-h-7 text-danger-text" data-lobby-hide={m.id}>
                Hide
              </button>
            )}
            {admin && !m.official && !m.mine && (
              <button type="button" onClick={() => void act("lobby_chat_mute", { p_id: m.id, p_hours: 24 })} className="-my-1 min-h-7 text-danger-text" data-lobby-mute={m.id}>
                Mute 24h
              </button>
            )}
          </div>
        </div>
      </div>
    );
  };

  const placeholder = muted ? "Your chat is paused for now" : replyTo ? "Write a reply…" : admin ? "Post as Loota…" : "Say something to every hunter…";

  return (
    <section aria-label="Lobby chat" className="flex min-h-0 flex-1 flex-col" data-lobby-chat="">
      <div className="flex shrink-0 items-center justify-between gap-3 px-4 pb-2 pt-4 short:pt-2">
        <div className="min-w-0">
          <h2 className="font-display text-lg font-extrabold leading-tight">💬 Lobby chat</h2>
          <p className="text-[12px] text-muted short:hidden">Every hunter can read it</p>
        </div>
        <button type="button" aria-label="Close" onClick={onClose} className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-ink-2 text-paper">
          ✕
        </button>
      </div>

      {feed?.pinned && (
        <div className="mx-4 mb-2 flex shrink-0 items-start gap-2 rounded-xl bg-ink px-3 py-2 text-sm ring-1 ring-gold/60" data-lobby-pinned={feed.pinned.id}>
          <span aria-hidden="true">📌</span>
          <div className="min-w-0 flex-1">
            <p className="whitespace-pre-wrap break-words leading-snug text-paper">
              <span className="font-bold text-gold">Loota: </span>
              {feed.pinned.text}
            </p>
            <div className="mt-1 flex gap-4 text-xs text-muted">
              <button type="button" onClick={() => void like(feed.pinned!.id)} aria-pressed={feed.pinned.liked} aria-label={feed.pinned.liked ? "Unlike" : "Like"} className={`inline-flex items-center gap-1 font-bold tabular-nums ${feed.pinned.liked ? "text-[#FF4D6D]" : ""}`}>
                <Heart on={feed.pinned.liked} />
                {feed.pinned.likes > 0 && feed.pinned.likes}
              </button>
              {admin && (
                <button type="button" onClick={() => void act("lobby_chat_pin", { p_id: feed.pinned!.id, p_pin: false })} className="text-gold">
                  Unpin
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      <ol
        ref={list}
        onScroll={(e) => {
          const el = e.currentTarget;
          atBottom.current = el.scrollHeight - el.scrollTop - el.clientHeight < 60;
        }}
        className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto overscroll-contain px-4 py-2"
        aria-live="polite"
        data-lobby-list=""
      >
        {!feed && <li className="m-auto text-sm text-muted">{failed ? "The chat didn't load. It will try again." : "Loading the chat…"}</li>}
        {feed && messages.length === 0 && <li className="m-auto max-w-xs text-center text-sm text-muted">No messages yet. Say hello to the other hunters!</li>}
        {messages.map((m) => {
          const replies = m.replies ?? [];
          const all = opened.includes(m.id);
          const shownReplies = all ? replies : replies.slice(-2);
          const more = (m.reply_count ?? replies.length) - shownReplies.length;
          return (
            <li key={m.id} className="flex flex-col gap-2.5" data-lobby-msg={m.id}>
              {row(m, m.id)}
              {(replies.length > 0 || replyTo?.id === m.id) && (
                <div className="ml-[1.1rem] flex flex-col gap-2.5 border-l border-line pl-4" data-lobby-replies={m.id}>
                  {(all ? replies.length > 2 : more > 0) && (
                    <button type="button" onClick={() => setOpened(all ? opened.filter((x) => x !== m.id) : [...opened, m.id])} className="self-start text-[11px] font-bold text-muted underline">
                      {all ? "Show fewer replies" : `View ${more} more repl${more === 1 ? "y" : "ies"}`}
                    </button>
                  )}
                  {all && more > 0 && <span className="text-[11px] text-muted">Only the newest 20 replies show.</span>}
                  {shownReplies.map((r) => (
                    <div key={r.id} data-lobby-reply={r.id}>
                      {row(r, m.id)}
                    </div>
                  ))}
                  {replyTo?.id === m.id && <span className="text-[11px] text-gold">Writing a reply…</span>}
                </div>
              )}
            </li>
          );
        })}
      </ol>

      <div className="flex shrink-0 flex-col gap-2 border-t border-line p-3">
        {note && (
          <p className="text-xs text-danger-text" data-lobby-note="">
            {note}
          </p>
        )}
        {muted && (
          <p className="text-xs text-muted">
            Your chat is paused until {new Date(mutedUntil).toLocaleString(undefined, { weekday: "short", hour: "numeric", minute: "2-digit" })}. You can still read and like.
          </p>
        )}
        {replyTo && (
          <p className="flex items-center gap-2 text-xs text-muted" data-lobby-replying={replyTo.id}>
            <span aria-hidden="true">↩</span>
            <span className="min-w-0 truncate">
              Replying to <span className="font-bold text-paper">{replyTo.name}</span>
            </span>
            <button type="button" onClick={() => setReplyTo(null)} className="ml-auto underline" aria-label="Cancel the reply">
              Cancel
            </button>
          </p>
        )}
        <form
          className="flex items-end gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            void send();
          }}
        >
          <div className="relative min-w-0 flex-1">
            <textarea
              ref={input}
              value={text}
              rows={1}
              onChange={(e) => {
                setText(e.target.value.replace(/\n/g, " ").slice(0, LOBBY_CHAT_MAX));
                if (note) setNote(null);
              }}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  void send();
                }
              }}
              maxLength={LOBBY_CHAT_MAX}
              disabled={!feed || muted}
              placeholder={placeholder}
              aria-label={replyTo ? "Your reply" : "Your message"}
              enterKeyHint="send"
              className="block max-h-28 min-h-11 w-full resize-none rounded-xl border-[1.5px] border-line bg-ink py-2.5 pl-3 pr-11 text-sm text-paper outline-none [field-sizing:content] focus:border-gold disabled:opacity-50"
              data-lobby-input=""
            />
            {text.length > LOBBY_CHAT_MAX - 40 && (
              <span className={`pointer-events-none absolute bottom-3 right-3 text-[11px] tabular-nums ${text.length >= LOBBY_CHAT_MAX ? "text-danger-text" : "text-muted"}`} aria-hidden="true">
                {LOBBY_CHAT_MAX - text.length}
              </span>
            )}
          </div>
          <button type="submit" disabled={!feed || muted || sending || wait > 0 || !text.trim()} className="h-11 min-w-[4.5rem] shrink-0 rounded-xl bg-gold px-4 text-sm font-bold tabular-nums text-ink disabled:opacity-50" data-lobby-send="">
            {wait > 0 ? `${wait}s` : replyTo ? "Reply" : "Send"}
          </button>
        </form>
        <p className="text-[11px] text-muted short:hidden">{admin ? "You post as Loota." : "Keep it friendly: no insults, phone numbers, links or key answers."}</p>
      </div>
    </section>
  );
}
