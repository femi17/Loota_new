"use client";

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import { PUZZLE_NAMES, type PuzzleKind } from "@/game/puzzles/names";
import { PuzzleBoard, preloadWords } from "./puzzles/lazy";
import { GameKeys } from "./puzzles/GameKeys";
import { BigClock } from "./puzzles/RiddleStage";
import { cue } from "@/game/sound";

/**
 * Showdowns (owner, 14 Nov 2026: "if you have a key now… there as to be a relic, that shows people your location. and
 * when they are close to you. It will be like a showdown… the thief challenges you, you have a category… you pick one,
 * then the puzzle is shown, if you get it right you win, if you lose… the thief steals your key"). The Tracker's card,
 * the challenge button near a key holder, and the showdown itself: the target picks the kind of puzzle or runs; both
 * race on the same puzzle; the first right answer wins.
 */

export type ShowdownView = {
  id: number;
  role: "thief" | "target";
  thief: { id: string; name: string };
  target: { id: string; name: string };
  keyN: number;
  /** A duel at a supply drop (owner, 20 Dec 2026): the loser's drop puzzles are wiped and they're thrown 2 km. */
  dropId?: number | null;
  dropWonder?: string | null;
  stake: number;
  status: "challenged" | "running" | "fight" | "stolen" | "defended" | "escaped" | "cancelled";
  offered: string[];
  kind: string | null;
  createdAt: string;
  runUntil: string | null;
  startsAt: string | null;
  endsAt: string | null;
  endedAt: string | null;
  winner: string | null;
  myTries: number;
  theirProgress: number;
  gap: number | null;
  thrown: { lng: number; lat: number } | null;
  now: string;
};
export type TrackedHolder = { id: string; name: string; keys: number; metres: number; bearing: number; band: string; lng: number | null; lat: number | null };
/** `drop`: a rival at the supply drop (`keys` is then how many of its 3 puzzles they've solved). */
export type ShowdownTarget = { id: string; name: string; keys: number; metres: number; blocked: string | null; safeUntil: string | null; drop?: boolean };

export type ShowdownApi = {
  challenge: (id: string) => Promise<string | null>;
  reply: (choice: string) => Promise<void>;
  puzzle: () => Promise<{ kind: string; puzzle: unknown } | null>;
  solve: (answer: unknown) => Promise<{ result?: string; triesLeft?: number; rightOf?: { right: number; of: number } | null; reason?: string } | null>;
  progress: (share: number) => void;
  dismiss: () => void;
  /** The Tracker's Chase: set off towards a key holder (re-routed as they move), or stop. */
  chase: (id: string) => void;
  stopChase: () => void;
};

export const KIND_ICON: Record<string, string> = { flags: "🏳️", brands: "🏷️", grammar: "✍️", algebra: "➗", countries: "🌍", vowels: "🔤", acronyms: "🔠", chain: "🔗", ladder: "🪜", numbermatch: "🔢", teasers: "🧠", anagrams: "🔀", capitals: "🏛️", opposites: "↔️", decode: "🕵️", sequence: "📈", missing: "🔺", clock: "🕰️", memory: "👁️", science: "🔬", rebus: "🧩", riddles: "❓", whoami: "🎭", proverbs: "📜", animals: "🦁", movies: "🎬", emoji: "😀", landmarks: "🗽", nextup: "⏭️", hidden: "🔍", traits: "🐱", sentences: "🧱", crossword: "✏️", logic: "🧮", wordsearch: "🔎", nonogram: "⬛", spotdiff: "👀", scales: "⚖️", floor: "🟫", pairs: "🃏", lanterns: "🏮", slide: "🔲" };
const kindName = (k: string) => PUZZLE_NAMES[k as PuzzleKind]?.name ?? k;
const secs = (ms: number) => Math.max(0, Math.ceil(ms / 1000));

const BLOCKED: Record<string, string> = {
  fresh_key: "just won that key: safe for a few minutes",
  shielded: "shielded after a showdown",
  done: "you've had your showdown with them",
  busy: "busy right now",
  offline: "not playing right now",
  other_key: "holds a different key from the one you need",
};

/** Key holders within 50 m: the challenge. */
export function ChallengeBar({ targets, stake, busy, onChallenge }: { targets: ShowdownTarget[]; stake: number; busy: boolean; onChallenge: (id: string) => void }) {
  if (!targets.length) return null;
  return (
    <div className="pointer-events-none absolute inset-x-0 bottom-[132px] z-20 flex flex-col items-center gap-1.5 px-3" data-challenge-bar>
      {targets.slice(0, 3).map((t) =>
        t.blocked ? (
          <span key={t.id} className="rounded-full bg-ink/90 px-3 py-1 text-xs font-bold text-paper/80 ring-1 ring-line">
            🛡 {t.name} · {BLOCKED[t.blocked] ?? "can't be challenged now"}
          </span>
        ) : (
          <button
            key={t.id}
            type="button"
            disabled={busy}
            onClick={() => onChallenge(t.id)}
            className="pointer-events-auto flex h-11 items-center gap-2 rounded-2xl bg-[#B4232A] px-4 text-sm font-extrabold text-white shadow-xl ring-2 ring-gold active:scale-95 disabled:opacity-50"
            aria-label={t.drop ? `Challenge ${t.name} to a duel at the supply drop` : `Challenge ${t.name} to a showdown for a key`}
            data-challenge={t.id}
          >
            ⚔️ {t.drop ? "Duel" : "Challenge"} {t.name} · {t.drop ? `📦 ${t.keys}/3` : `🗝 ${t.keys}`} <span className="font-bold text-white/80">· {stake} coins at stake</span>
          </button>
        ),
      )}
    </div>
  );
}

/** A compass word for a bearing (0 = north, clockwise). */
const POINTS = ["north", "north-east", "east", "south-east", "south", "south-west", "west", "north-west"];
const compassWord = (deg: number) => POINTS[Math.round((((deg % 360) + 360) % 360) / 45) % 8];

/**
 * The Tracker: which way and how far each key holder is. In the cards on the left, never over the icons on the right
 * (owner, 22 Dec 2026: "it shows a modal on the right screen covering the icons… How do I know which direction?"): a big
 * arrow that turns with the map, and the compass word.
 */
export function TrackerCard({ holders, until, mapBearing, chasing, onChase, onStop }: { holders: TrackedHolder[]; until: number; mapBearing: number; chasing: string | null; onChase: (id: string) => void; onStop: () => void }) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(t);
  }, []);
  const left = secs(until - now);
  return (
    <div className="pointer-events-none w-full max-w-md rounded-2xl bg-ink/92 p-2.5 text-paper shadow-xl ring-2 ring-[#FF4D6D]" role="status" aria-label="Tracker" data-tracker={holders.length}>
      <p className="flex items-center justify-between text-xs font-extrabold uppercase tracking-widest text-[#FF8FA3]">
        <span>🎯 Tracker</span>
        <span className="tabular-nums text-paper/70">
          {Math.floor(left / 60)}:{String(left % 60).padStart(2, "0")}
        </span>
      </p>
      {holders.length === 0 ? (
        <p className="mt-1.5 text-xs text-paper/75">Nobody holds the key you need right now.</p>
      ) : (
        <ul className="mt-1.5 flex flex-col gap-1.5">
          {holders.slice(0, 3).map((h) => (
            <li key={h.id} className="flex items-center gap-2" data-tracked={h.name}>
              <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-[#FF4D6D]/20 ring-1 ring-[#FF4D6D]" aria-hidden="true">
                <svg width="15" height="15" viewBox="0 0 24 24" style={{ transform: `rotate(${h.bearing - mapBearing}deg)` }} data-arrow={h.bearing - mapBearing}>
                  <path d="M12 2 L20 21 L12 16.5 L4 21 Z" fill="#F4B41A" />
                </svg>
              </span>
              <span className="min-w-0 flex-1 text-sm leading-tight">
                <b className="block truncate">
                  {h.name} <span className="text-xs font-bold text-gold">🗝 {h.keys}</span>
                </b>
                <span className="text-xs text-paper/80">
                  {h.metres <= 300 ? `${h.metres} m` : h.band} {compassWord(h.bearing)} of you{chasing === h.id ? ": on your way, re-routed as they move" : ""}
                </span>
              </span>
              {chasing === h.id ? (
                <button type="button" onClick={onStop} className="pointer-events-auto h-9 shrink-0 rounded-xl bg-paper/15 px-3 text-sm font-extrabold text-paper ring-1 ring-paper/40 active:scale-95" aria-label={`Stop chasing ${h.name}`} data-chasing={h.id}>
                  Stop
                </button>
              ) : (
                <button type="button" onClick={() => onChase(h.id)} disabled={h.lng == null} className="pointer-events-auto h-9 shrink-0 rounded-xl bg-[#FF4D6D] px-3 text-sm font-extrabold text-white shadow active:scale-95 disabled:opacity-50" aria-label={`Chase ${h.name}`} data-chase={h.id}>
                  🏃 Chase
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/** The showdown: challenged, running, the race, the end. */
export function ShowdownPanel({ view, skew, api }: { view: ShowdownView; skew: number; api: ShowdownApi }) {
  const [now, setNow] = useState(() => Date.now() + skew);
  useEffect(() => {
    const t = window.setInterval(() => setNow(Date.now() + skew), 200);
    return () => window.clearInterval(t);
  }, [skew]);
  const here = useSyncExternalStore(noChange, () => true, () => false);
  const [busy, setBusy] = useState(false);
  const [board, setBoard] = useState<{ kind: string; puzzle: unknown } | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const loading = useRef(false);
  const me = view.role === "thief" ? view.thief : view.target;
  const them = view.role === "thief" ? view.target : view.thief;
  const starts = view.startsAt ? Date.parse(view.startsAt) : 0;
  const ends = view.endsAt ? Date.parse(view.endsAt) : 0;
  const live = view.status === "fight" && now >= starts;
  const atDrop = !!view.dropId;
  const prize = atDrop ? "the supply drop" : `Key ${view.keyN}`;

  // A word game on offer or picked: its dictionary fetched now, not on the clock
  useEffect(() => {
    if (view.kind === "chain" || view.kind === "ladder" || view.offered?.some((k) => k === "chain" || k === "ladder")) void preloadWords().catch(() => undefined);
  }, [view.kind, view.offered]);

  // The puzzle, once the fight is on
  useEffect(() => {
    if (view.status !== "fight" || board || loading.current) return;
    loading.current = true;
    void api.puzzle().then((p) => {
      loading.current = false;
      if (p) setBoard(p);
    });
  }, [view.status, board, api]);
  const lastBeat = useRef(-1);
  useEffect(() => {
    if (view.status === "fight" && starts && now < starts) {
      const n = secs(starts - now);
      if (n !== lastBeat.current) {
        lastBeat.current = n;
        cue("tap");
      }
    }
  }, [now, starts, view.status]);
  const ended = view.status === "stolen" || view.status === "defended" || view.status === "escaped" || view.status === "cancelled";
  const wasEnded = useRef(ended);
  useEffect(() => {
    if (ended && !wasEnded.current) cue(view.winner === me.id || (view.status === "escaped" && view.role === "target") ? "solved" : "wrong");
    wasEnded.current = ended;
  }, [ended, view.winner, me.id, view.status, view.role]);

  const pick = async (choice: string) => {
    if (busy) return;
    setBusy(true);
    await api.reply(choice);
    setBusy(false);
  };
  const done = useCallback(
    async (answer: unknown) => {
      if (busy) return;
      setBusy(true);
      const r = await api.solve(answer);
      setBusy(false);
      if (r?.result === "wrong")
        setNote(
          r.triesLeft
            ? `Not quite${r.rightOf ? ` (${r.rightOf.right} of ${r.rightOf.of} right)` : ""}: one more try!`
            : "Out of tries: now it's down to them…",
        );
      else if (r?.reason === "tries") setNote("Out of tries: now it's down to them…");
    },
    [api, busy],
  );

  const [myShare, setMyShare] = useState(0);
  const progress = useCallback(
    (share: number) => {
      setMyShare(share);
      api.progress(share);
    },
    [api],
  );

  let body: React.ReactNode = null;
  let fight: React.ReactNode = null;
  if (view.status === "challenged") {
    const left = secs(Date.parse(view.createdAt) + 20_000 - now);
    body =
      view.role === "target" ? (
        <>
          <h2 className="font-display text-2xl font-extrabold">⚔️ {them.name} challenges you!</h2>
          <p className="text-sm text-paper/85">
            {atDrop
              ? "A duel at the supply drop. Pick your battle: you both get the same puzzle, and the first right answer wins. Lose, and your drop puzzles are wiped and you're thrown 2 km away."
              : `They want your Key ${view.keyN}. Pick your battle: you both get the same puzzle, and the first right answer wins. Lose, and they take the key.`}
          </p>
          <div className="grid w-full gap-2 short:grid-cols-2">
            {view.offered.map((k) => (
              <button key={k} type="button" disabled={busy} onClick={() => void pick(k)} className="flex h-12 items-center gap-3 rounded-xl bg-gold px-4 text-left text-base font-extrabold text-ink active:scale-95 disabled:opacity-50" data-showdown-pick={k}>
                <span aria-hidden="true">{KIND_ICON[k] ?? "🧩"}</span> {kindName(k)}
              </button>
            ))}
            <button type="button" disabled={busy} onClick={() => void pick("run")} className="h-12 rounded-xl border-[1.5px] border-paper/40 px-4 text-base font-bold text-paper active:scale-95 disabled:opacity-50 short:col-span-2" data-showdown-run>
              🏃 Run: get 300 m away in 30 s
            </button>
          </div>
          <p className="text-xs font-bold text-gold">{left}s to choose, or one is picked for you</p>
        </>
      ) : (
        <>
          <h2 className="font-display text-2xl font-extrabold">⚔️ You challenged {them.name}</h2>
          <p className="text-sm text-paper/85">
            {`For ${atDrop ? "the supply drop" : `their Key ${view.keyN}`}, with ${view.stake} coins at stake. They're choosing the battle… (or they'll run)`}
          </p>
          <p className="text-xs font-bold text-gold">{left}s</p>
        </>
      );
  } else if (view.status === "running") {
    const left = secs(Date.parse(view.runUntil ?? view.now) - now);
    body =
      view.role === "target" ? (
        <>
          <h2 className="font-display text-2xl font-extrabold">🏃 Run!</h2>
          <p className="text-sm text-paper/85">{`Get 300 m away from ${them.name} before the time's up, or the showdown is on.`}</p>
          <p className="text-3xl font-extrabold tabular-nums text-gold">{view.gap ?? "?"} m · {left}s</p>
        </>
      ) : (
        <>
          <h2 className="font-display text-2xl font-extrabold">🏃 {them.name} is running!</h2>
          <p className="text-sm text-paper/85">Stay within 300 m of them for {left}s and the showdown is on.</p>
          <p className="text-3xl font-extrabold tabular-nums text-gold">{view.gap ?? "?"} m</p>
        </>
      );
  } else if (view.status === "fight") {
    const toGo = secs(starts - now);
    const left = live ? Math.max(0, (ends - now) / 1000) : null;
    const total = Math.max(1, Math.round((ends - starts) / 1000));
    const mine = board ? myShare : 0;
    // Its own page, like every other puzzle (owner, 22 Dec 2026: "I just had a showdown with someone. IT was nice, can you
    // make it a full screen like the others"): the clock big on the right, the race under it, then the board alone
    fight = (
      <div className="flex min-h-full flex-col" data-keys-scope="">
        <div className="sticky top-0 z-10 flex items-center gap-3 bg-ink/95 px-4 pb-2 pt-3 backdrop-blur-sm [--top:0.75rem] short:pb-1 short:[--top:0.375rem]" style={{ paddingTop: "max(var(--top), env(safe-area-inset-top))" }}>
          <div className="min-w-0 flex-1">
            <p className="truncate text-[11px] font-extrabold uppercase tracking-[0.2em] text-[#FF8FA3]">⚔️ {atDrop ? "Duel · Supply drop" : `Showdown · Key ${view.keyN}`}</p>
            <p className="truncate font-display text-xl font-extrabold leading-tight min-[420px]:text-2xl short:text-xl">
              <span aria-hidden="true">{KIND_ICON[view.kind ?? ""] ?? "🧩"}</span> {kindName(view.kind ?? "")}
            </p>
          </div>
          <BigClock left={left} seconds={total} />
        </div>
        <div className="h-2 w-full bg-line short:h-1.5" aria-hidden="true">
          <div
            className={`h-full transition-[width] duration-200 ${left !== null && left <= 10 ? "bg-danger" : "bg-[#FF4D6D]"}`}
            style={{ width: `${left === null ? 100 : Math.max(0, Math.min(1, left / total)) * 100}%` }}
          />
        </div>
        {/* The race: you and them, the same puzzle (sideways, one line) */}
        <div className="loota-keys-hide-tiny grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-3 px-4 pt-3 short:pt-1.5" data-showdown-race="">
          <div className="flex min-w-0 flex-col gap-1">
            <span className="truncate text-sm font-extrabold text-gold short:text-xs">{me.name} (you)</span>
            <div className="h-2 overflow-hidden rounded-full bg-ink-2" aria-label="Your progress">
              <div className="h-full rounded-full bg-gold transition-[width] duration-500" style={{ width: `${Math.round(mine * 100)}%` }} />
            </div>
          </div>
          <span className="font-display text-lg font-extrabold text-paper/50 short:text-sm">vs</span>
          <div className="flex min-w-0 flex-col gap-1 text-right">
            <span className="truncate text-sm font-extrabold text-[#FF8FA3] short:text-xs">{them.name}</span>
            <div className="h-2 overflow-hidden rounded-full bg-ink-2" aria-label={`${them.name}'s progress`}>
              <div className="ml-auto h-full rounded-full bg-[#FF4D6D] transition-[width] duration-500" style={{ width: `${Math.round(view.theirProgress * 100)}%` }} />
            </div>
          </div>
        </div>
        {!live ? (
          <div className="flex flex-1 flex-col items-center justify-center gap-3 px-5 py-8 text-center short:flex-row short:gap-10 short:py-3">
            <div className="flex flex-col items-center gap-2">
              <p className="text-sm font-bold uppercase tracking-widest text-muted">The same puzzle for both</p>
              <p className="max-w-sm text-base font-bold text-paper/85">{PUZZLE_NAMES[view.kind as PuzzleKind]?.rule}</p>
              <p className="text-xs text-paper/60">First right answer wins · 2 tries each</p>
            </div>
            <p className="font-display text-[7rem] font-extrabold leading-none tabular-nums text-gold short:text-8xl" data-showdown-countdown>
              {toGo || "GO!"}
            </p>
          </div>
        ) : (
          <>
            <div className="flex flex-1 flex-col items-center px-4 pb-4 pt-4 short:pb-2 short:pt-2 [@media(max-height:340px)]:py-1" data-showdown-board={view.kind ?? ""}>
              {board ? (
                <PuzzleBoard kind={board.kind} puzzle={board.puzzle} warn={false} disabled={busy || view.myTries >= 2} onDone={(a) => void done(a)} onProgress={progress} />
              ) : (
                <p className="text-sm text-paper/70">…</p>
              )}
            </div>
            {note && (
              <p role="status" className="mx-4 mb-2 rounded-lg bg-danger/20 px-2 py-1.5 text-center text-sm font-bold text-paper">
                {note}
              </p>
            )}
            <p className="loota-keys-hide-short pb-2 text-center text-[11px] text-paper/60">
              {2 - view.myTries} {2 - view.myTries === 1 ? "try" : "tries"} left
            </p>
          </>
        )}
        {/* Loota's own keyboard (touch screens), so the phone's doesn't cover the duel (owner, 22 Dec 2026) */}
        {live && <GameKeys />}
      </div>
    );
  } else {
    const won = view.winner === me.id;
    const text = atDrop
      ? view.status === "escaped"
        ? view.role === "target"
          ? `You got away from ${them.name}!`
          : `${them.name} got away. Your ${view.stake} coins are back.`
        : won
          ? view.role === "thief"
            ? `You won! ${them.name}'s drop puzzles are wiped and they're thrown 2 km away. Your ${view.stake} coins are back: now crack the drop!`
            : `You won! ${them.name}'s ${view.stake} coins are yours, and they're thrown 2 km away with their drop puzzles wiped.`
          : `${them.name} won the duel. Your drop puzzles are wiped and you were thrown 2 km away.`
      : view.status === "escaped"
        ? view.role === "target"
          ? `You got away from ${them.name}! Your key is safe.`
          : `${them.name} got away. Your ${view.stake} coins are back.`
        : view.status === "stolen"
          ? view.role === "thief"
            ? `You won! Key ${view.keyN} is yours: on to your next key.`
            : `${them.name} won and took your Key ${view.keyN}. Go back and win it again: its place is on your map.`
          : view.role === "target"
            ? `You won! Your key stays with you, and ${them.name}'s ${view.stake} coins are yours.`
            : `${them.name} won and kept the key. You lost your ${view.stake} coins and were thrown 2 km away.`;
    body = (
      <>
        <h2 className="font-display text-5xl font-extrabold short:text-4xl">{view.status === "escaped" ? "🏃" : won ? "🏆" : "💀"} {view.status === "escaped" ? "Got away" : won ? "You win!" : "You lose"}</h2>
        <p className="text-base text-paper/90" data-showdown-result={view.status}>
          {text}
        </p>
        <button type="button" onClick={api.dismiss} className="h-12 w-full max-w-xs rounded-xl bg-gold text-base font-extrabold text-ink">
          OK
        </button>
      </>
    );
  }

  if (!here) return null;
  // The whole page, above the map and the 3D world, like a key's puzzle (not the browser's full screen: iPhones can't)
  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Showdown"
      data-showdown={view.status}
      className="pointer-events-auto fixed inset-0 z-[65] overflow-y-auto overscroll-contain bg-ink text-paper"
      style={{ paddingBottom: "env(safe-area-inset-bottom)" }}
    >
      {fight ?? (
        <div className="flex min-h-full flex-col items-center justify-center gap-4 px-5 py-8 text-center short:gap-2.5 short:py-3">
          <p className="text-xs font-extrabold uppercase tracking-[0.25em] text-[#FF8FA3]">⚔️ {atDrop ? "Duel · Supply drop" : `Showdown · Key ${view.keyN}`}</p>
          <div className="flex w-full max-w-md flex-col items-center gap-3 short:max-w-2xl short:gap-2">{body}</div>
        </div>
      )}
    </div>,
    document.body,
  );
}

const noChange = () => () => {};

/** A showdown as the broadcast's viewers see it: who against whom, for which key, both their progress, how it ended. */
export type BroadcastShowdownData = {
  id: number;
  thief: string;
  target: string;
  thiefName: string;
  targetName: string;
  keyN: number;
  dropId?: number | null;
  status: ShowdownView["status"];
  kind: string | null;
  createdAt: string;
  runUntil: string | null;
  startsAt: string | null;
  endsAt: string | null;
  endedAt: string | null;
  winner: string | null;
  thiefProgress: number;
  targetProgress: number;
  thiefTries: number;
  targetTries: number;
};
export function BroadcastShowdown({ sd, skew }: { sd: BroadcastShowdownData; skew: number }) {
  const [now, setNow] = useState(() => Date.now() + skew);
  useEffect(() => {
    const t = window.setInterval(() => setNow(Date.now() + skew), 250);
    return () => window.clearInterval(t);
  }, [skew]);
  const starts = sd.startsAt ? Date.parse(sd.startsAt) : 0;
  const ends = sd.endsAt ? Date.parse(sd.endsAt) : 0;
  const line =
    sd.status === "challenged"
      ? `${sd.targetName} is choosing the battle… or will they run? ${secs(Date.parse(sd.createdAt) + 20_000 - now)}s`
      : sd.status === "running"
        ? `🏃 ${sd.targetName} is running! 300 m away in ${secs(Date.parse(sd.runUntil ?? sd.createdAt) - now)}s, or the showdown is on`
        : sd.status === "fight"
          ? now < starts
            ? `${KIND_ICON[sd.kind ?? ""] ?? "🧩"} ${kindName(sd.kind ?? "")}: starting in ${secs(starts - now)}…`
            : `${KIND_ICON[sd.kind ?? ""] ?? "🧩"} ${kindName(sd.kind ?? "")} · the same puzzle for both · ${secs(ends - now)}s left`
          : sd.status === "stolen"
            ? sd.dropId
              ? `⚔️ ${sd.thiefName} wins the duel! ${sd.targetName} is thrown 2 km from the drop`
              : `🗝️ ${sd.thiefName} wins and steals Key ${sd.keyN} from ${sd.targetName}!`
            : sd.status === "defended"
              ? sd.dropId
                ? `🛡️ ${sd.targetName} wins the duel! ${sd.thiefName} is thrown 2 km from the drop`
                : `🛡️ ${sd.targetName} wins and keeps the key! ${sd.thiefName} is thrown 2 km away`
              : sd.status === "escaped"
                ? `🏃 ${sd.targetName} got away!`
                : "";
  const bar = (name: string, share: number, tries: number, colour: string, won: boolean) => (
    <div className="flex min-w-0 flex-1 flex-col gap-1">
      <p className={`truncate text-base font-extrabold ${won ? "text-gold" : ""}`}>
        {won ? "🏆 " : ""}
        {name}
      </p>
      {sd.status === "fight" || sd.endedAt ? (
        <>
          <div className="h-3 overflow-hidden rounded-full bg-ink-2">
            <div className="h-full rounded-full transition-[width] duration-500" style={{ width: `${Math.round(share * 100)}%`, background: colour }} />
          </div>
          <p className="text-xs text-paper/60">{tries ? `${tries} wrong` : " "}</p>
        </>
      ) : null}
    </div>
  );
  return (
    <div className="pointer-events-none absolute left-1/2 top-16 z-30 w-[min(92vw,40rem)] -translate-x-1/2" role="status" aria-label="Showdown" data-showdown-shown={sd.status}>
      <div className="flex flex-col gap-2 rounded-2xl bg-ink/95 px-5 py-3 text-paper shadow-2xl ring-2 ring-[#FF4D6D]">
        <p className="text-center text-sm font-extrabold uppercase tracking-[0.3em] text-[#FF8FA3]">⚔️ {sd.dropId ? "Duel at the supply drop" : `Showdown · Key ${sd.keyN}`}</p>
        <div className="flex items-center gap-4">
          {bar(`${sd.thiefName} (${sd.dropId ? "challenger" : "thief"})`, sd.status === "stolen" ? 1 : sd.thiefProgress, sd.thiefTries, "#FF4D6D", sd.winner === sd.thief)}
          <span className="text-lg font-extrabold text-paper/50">vs</span>
          {bar(`${sd.targetName} (${sd.dropId ? "challenged" : "key holder"})`, sd.status === "defended" && sd.winner === sd.target && sd.targetProgress > 0 ? 1 : sd.targetProgress, sd.targetTries, "#F4B41A", sd.winner === sd.target)}
        </div>
        <p className="text-center text-sm font-bold text-gold" data-showdown-line>
          {line}
        </p>
      </div>
    </div>
  );
}
