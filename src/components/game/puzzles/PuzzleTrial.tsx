"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { RealtimeChannel } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/client";
import type { AnswerResult, PuzzleTrialView } from "@/game/hunt";
import { PUZZLE_NAMES, STEPPED_KINDS, isTypedKind, puzzleLives, type PuzzleKind } from "@/game/puzzles/names";
import { SentriesBoard } from "./SentriesBoard";
import { RouteBoard } from "./RouteBoard";
import { AdireBoard } from "./AdireBoard";
import { TornMapBoard } from "./TornMapBoard";
import { SudokuPlay } from "./SudokuPlay";
import { ThreadsPlay } from "./ThreadsPlay";
import { PlotsPlay } from "./PlotsPlay";
import { PatchworkPlay } from "./PatchworkPlay";
import { VowelsPlay } from "./VowelsPlay";
import { AcronymsPlay, AlgebraPlay, ChoicePlay, NamePlay, CountriesPlay } from "./QuickPlay";
import { ChainPlay, LadderPlay } from "./WordPlay";
import { NumberMatchPlay } from "./NumberMatchPlay";
import { FloorPlay, LanternsPlay, NonogramPlay, PairsPlay, ScalesPlay, SlidePlay, SpotDiffPlay, WordSearchPlay } from "./BoardPlay";
import type { FloorPuzzle, LanternsPuzzle, NonogramPuzzle, PairsPuzzle, ScalesPuzzle, SlidePuzzle, SpotDiffPuzzle, WordSearchPuzzle } from "@/game/puzzles/boards";
import type { NumberMatchPuzzle } from "@/game/puzzles/numbermatch";
import { checkTornMap, type TornMapPuzzle } from "@/game/puzzles/tornmap";
import { cue } from "@/game/sound";
import { useAnswer } from "./mirror";
import { RiddleStage, StepPlay, type StepVerdict } from "./RiddleStage";

type SentriesP = { n: number; regions: number[] };
type RouteP = { n: number; numbers: Record<number, number>; walls: [number, number][] };
type AdireP = { n: number; given: Record<number, 0 | 1>; signs: { cell: number; dir: "r" | "d"; same: boolean }[] };

/**
 * A Key Trial puzzle (owner, 24 Oct 2026: "a task, like solve a puzzle"). The puzzle comes from the game's server when
 * this opens (its clock starts then); the board checks itself the moment it's complete (the server judges). Early keys
 * warn when a rule is broken; later keys don't, and a wrong answer costs one of two lives. The clock or the lives
 * running out throws the hunter 2 km away.
 */
export function PuzzleTrial({
  huntId,
  trial,
  rival,
  keeper = "The Keeper",
  onResult,
}: {
  huntId: string;
  trial: PuzzleTrialView;
  rival: string | null;
  world?: boolean;
  keeper?: string;
  /** The server's verdict: the key, finished, or failed (a wrong answer with lives left is handled here). */
  onResult: (r: AnswerResult | null) => void;
}) {
  const [view, setView] = useState<PuzzleTrialView>(trial);
  const [left, setLeft] = useState<number | null>(trial.secondsLeft);
  const [sending, setSending] = useState(false);
  const [shake, setShake] = useState(0);
  const [note, setNote] = useState<string | null>(null);
  // PUSH TO START (owner, 21 Dec 2026): the puzzle, and its clock, only once they push; a reload of one under way goes
  // straight back into it
  const [started, setStarted] = useState(trial.puzzle != null || trial.secondsLeft !== null);
  const [solved, setSolved] = useState(false); // right: a moment to see the finished board before the result

  // The race (owner, 24 Oct 2026: "live race at the chest"): hunters in this key's trial see each other's progress.
  const [supabase] = useState(() => createClient());
  const sendRef = useRef<(p: number, force?: boolean) => void>(() => {});
  const me = useRef<{ id: string; name: string } | null>(null);
  const channel = useRef<RealtimeChannel | null>(null);
  const mine = useRef(0);
  const lastSent = useRef(0);
  const [racers, setRacers] = useState<Record<string, { name: string; p: number; at: number }>>({});
  useEffect(() => {
    let gone = false;
    const ch = supabase.channel(`trial:${huntId}:${view.key}`, { config: { private: true, broadcast: { self: false } } });
    ch.on("broadcast", { event: "progress" }, ({ payload }) => {
      const { id, name, p } = payload as { id: string; name: string; p: number };
      setRacers((r) => ({ ...r, [id]: { name, p, at: Date.now() } }));
    }).subscribe();
    channel.current = ch;
    void supabase.auth.getUser().then(async ({ data }) => {
      if (!data.user || gone) return;
      const { data: pr } = await supabase.from("profiles").select("username").eq("id", data.user.id).single();
      me.current = { id: data.user.id, name: (pr?.username as string | undefined) ?? "A hunter" };
    });
    // Now and then, the latest (a hunter who just arrived sees where everyone is).
    const beat = window.setInterval(() => send(mine.current, true), 2000);
    function send(p: number, force = false) {
      if (!me.current || !channel.current) return;
      const now = Date.now();
      if (!force && now - lastSent.current < 500 && p < 1) return;
      lastSent.current = now;
      void channel.current.send({ type: "broadcast", event: "progress", payload: { id: me.current.id, name: me.current.name, p } });
    }
    sendRef.current = send;
    return () => {
      gone = true;
      window.clearInterval(beat);
      void supabase.removeChannel(ch);
    };
  }, [supabase, huntId, view.key]);
  /** The board's progress (0–1): kept, and sent to the others. */
  const [myShare, setMyShare] = useState(0);
  const share = useCallback((p: number) => {
    mine.current = p;
    setMyShare(p);
    sendRef.current(p);
  }, []);
  const done = useRef(false);
  const resultRef = useRef(onResult);
  useEffect(() => {
    resultRef.current = onResult;
  });

  // The puzzle (and the clock) from the game's server.
  useEffect(() => {
    if (view.puzzle || !started) return;
    let gone = false;
    void fetch("/api/trial/puzzle", { method: "POST" })
      .then((r) => (r.ok ? (r.json() as Promise<PuzzleTrialView>) : null))
      .then((v) => {
        if (gone) return;
        if (!v?.puzzle) {
          resultRef.current(null);
          return;
        }
        setView(v);
        setLeft(v.secondsLeft);
      });
    return () => {
      gone = true;
    };
  }, [view.puzzle, started]);

  /** One question of a puzzle of questions, checked by the server: out of time, the trial ends (send(null)). */
  const checkOne = useCallback(
    async (index: number, answer: unknown): Promise<StepVerdict> => {
      const res = await fetch("/api/trial/check", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ attempt: view.attempt, index, answer }) }).catch(() => null);
      const r = (res?.ok ? await res.json() : null) as { ok?: boolean; right?: boolean; reason?: string; out?: boolean; result?: AnswerResult } | null;
      if (r?.ok && r.out) {
        // Grammar's last heart gone (owner, 21 Dec 2026): the trial is lost, as at nought (the server has ended it)
        done.current = true;
        const failed = r.result ?? null;
        window.setTimeout(() => resultRef.current(failed), 1600);
        return "out";
      }
      if (r?.ok) return r.right ? "right" : "wrong";
      if (r?.reason === "late" || r?.reason === "no_trial") {
        void sendRef2.current(null);
        return "stop";
      }
      return "wrong";
    },
    [view.attempt],
  );

  const sendRef2 = useRef<(a: unknown) => Promise<void>>(async () => {});
  useEffect(() => {
    sendRef2.current = send;
  });
  async function send(answer: unknown) {
    if (done.current || sending) return;
    setSending(true);
    setNote(null); // the last try's word goes as this one is checked
    const res = await fetch("/api/trial/solve", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ attempt: view.attempt, answer }),
    }).catch(() => null);
    const r = (res?.ok ? await res.json() : null) as AnswerResult | null;
    setSending(false);
    if (r?.ok && r.result === "wrong") {
      setShake((s) => s + 1);
      // No life lost: they look again while the clock runs (owner, 21 Dec 2026)
      const some = r.rightOf && r.rightOf.right > 0 ? ` ${r.rightOf.right} of ${r.rightOf.of} are right.` : "";
      setNote(`Not right!${some} Look again: the clock is running.`);
      cue("wrong");
      return;
    }
    done.current = true;
    if (r?.ok && (r.result === "key" || r.result === "finished" || r.result === "relay")) {
      sendRef.current(1, true);
      setSolved(true);
      cue("solved");
      window.setTimeout(() => resultRef.current(r), 1300);
      return;
    }
    resultRef.current(r);
  }

  // The clock: at nought, the trial is lost (the server agrees: it keeps the same clock).
  const deadline = useRef<number | null>(null);
  const lastTick = useRef(0);
  useEffect(() => {
    if (view.secondsLeft === null) return;
    deadline.current = performance.now() + view.secondsLeft * 1000;
    const timer = window.setInterval(() => {
      const s = Math.max(0, ((deadline.current ?? 0) - performance.now()) / 1000);
      setLeft(s);
      setRacers((r) => {
        const fresh = Object.entries(r).filter(([, v]) => Date.now() - v.at < 15000);
        return fresh.length === Object.keys(r).length ? r : Object.fromEntries(fresh);
      });
      // The last fifteen seconds tick.
      const whole = Math.ceil(s);
      if (whole > 0 && whole <= 15 && whole !== lastTick.current && !done.current) {
        lastTick.current = whole;
        cue("tick");
      }
      if (s <= 0 && !done.current) void send(null);
    }, 200);
    return () => window.clearInterval(timer);
    // send is stable enough here: it reads the latest state through refs and setters
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [view.secondsLeft]);

  const warn = view.level <= 1;
  const stepped = STEPPED_KINDS.includes(view.puzzleKind as PuzzleKind);

  const banner = (
    <>
      {rival && (
        <p className="loota-wonder-banner rounded-lg bg-danger/20 px-2 py-1 text-center text-xs font-extrabold text-paper ring-1 ring-danger" aria-label="Showdown">
          ⚔️ Showdown! {rival} is in this trial too: finish first for +50
        </p>
      )}
      {started && Object.keys(racers).length > 0 && (
        <div className="mt-2 flex flex-col gap-1 rounded-xl bg-danger/10 p-2 ring-1 ring-danger/40" aria-label="The race">
          {[["me", { name: "You", p: myShare }] as const, ...Object.entries(racers)]
            .sort((a, b) => b[1].p - a[1].p)
            .map(([id, r]) => (
              <div key={id} className="flex items-center gap-2 text-xs">
                <span className={`w-24 truncate font-bold ${id === "me" ? "text-gold" : "text-[#FF8A8A]"}`}>{id === "me" ? "🔑 You" : `⚔️ ${r.name}`}</span>
                <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-line">
                  <div className={`h-full rounded-full transition-[width] duration-300 ${id === "me" ? "bg-gold" : "bg-danger"}`} style={{ width: `${Math.round(r.p * 100)}%` }} />
                </div>
                <span className="w-11 text-right font-bold">{r.p >= 1 ? "Done!" : `${Math.round(r.p * 100)}%`}</span>
              </div>
            ))}
        </div>
      )}
    </>
  );

  // Its own page (owner, 21 Dec 2026): the start card, then the puzzle alone with the clock big on the right
  return (
    <RiddleStage
      label={`Key Trial · Key ${view.key}`}
      kind={view.puzzleKind}
      level={view.level}
      seconds={view.seconds}
      phase={started && view.puzzle ? "play" : "start"}
      starting={started && !view.puzzle}
      left={left}
      onStart={() => setStarted(true)}
      banner={banner}
      note={note}
      footer={
        <p className="text-center text-[11px] text-muted">
          {keeper}: {stepped ? "answer each one to get the next." : PUZZLE_NAMES[view.puzzleKind]?.rule}
          {sending ? " · checking…" : ""}
        </p>
      }
    >
      <div
        key={JSON.stringify(view.puzzle)}
        className={`relative w-full ${stepped ? "flex flex-1 justify-center" : "max-w-[min(100%,30rem,62dvh)] short:max-w-4xl"} ${shake ? (shake % 2 ? "loota-shake" : "loota-shake-again") : ""}`}
      >
        {solved && (
          <div className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center rounded-xl ring-4 ring-gold" aria-live="polite">
            <span className="loota-wonder-banner rounded-2xl bg-ink px-5 py-2 font-display text-3xl font-extrabold text-gold shadow-lg ring-2 ring-gold">Solved!</span>
          </div>
        )}
        {view.puzzle != null && (
          <PuzzleBoard
            kind={view.puzzleKind}
            puzzle={view.puzzle}
            warn={warn}
            disabled={sending || solved || left === 0}
            onDone={send}
            onProgress={share}
            check={stepped ? checkOne : undefined}
            misses={puzzleLives(view.puzzleKind, view.puzzle) ? Math.max(0, puzzleLives(view.puzzleKind, view.puzzle) - view.lives) : 0}
          />
        )}
      </div>
    </RiddleStage>
  );
}

type PlayProps = { disabled: boolean; onDone: (a: unknown) => void; onProgress: (share: number) => void };

/**
 * A puzzle's board, of any kind (the Key Trial's, and a room's in the hunt city: owner, 3 Nov 2026): played to the
 * end, it hands over the answer (onDone); onProgress says how far along it is. `warn`: point out a mistake as it's made.
 */
export function PuzzleBoard({
  kind,
  puzzle,
  warn = true,
  disabled,
  onDone,
  onProgress = () => {},
  check,
  stepped = false,
  misses,
}: { kind: string; puzzle: unknown; warn?: boolean } & Omit<PlayProps, "onProgress"> & {
  /** Hearts already lost (grammar), as the server counts them. */
  misses?: number;
  onProgress?: PlayProps["onProgress"];
  /** A puzzle of questions asked one at a time, each checked by the game's server (owner, 21 Dec 2026). */
  check?: (index: number, answer: unknown) => Promise<StepVerdict>;
  /** One at a time, watched (the broadcast). */
  stepped?: boolean;
}) {
  if ((check || stepped || kind === "teasers" || isTypedKind(kind)) && STEPPED_KINDS.includes(kind as PuzzleKind)) return <StepPlay kind={kind} puzzle={puzzle} disabled={disabled} check={check} onDone={onDone} onProgress={onProgress} misses={misses} />;
  // (a Brain Teaser is only ever asked one at a time: it has no all-at-once page)
  if (kind === "sentries") return <SentriesPlay p={puzzle as SentriesP} warn={warn} disabled={disabled} onDone={onDone} onProgress={onProgress} />;
  if (kind === "route") return <RoutePlay p={puzzle as RouteP} disabled={disabled} onDone={onDone} onProgress={onProgress} />;
  if (kind === "tornmap") return <TornMapPlay p={puzzle as TornMapPuzzle} disabled={disabled} onDone={onDone} onProgress={onProgress} />;
  if (kind === "sudoku") return <SudokuPlay p={puzzle as { given: number[] }} disabled={disabled} onDone={onDone} onProgress={onProgress} />;
  if (kind === "threads") return <ThreadsPlay p={puzzle as { n: number; ends: [number, number][] }} disabled={disabled} onDone={onDone} onProgress={onProgress} />;
  if (kind === "plots") return <PlotsPlay p={puzzle as { n: number; clues: Record<number, number> }} disabled={disabled} onDone={onDone} onProgress={onProgress} />;
  if (kind === "patchwork") return <PatchworkPlay p={puzzle as { n: number; target: number[]; pieces: [number, number][][] }} disabled={disabled} onDone={onDone} onProgress={onProgress} />;
  // Flags and logos are typed (owner, 21 Dec 2026); one dealt before then still has its four to tap
  if ((kind === "flags" || kind === "brands") && !(puzzle as { items?: { options?: string[] }[] }).items?.some((it) => it.options?.length))
    return <NamePlay kind={kind} items={(puzzle as { items: { image: string; hint?: string }[] }).items} disabled={disabled} onDone={onDone} onProgress={onProgress} />;
  if (kind === "grammar" || kind === "flags" || kind === "brands") return <ChoicePlay items={(puzzle as { items: { sentence?: string; image?: string; clue?: string; options: string[]; struck?: number[] }[] }).items} disabled={disabled} onDone={onDone} onProgress={onProgress} />;
  if (kind === "algebra") return <AlgebraPlay items={(puzzle as { items: { equation: string }[] }).items} disabled={disabled} onDone={onDone} onProgress={onProgress} />;
  if (kind === "chain") return <ChainPlay p={puzzle as { start: string; count: number }} disabled={disabled} onDone={onDone} onProgress={onProgress} />;
  if (kind === "ladder") return <LadderPlay p={puzzle as { start: string; count: number }} disabled={disabled} onDone={onDone} onProgress={onProgress} />;
  if (kind === "countries") return <CountriesPlay p={puzzle as { letter: string; count: number; end?: boolean }} disabled={disabled} onDone={onDone} onProgress={onProgress} />;
  if (kind === "acronyms") return <AcronymsPlay items={(puzzle as { items: { acronym: string; hint?: string }[] }).items} disabled={disabled} onDone={onDone} onProgress={onProgress} />;
  if (kind === "numbermatch") return <NumberMatchPlay p={puzzle as NumberMatchPuzzle} disabled={disabled} onDone={onDone} onProgress={onProgress} />;
  if (kind === "wordsearch") return <WordSearchPlay p={puzzle as WordSearchPuzzle} disabled={disabled} onDone={onDone} onProgress={onProgress} />;
  if (kind === "nonogram") return <NonogramPlay p={puzzle as NonogramPuzzle} disabled={disabled} onDone={onDone} onProgress={onProgress} />;
  if (kind === "spotdiff") return <SpotDiffPlay p={puzzle as SpotDiffPuzzle} disabled={disabled} onDone={onDone} onProgress={onProgress} />;
  if (kind === "scales") return <ScalesPlay p={puzzle as ScalesPuzzle} disabled={disabled} onDone={onDone} onProgress={onProgress} />;
  if (kind === "floor") return <FloorPlay p={puzzle as FloorPuzzle} disabled={disabled} onDone={onDone} onProgress={onProgress} />;
  if (kind === "pairs") return <PairsPlay p={puzzle as PairsPuzzle} disabled={disabled} onDone={onDone} onProgress={onProgress} />;
  if (kind === "lanterns") return <LanternsPlay p={puzzle as LanternsPuzzle} disabled={disabled} onDone={onDone} onProgress={onProgress} />;
  if (kind === "slide") return <SlidePlay p={puzzle as SlidePuzzle} disabled={disabled} onDone={onDone} onProgress={onProgress} />;
  if (kind === "vowels") return <VowelsPlay p={puzzle as { theme: string; words: { shown: string; clue: string; letters: number }[] }} disabled={disabled} onDone={onDone} onProgress={onProgress} />;
  return <AdirePlay p={puzzle as AdireP} warn={warn} disabled={disabled} onDone={onDone} onProgress={onProgress} />;
}

/** Sentries: tap to mark; complete (a sentry in every row) sends it. */

function SentriesPlay({ p, warn, disabled, onDone, onProgress }: PlayProps & { p: SentriesP; warn: boolean }) {
  const [marks, setMarks] = useAnswer<number[]>("marks", () => new Array(p.n * p.n).fill(0));
  const placed = marks.flatMap((m, i) => (m === 2 ? [[Math.floor(i / p.n), i % p.n]] : []));
  useEffect(() => onProgress(Math.min(1, placed.length / p.n)), [placed.length, p.n, onProgress]);
  const complete = placed.length === p.n;
  const sentFor = useRef("");
  useEffect(() => {
    const key = JSON.stringify(placed);
    if (complete && sentFor.current !== key) {
      sentFor.current = key;
      onDone(placed);
    }
  });
  return (
    <div className="flex flex-col gap-2 short:w-full short:flex-row short:items-start short:gap-3">
      <SentriesBoard n={p.n} regions={p.regions} marks={marks} warn={warn} disabled={disabled} onTap={(i) => setMarks((m) => m.map((v, k) => (k === i ? (v + 1) % 3 : v)))} />
      <div className="flex items-center justify-between text-xs text-muted short:flex-1 short:flex-col short:items-start short:gap-3 short:pt-2 short:text-sm">
        <span>
          {placed.length} of {p.n} sentries posted
        </span>
        <button type="button" disabled={disabled} onClick={() => setMarks(new Array(p.n * p.n).fill(0))} className="font-bold text-gold disabled:opacity-40">
          Clear
        </button>
      </div>
    </div>
  );
}

/** Route: draw it; complete (every square, ending on the last number) sends it. */
function RoutePlay({ p, disabled, onDone, onProgress }: PlayProps & { p: RouteP }) {
  const [path, setPath] = useAnswer<number[]>("path", []);
  useEffect(() => onProgress(path.length / (p.n * p.n)), [path.length, p.n, onProgress]);
  const last = useMemo(() => Math.max(...Object.values(p.numbers)), [p.numbers]);
  const complete = path.length === p.n * p.n && p.numbers[path[path.length - 1]] === last;
  const sentFor = useRef("");
  useEffect(() => {
    const key = path.join(",");
    if (complete && sentFor.current !== key) {
      sentFor.current = key;
      onDone(path);
    }
  });
  return (
    <div className="flex flex-col gap-2 short:w-full short:flex-row short:items-start short:gap-3">
      <RouteBoard n={p.n} numbers={p.numbers} walls={p.walls ?? []} path={path} disabled={disabled} onPath={setPath} />
      <div className="flex items-center justify-between text-xs text-muted short:flex-1 short:flex-col short:items-start short:gap-3 short:pt-2 short:text-sm">
        <span>
          {path.length} of {p.n * p.n} squares
        </span>
        <span className="flex gap-3">
          <button type="button" disabled={disabled || path.length === 0} onClick={() => setPath((x) => x.slice(0, -1))} className="font-bold text-gold disabled:opacity-40">
            Undo
          </button>
          <button type="button" disabled={disabled || path.length === 0} onClick={() => setPath([])} className="font-bold text-gold disabled:opacity-40">
            Clear
          </button>
        </span>
      </div>
    </div>
  );
}

/** Torn Map: tap two squares to swap their pieces (tap a chosen one again to turn it, when pieces turn); whole sends it. */
function TornMapPlay({ p, disabled, onDone, onProgress }: PlayProps & { p: TornMapPuzzle }) {
  const [placed, setPlaced] = useAnswer<[number, number][]>("placed", () => p.start.map(([piece, q]) => [piece, q]));
  const [selected, setSelected] = useState<number | null>(null);
  const whole = useMemo(() => checkTornMap(p, placed), [p, placed]);
  const right = placed.filter(([piece, q], i) => piece === i && q % 4 === 0).length;
  useEffect(() => onProgress(whole ? 1 : right / (p.n * p.n)), [whole, right, p.n, onProgress]);
  const sentFor = useRef("");
  useEffect(() => {
    const key = JSON.stringify(placed);
    if (whole && sentFor.current !== key) {
      sentFor.current = key;
      onDone(placed);
    }
  });
  const tap = (square: number) => {
    if (selected === null) setSelected(square);
    else if (selected === square) {
      if (p.rotate) setPlaced((x) => x.map((pq, i) => (i === square ? [pq[0], (pq[1] + 1) % 4] : pq)));
      else setSelected(null);
    } else {
      setPlaced((x) => x.map((pq, i) => (i === square ? x[selected] : i === selected ? x[square] : pq)));
      setSelected(null);
    }
  };
  return (
    <div className="flex flex-col gap-2 short:w-full short:flex-row short:items-start short:gap-3">
      <TornMapBoard drawing={p} n={p.n} placed={placed} selected={whole ? null : selected} disabled={disabled} whole={whole} onTap={tap} />
      <div className="flex items-center justify-between text-xs text-muted short:flex-1 short:flex-col short:items-start short:gap-3 short:pt-2 short:text-sm">
        <span>{whole ? "The map is whole!" : p.rotate ? "Tap two pieces to swap; tap a chosen piece again to turn it" : "Tap two pieces to swap them"}</span>
        <button type="button" disabled={disabled || selected === null} onClick={() => setSelected(null)} className="font-bold text-gold disabled:opacity-40">
          Let go
        </button>
      </div>
    </div>
  );
}

/**
 * Adire: tap to dye; "Check" sends it once every square is dyed (not by itself: a square passes through indigo on its
 * way to white, which would send a half-finished cloth).
 */
function AdirePlay({ p, warn, disabled, onDone, onProgress }: PlayProps & { p: AdireP; warn: boolean }) {
  const fresh = () => [...Array(p.n * p.n).keys()].map((i) => (p.given[i] !== undefined ? p.given[i] : -1));
  const [cloth, setCloth] = useAnswer<number[]>("cloth", fresh);
  const givenCount = Object.keys(p.given).length;
  const dyed = cloth.filter((v) => v >= 0).length - givenCount;
  useEffect(() => onProgress(Math.max(0, dyed) / Math.max(1, p.n * p.n - givenCount)), [dyed, givenCount, p.n, onProgress]);
  const complete = cloth.every((v) => v >= 0);
  return (
    <div className="flex flex-col gap-2 short:w-full short:flex-row short:items-start short:gap-3">
      <AdireBoard
        n={p.n}
        given={p.given}
        signs={p.signs}
        cloth={cloth}
        warn={warn}
        disabled={disabled}
        onTap={(i) => setCloth((c) => c.map((v, k) => (k === i ? (v === -1 ? 1 : v === 1 ? 0 : -1) : v)))}
      />
      <div className="flex flex-col gap-2 short:min-w-0 short:flex-1">
      <div className="flex items-center justify-between text-xs text-muted">
        <span>
          {cloth.filter((v) => v >= 0).length} of {p.n * p.n} squares dyed
        </span>
        <button type="button" disabled={disabled} onClick={() => setCloth(fresh())} className="font-bold text-gold disabled:opacity-40">
          Clear
        </button>
      </div>
      <button
        type="button"
        disabled={disabled || !complete}
        onClick={() => onDone(cloth)}
        className="h-12 rounded-xl bg-gold font-display text-base font-extrabold text-ink disabled:opacity-35"
      >
        {complete ? "Check the cloth ✓" : "Dye every square, then check"}
      </button>
      </div>
    </div>
  );
}
