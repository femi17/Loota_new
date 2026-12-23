"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { PUZZLE_NAMES, STEPPED_KINDS, type PuzzleKind } from "@/game/puzzles/names";
import { wonderOf } from "@/game/wonders";
import { PuzzleBoard, preloadWords } from "./puzzles/lazy";
import { cue } from "@/game/sound";
import { SideDrawer } from "./SideDrawer";
import { RiddleStage, type StepVerdict } from "./puzzles/RiddleStage";
import { AnswerMirror } from "./puzzles/mirror";

/**
 * For the broadcast (owner, 23 Dec 2026: "the supply drop challenge is not televised on the broadcast"): the drop's
 * puzzles told to the game as a scene of their own, as a key's place tells its boxes (QuarterScene's tellShow): the
 * puzzle, how far along, the answers as they're put in, how it ended. GameMap saves it (scene_start / scene_update).
 */
const tellShow = (type: string, data?: unknown) => window.dispatchEvent(new CustomEvent("loota:world", { detail: { type, data } }));

/**
 * Supply drops (owner, 20 Dec 2026: "Like we light up a location in the 3d world … we know what is there any they race
 * to get it. Then when they reach, they all have to solve 3 puzzle. first to win it get its"). The card that says
 * where the drop is, what it holds and how long it has, the button to open it at the spot, and its 3 puzzles.
 * The drop itself comes with the Wonder news (wonder_news → drop_view); see supabase/migrations/*_supply_drops.sql.
 */

export type DropNews = {
  id: number;
  wonder: string;
  kinds: string[];
  lng: number;
  lat: number;
  place: string | null;
  announcedAt: string;
  landsAt: string;
  endsAt: string;
  claimedAt: string | null;
  claimedBy: string | null;
  mine: boolean;
  solved: number;
  racers: number;
  staff: boolean;
};
export type DropStep = { ok: boolean; reason?: string; step?: number; kind?: string; puzzle?: unknown; seconds?: number; secondsLeft?: number; misses?: number; by?: string | null };
export type DropAnswer = { ok?: boolean; right?: boolean; reason?: string; solved?: number; won?: boolean; wonder?: string; by?: string | null; late?: boolean; rightOf?: { right: number; of: number } | null };
export type DropApi = {
  pointer: (lng: number, lat: number) => { bearing: number; metres: number } | null;
  puzzle: (id: number) => Promise<DropStep | null>;
  solve: (id: number, answer: unknown) => Promise<DropAnswer | null>;
  goTo: (d: DropNews) => void;
};

/** How near the hunter must stand to open it (the server allows 60 m). */
export const DROP_OPEN_M = 55;
const clock = (ms: number) => {
  const s = Math.max(0, Math.ceil(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
};
const distance = (m: number) => (m < 1000 ? `${Math.round(m)} m` : `${(m / 1000).toFixed(m < 10_000 ? 1 : 0)} km`);
const WHY: Record<string, string> = {
  far: `Get within ${DROP_OPEN_M} m of the drop first.`,
  falling: "It hasn't landed yet.",
  claimed: "Someone got there first.",
  gone: "The drop burned out.",
  staff: "Staff and test accounts can't take a drop.",
  duel: "Finish your duel first.",
  no_drop: "This drop isn't in your hunt.",
  retry: "The lid stuck: close this and open it again.",
};

/**
 * The drop's details, in the left drawer its 📦 icon opens (owner, 21 Dec 2026: "the details, also open as a drawer from
 * the left not permantely on the screen"), and, once opened at the spot, its puzzles.
 */
export function SupplyDrop({
  drop,
  skew,
  api,
  open: drawer,
  onClose,
  playing,
  onPlay,
  onHere,
}: {
  drop: DropNews;
  skew: number;
  api: DropApi;
  open: boolean;
  onClose: () => void;
  /** Its puzzles open (from the drawer, or the map's own Open the drop button). */
  playing: boolean;
  onPlay: (on: boolean) => void;
  /** Whether it can be opened from here (the map shows its own Open the drop button). */
  onHere: (here: boolean) => void;
}) {
  const [now, setNow] = useState(() => Date.now() + skew);
  const [where, setWhere] = useState<{ bearing: number; metres: number } | null>(() => api.pointer(drop.lng, drop.lat));
  const close = useCallback(() => onPlay(false), [onPlay]);
  useEffect(() => {
    const t = window.setInterval(() => {
      setNow(Date.now() + skew);
      setWhere(api.pointer(drop.lng, drop.lat));
    }, 500);
    return () => window.clearInterval(t);
  }, [skew, api, drop.lng, drop.lat]);
  // A word game among its locks: its dictionary fetched now, not on the clock
  useEffect(() => {
    if (drop.kinds.some((k) => k === "chain" || k === "ladder")) void preloadWords().catch(() => undefined);
  }, [drop.kinds]);

  const w = wonderOf(drop.wonder);
  const lands = Date.parse(drop.landsAt);
  const ends = Date.parse(drop.endsAt);
  const falling = now < lands;
  const over = !!drop.claimedBy || now > ends;
  const near = !!where && where.metres <= DROP_OPEN_M;
  const canOpen = !over && !falling && near && !drop.staff;
  useEffect(() => onHere(canOpen), [canOpen, onHere]);
  useEffect(() => () => onHere(false), [onHere]);

  return (
    <>
      {drawer && (
      <SideDrawer id="drop" label="Supply drop" title="📦 Supply drop" onClose={onClose}>
      <div className="flex flex-col gap-1" data-drop={drop.id}>
        <p className="flex items-center justify-between text-xs font-extrabold uppercase tracking-widest text-gold">
          <span>{falling ? "Falling" : over ? "Over" : "Landed: race there!"}</span>
          <span className="tabular-nums text-base text-paper" data-drop-clock>{over ? "" : falling ? `lands ${clock(lands - now)}` : `${clock(ends - now)} left`}</span>
        </p>
        <p className="mt-1 flex items-center gap-2 text-base font-bold">
          <span className="text-3xl" aria-hidden="true">
            {w.icon}
          </span>
          <span className="min-w-0 flex-1 leading-tight">
            {w.name.replace(/^the /, "The ")}
            {drop.place ? <span className="block text-sm font-normal text-paper/70">near {drop.place}</span> : null}
          </span>
        </p>
        {w.effect && (
          <p className="mt-1 rounded-lg bg-ink-2 px-3 py-2 text-sm leading-snug text-paper/90" data-drop-effect>
            <b className="text-gold">What it does:</b> {w.effect}
          </p>
        )}
        {drop.claimedBy ? (
          <p className="mt-2 text-sm font-bold text-gold" data-drop-claimed>
            {drop.mine ? `🏆 It's yours! ${w.name} is in your bag.` : `${drop.claimedBy} cracked it first.`}
          </p>
        ) : over ? (
          <p className="mt-2 text-sm text-paper/75">It burned out: nobody cracked it in time.</p>
        ) : (
          <>
            <p className="mt-2 flex items-center gap-2 text-sm">
              {where && (
                <span className="inline-block text-2xl text-gold" style={{ transform: `rotate(${where.bearing}deg)` }} aria-hidden="true">
                  ↑
                </span>
              )}
              <span className="font-bold tabular-nums">{where ? distance(where.metres) : "…"}</span>
              <span className="text-paper/70">
                · {drop.solved ? `you've solved ${drop.solved} of 3` : "3 puzzles"}
                {drop.racers > 0 ? ` · ${drop.racers} at it` : ""}
              </span>
            </p>
            {drop.staff ? (
              <p className="mt-1 text-xs text-paper/60">Staff and test accounts can&apos;t take a drop.</p>
            ) : canOpen ? (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onPlay(true);
                }}
                className="mt-3 h-12 w-full rounded-xl bg-gold text-base font-extrabold text-ink active:scale-95"
                data-drop-open
              >
                📦 Open the drop
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  api.goTo(drop);
                }}
                className="mt-3 h-11 w-full rounded-xl border-[1.5px] border-gold/60 text-base font-bold text-gold active:scale-95"
                data-drop-go
              >
                {falling ? "Head there: it's landing" : "Go there"}
              </button>
            )}
          </>
        )}
        <p className="mt-3 text-xs leading-snug text-paper/60">First to solve its 3 puzzles at the spot takes it. Run out of time on a puzzle and you&apos;re thrown 2 km away.</p>
      </div>
      </SideDrawer>
      )}
      {playing && <DropPuzzles drop={drop} api={api} onClose={close} />}
    </>
  );
}

/**
 * The 3 puzzles, one after another, each on its own clock, on the 3D world's full page (owner, 21 Dec 2026: "the supply
 * drop, should take the game effect of the 3d world in fullscreen, but without the open of start because not only the
 * user is fighting for this, and not all question should be displayed at the same time"): no start card (the race is
 * on), the clock big on the right, and a puzzle of questions asked one at a time, each checked by the server.
 */
function DropPuzzles({ drop, api, onClose }: { drop: DropNews; api: DropApi; onClose: () => void }) {
  const [step, setStep] = useState<DropStep | null>(null);
  const [until, setUntil] = useState(0);
  const [now, setNow] = useState(() => Date.now());
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const [shake, setShake] = useState(0);
  const [end, setEnd] = useState<{ won: boolean; text: string } | null>(null);
  const loading = useRef(false);
  const closeRef = useRef(onClose);
  useEffect(() => {
    closeRef.current = onClose;
  }, [onClose]);
  const w = wonderOf(drop.wonder);
  // The scene on the broadcast: begun when the puzzles open, ended a few seconds after they close (so the viewers see
  // how it ended); its token, so a late end never closes a newer scene
  const shownN = useRef(0);
  const ended = useRef(false);
  const sceneToken = useRef<string | null>(null);
  const sceneEnd = useRef(0);
  useEffect(() => {
    // Begun once: mounted again at once (React does in development), the same scene goes on, its end called off
    window.clearTimeout(sceneEnd.current);
    if (!sceneToken.current) {
      sceneToken.current = `drop-${drop.id}-${Date.now()}`;
      tellShow("start", { kind: "drop", wonder: drop.wonder, drop: drop.id, token: sceneToken.current });
    }
    return () => {
      const token = sceneToken.current;
      sceneEnd.current = window.setTimeout(() => {
        if (sceneToken.current === token) sceneToken.current = null;
        tellShow("end", { token });
      }, 5000);
    };
  }, [drop.id, drop.wonder]);
  const told = useCallback((result: { right?: boolean; late?: boolean; outcome?: string }) => {
    if (!shownN.current || ended.current) return;
    if (result.right ? result.outcome === "won" : result.late) ended.current = true;
    tellShow("result", { n: shownN.current, ...result });
  }, []);
  // The board's answers as they're put in, at most every 0.6 s (as a key's place's)
  const answers = useRef<{ n: number; a: Record<string, unknown>; sent: string; at: number; timer: number }>({ n: 0, a: {}, sent: "", at: 0, timer: 0 });
  const answerMirror = useMemo(
    () => ({
      record: (key: string, value: unknown) => {
        const a = answers.current;
        a.a = { ...a.a, [key]: value };
        window.clearTimeout(a.timer);
        a.timer = window.setTimeout(() => {
          const now = JSON.stringify(a.a);
          if (now === a.sent) return;
          a.sent = now;
          a.at = Date.now();
          tellShow("answers", { n: a.n, a: a.a });
        }, Math.max(0, 600 - (Date.now() - a.at)));
      },
    }),
    [],
  );
  const lastProgress = useRef(-1);

  const show = useCallback(
    (s: DropStep | null) => {
      if (!s?.ok) {
        told(s?.reason === "claimed" ? { late: true, outcome: "claimed" } : { late: true });
        if (s?.reason === "thrown") {
          closeRef.current(); // (the map has put them where they landed and said so)
          return;
        }
        setEnd({ won: false, text: s?.reason === "claimed" ? `${s.by ?? "Someone"} cracked it first.` : (WHY[s?.reason ?? ""] ?? "The drop won't open just now.") });
        return;
      }
      setNote(null);
      setStep(s);
      setUntil(Date.now() + (s.secondsLeft ?? s.seconds ?? 60) * 1000);
      if (s.step && s.kind && s.puzzle != null && !ended.current) {
        shownN.current = s.step;
        window.clearTimeout(answers.current.timer);
        answers.current = { n: s.step, a: {}, sent: "", at: 0, timer: 0 };
        lastProgress.current = -1;
        tellShow("puzzle", { n: s.step, kind: s.kind, puzzle: s.puzzle, seconds: s.secondsLeft ?? s.seconds ?? 60 });
      }
    },
    [told],
  );
  const next = useCallback(async () => {
    if (loading.current) return;
    loading.current = true;
    const s = await api.puzzle(drop.id);
    loading.current = false;
    show(s);
  }, [api, drop.id, show]);
  // The first puzzle (or the one under way)
  useEffect(() => {
    void next();
  }, [next]);
  useEffect(() => {
    const t = window.setInterval(() => setNow(Date.now()), 250);
    return () => window.clearInterval(t);
  }, []);
  // Out of time: ask again, and the server throws them (a new puzzle waits when they come back)
  useEffect(() => {
    if (!step || end || !until) return;
    const t = window.setTimeout(() => void next(), Math.max(0, until + 3500 - Date.now()));
    return () => window.clearTimeout(t);
  }, [step, end, until, next]);

  /** One question of a puzzle of questions, checked by the server (grammar's hearts counted there). */
  const checkOne = useCallback(
    async (index: number, answer: unknown): Promise<StepVerdict> => {
      const res = await fetch("/api/drop/check", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ drop: drop.id, index, answer }) }).catch(() => null);
      const r = (res?.ok ? await res.json().catch(() => null) : null) as { ok?: boolean; right?: boolean; reason?: string; out?: boolean } | null;
      if (r?.ok) {
        if (!r.right && r.out) {
          // The last heart gone: a moment to see it break, then the round is lost as at nought (the server throws them)
          told({ late: true });
          window.setTimeout(() => void next(), 1600);
          return "out";
        }
        if (!r.right) told({ right: false });
        return r.right ? "right" : "wrong";
      }
      if (r?.reason === "late") {
        told({ late: true });
        void next();
        return "stop";
      }
      if (r?.reason === "claimed" || r?.reason === "gone") {
        told({ late: true, outcome: "claimed" });
        setEnd({ won: false, text: r.reason === "claimed" ? "So close! Someone cracked it first." : WHY.gone });
        return "stop";
      }
      return "wrong";
    },
    [drop.id, next, told],
  );

  const done = useCallback(
    async (answer: unknown) => {
      if (busy || !step) return;
      setBusy(true);
      const r = await api.solve(drop.id, answer);
      setBusy(false);
      if (!r) return setNote("Couldn't reach the drop. Try again.");
      if (r.late) {
        told({ late: true });
        return closeRef.current();
      }
      if (r.right === false) {
        told({ right: false });
        cue("wrong");
        setShake((k) => k + 1);
        return setNote(`Not quite${r.rightOf ? ` (${r.rightOf.right} of ${r.rightOf.of} right)` : ""}: keep going!`);
      }
      if (r.won) {
        told({ right: true, outcome: "won" });
        cue("solved");
        return setEnd({ won: true, text: `${w.name.replace(/^the /, "The ")} is yours! ${w.effect} It's in your bag until the hunt ends: use it well.` });
      }
      if (r.ok === false) {
        told({ late: true, outcome: r.reason === "claimed" ? "claimed" : undefined });
        cue("wrong");
        return setEnd({ won: false, text: r.reason === "claimed" ? `So close! ${r.by ?? "Someone"} cracked it first.` : (WHY[r.reason ?? ""] ?? "The drop closed.") });
      }
      told({ right: true, outcome: "next" });
      cue("solved");
      setStep(null);
      void next();
    },
    [api, busy, drop.id, next, step, w.name, w.effect, told],
  );

  const n = step?.step ?? Math.min(3, drop.solved + 1);
  const kind = step?.kind ?? drop.kinds[n - 1] ?? "grammar";
  const stepped = STEPPED_KINDS.includes(kind as PuzzleKind);
  const left = step && !end ? Math.max(0, (until - now) / 1000) : null;
  return (
    <RiddleStage
      label={`📦 Supply drop · Puzzle ${n} of 3`}
      kind={kind}
      level={2}
      seconds={step?.seconds ?? 60}
      phase="play"
      left={left}
      onStart={() => {}}
      onLater={end ? undefined : onClose}
      note={note}
      banner={
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs" data-drop-panel>
          <span className="flex items-center gap-1.5" aria-label={`Puzzle ${n} of 3`}>
            {[1, 2, 3].map((i) => (
              <span key={i} className={`h-2 w-7 rounded-full ${i < n ? "bg-gold" : i === n ? "bg-gold/60" : "bg-ink-2 ring-1 ring-line"}`} />
            ))}
          </span>
          <span className="font-bold text-paper/90">
            {w.icon} {w.name.replace(/^the /, "The ")}: first to solve all 3 takes it
          </span>
        </div>
      }
      footer={
        <p className="text-center text-[11px] text-muted">
          {stepped ? "Answer each one to get the next. " : `${PUZZLE_NAMES[kind as PuzzleKind]?.rule ?? ""} `}
          Out of time: thrown 2 km away.{busy ? " · checking…" : ""}
        </p>
      }
    >
      {end ? (
        <div className="flex w-full max-w-md flex-col items-center gap-4 py-6 text-center">
          <h2 className="font-display text-4xl font-extrabold">{end.won ? "🏆 You cracked it!" : "📦 Too late"}</h2>
          <p className="text-base text-paper/90" data-drop-result={end.won ? "won" : "lost"}>
            {end.text}
          </p>
          <button type="button" onClick={onClose} className="h-12 w-full rounded-xl bg-gold text-base font-extrabold text-ink">
            OK
          </button>
        </div>
      ) : step?.kind && step.puzzle != null ? (
        <div
          key={`${drop.id}-${n}-${step.secondsLeft ?? ""}-${JSON.stringify(step.puzzle).length}`}
          className={`relative w-full ${stepped ? "flex flex-1 justify-center" : "max-w-[min(100%,30rem,62dvh)] short:max-w-4xl"} ${shake ? (shake % 2 ? "loota-shake" : "loota-shake-again") : ""}`}
          data-drop-board={step.kind}
        >
          <AnswerMirror.Provider value={answerMirror}>
            <PuzzleBoard
              kind={step.kind}
              puzzle={step.puzzle}
              warn={false}
              disabled={busy}
              onDone={(a) => void done(a)}
              check={stepped ? checkOne : undefined}
              misses={step.misses ?? 0}
              onProgress={(p) => {
                if (Math.abs(p - lastProgress.current) < 0.05 && p < 1) return;
                lastProgress.current = p;
                tellShow("progress", Math.round(p * 100) / 100);
              }}
            />
          </AnswerMirror.Provider>
        </div>
      ) : (
        <p className="py-10 text-sm text-paper/70">Prising it open…</p>
      )}
    </RiddleStage>
  );
}
