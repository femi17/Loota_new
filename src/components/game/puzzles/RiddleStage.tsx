"use client";

import { useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { PUZZLE_NAMES, isTypedKind, puzzleCount, puzzleLives, puzzleTask, traitSame, type PuzzleKind, type TypedItem } from "@/game/puzzles/names";
import { TypedShow } from "./TypedShow";
import { cue } from "@/game/sound";
import { GameKeys, useGameKeys } from "./GameKeys";
import { useAnswer } from "./mirror";
import { GapShow } from "./VowelsPlay";
import { fillGaps, gapCount, gapLetters } from "@/game/puzzles/gaps";

/**
 * The puzzle's own page (owner, 21 Dec 2026: "It shows the category, and the time, with a push start button. Then it
 * goes full screen or full page, nothing else shows except the riddle question, with the time showing on the right side
 * big and counting down… so nothing is cut off… at that point the user chose to answer, nothing else matters"). It
 * covers the whole page (not the browser's full screen: iPhones can't, and that switch is the player's own), above the
 * map and the 3D world. First the start card: the category, what it takes, the time, and PUSH TO START (the clock starts
 * only then). Then the puzzle alone, with the clock big on the right.
 */
export function RiddleStage({
  label,
  kind,
  level,
  seconds,
  count,
  task,
  phase,
  left,
  starting = false,
  onStart,
  onLater,
  banner,
  note,
  children,
  footer,
}: {
  /** Where it is: "Key Trial · Key 2", "Box 3". */
  label: string;
  kind: string;
  level: number;
  seconds: number;
  /** How many questions (from the server, or worked out from the kind and level). */
  count?: number | null;
  task?: string | null;
  phase: "start" | "play";
  /** Seconds left while playing (null: still opening). */
  left: number | null;
  /** PUSH TO START pressed: waiting for the puzzle. */
  starting?: boolean;
  onStart: () => void;
  /** Leave (the start card: nothing has started; playing: the clock keeps running). */
  onLater?: () => void;
  banner?: ReactNode;
  note?: string | null;
  children?: ReactNode;
  footer?: ReactNode;
}) {
  // In the browser only (the page goes on document.body)
  const here = useSyncExternalStore(noChange, () => true, () => false);
  const info = PUZZLE_NAMES[kind as PuzzleKind];
  const name = info?.name ?? "Puzzle";
  const n = count ?? puzzleCount(kind as PuzzleKind, level);
  const line = task ?? puzzleTask(kind as PuzzleKind, level);
  if (!here) return null;

  const page =
    phase === "start" ? (
      // Sideways (short:), what it is on the left and PUSH TO START on the right, all on one screen
      <div className="flex min-h-full flex-col items-center justify-center gap-5 px-5 py-8 text-center short:flex-row short:gap-10 short:py-3" data-riddle-start="">
        <div className="flex flex-col items-center gap-5 short:max-w-md short:gap-2.5">
        <p className="text-xs font-extrabold uppercase tracking-[0.25em] text-gold">{label}</p>
        <div className="flex flex-col gap-1">
          <p className="text-sm font-bold uppercase tracking-widest text-muted">Category</p>
          <p className="font-display text-5xl font-extrabold leading-none text-paper short:text-4xl" data-riddle-category="">
            {name}
          </p>
        </div>
        <p className="max-w-sm text-lg font-bold leading-snug text-paper/90 short:text-base" data-riddle-task="">
          {line}
        </p>
        <div className="flex items-center gap-6 rounded-2xl bg-ink-2 px-6 py-3 ring-1 ring-line short:py-1.5">
          {n ? (
            <div className="flex flex-col items-center">
              <span className="font-display text-3xl font-extrabold text-gold">{n}</span>
              <span className="text-xs font-bold uppercase tracking-wider text-muted">questions</span>
            </div>
          ) : null}
          <div className="flex flex-col items-center">
            <span className="font-display text-3xl font-extrabold text-gold" data-riddle-seconds={seconds}>
              {seconds}
            </span>
            <span className="text-xs font-bold uppercase tracking-wider text-muted">seconds</span>
          </div>
        </div>
        {info?.rule && <p className="max-w-sm text-sm leading-snug text-paper/70 short:text-xs">{info.rule}</p>}
        {banner}
        </div>
        <div className="flex flex-col items-center gap-5 short:gap-2">
        <button
          type="button"
          disabled={starting}
          onClick={onStart}
          data-riddle-go=""
          className="loota-pulse mt-2 flex h-36 w-36 items-center justify-center rounded-full bg-gold font-display text-2xl font-extrabold leading-tight text-ink shadow-[0_0_0_8px_rgba(242,183,5,0.25)] active:scale-95 disabled:opacity-60 short:mt-0 short:h-32 short:w-32 short:text-xl"
        >
          {starting ? "Opening…" : (
            <span>
              PUSH
              <br />
              TO START
            </span>
          )}
        </button>
        <p className="text-xs text-muted short:max-w-[15rem]">The clock starts when you push. Running out of time throws you about 2 km away.</p>
        {onLater && !starting && (
          <button type="button" onClick={onLater} className="h-10 rounded-xl px-4 text-sm font-bold text-paper/70 underline">
            Not now
          </button>
        )}
        </div>
      </div>
    ) : (
      <div className="flex min-h-full flex-col" data-riddle-play="" data-keys-scope="">
        <div className="sticky top-0 z-10 flex items-center gap-3 bg-ink/95 px-4 pb-2 pt-3 backdrop-blur-sm [--top:0.75rem] short:pb-1 short:[--top:0.375rem]" style={{ paddingTop: "max(var(--top), env(safe-area-inset-top))" }}>
          <div className="min-w-0 flex-1">
            <p className="truncate text-[11px] font-extrabold uppercase tracking-[0.2em] text-gold">{label}</p>
            <p className="truncate font-display text-xl font-extrabold leading-tight min-[420px]:text-2xl short:text-xl">{name}</p>
          </div>
          {onLater && (
            <button type="button" onClick={onLater} className="h-9 shrink-0 rounded-lg border border-line px-2 text-xs font-bold text-paper/80" aria-label="Leave the puzzle (the clock keeps running)">
              Leave
            </button>
          )}
          <BigClock left={left} seconds={seconds} />
        </div>
        <div className="h-2 w-full bg-line short:h-1.5" aria-hidden="true">
          <div
            className={`h-full transition-[width] duration-200 ${left !== null && left <= 10 ? "bg-danger" : left !== null && left / seconds < 0.4 ? "bg-[#F28C28]" : "bg-gold"}`}
            style={{ width: `${left === null ? 100 : Math.max(0, Math.min(1, left / seconds)) * 100}%` }}
          />
        </div>
        {banner && <div className="loota-keys-hide-tiny px-4 pt-2">{banner}</div>}
        <div className="flex flex-1 flex-col items-center px-4 pb-4 pt-4 short:pb-2 short:pt-2 [@media(max-height:340px)]:py-1">{children}</div>
        {note && (
          <p role="status" className="mx-4 mb-2 rounded-lg bg-danger/20 px-2 py-1.5 text-center text-sm font-bold text-paper">
            {note}
          </p>
        )}
        {footer && <div className="loota-keys-hide-short px-4 pb-3">{footer}</div>}
        {/* Loota's own keyboard, under the answer (touch screens; owner, 22 Dec 2026) */}
        <GameKeys />
      </div>
    );

  return createPortal(
    <div role="dialog" aria-modal="true" aria-label={`${label}: ${name}`} className="fixed inset-0 z-[65] overflow-y-auto overscroll-contain bg-ink text-paper" style={{ paddingBottom: "env(safe-area-inset-bottom)" }} data-riddle-stage={phase}>
      {page}
    </div>,
    document.body,
  );
}

const noChange = () => () => {};

/** The clock, big, on the right: red and beating in the last ten seconds. */
export function BigClock({ left, seconds }: { left: number | null; seconds: number }) {
  const s = left === null ? seconds : Math.max(0, Math.ceil(left));
  const urgent = left !== null && s <= 10;
  return (
    <div
      role="timer"
      aria-label={`${s} seconds left`}
      data-riddle-left={s}
      className={`flex shrink-0 items-baseline gap-1 rounded-2xl px-3 py-1 font-mono font-extrabold tabular-nums ${urgent ? "animate-pulse bg-danger text-white" : "bg-ink-2 text-gold ring-1 ring-line"}`}
    >
      <span className="text-5xl leading-none short:text-4xl">{s}</span>
      <span className="text-sm">s</span>
    </div>
  );
}

type ChoiceItem = { sentence?: string; image?: string; clue?: string; options: string[]; struck?: number[]; hint?: string };
type SumItem = { equation: string; ask?: string };
type WordItem = { shown: string; clue: string; letters: number };
/**
 * What a check of one answer says: right (on to the next), wrong (stay), stop (out of time, or gone), or out (wrong, and
 * the last heart gone: grammar, owner 21 Dec 2026; the round fails as at nought).
 */
export type StepVerdict = "right" | "wrong" | "stop" | "out";

/** Marks a word already used (Name the Characteristics), not a wrong one. */
const USED = " (already used)";
const letters = (s: string) => s.toUpperCase().replace(/[^A-Z]/g, "");

/**
 * A puzzle of questions, one at a time (owner, 21 Dec 2026: "Then question 1… when they submit the answer, the next
 * question comes. If they miss, it stays on the same question till they get it, the timer does not stop… all must be
 * correct for the next question comes along"). Each answer is checked by the game's server (`check`); the last one
 * right hands them all over (`onDone`), as the whole puzzle's answer. On the broadcast (no `check`) it shows the
 * question the hunter is on and what they've typed.
 */
export function StepPlay({
  kind,
  puzzle,
  disabled,
  check,
  onDone,
  onProgress = () => {},
  misses: missesBefore = 0,
}: {
  kind: string;
  puzzle: unknown;
  disabled: boolean;
  check?: (index: number, answer: unknown) => Promise<StepVerdict>;
  onDone: (answer: unknown) => void;
  onProgress?: (share: number) => void;
  /** Wrong picks already counted by the server (a reload of a puzzle under way keeps its lost hearts). */
  misses?: number;
}) {
  const p = puzzle as { items?: (ChoiceItem & SumItem & { acronym?: string } & Partial<TypedItem>)[]; theme?: string; words?: WordItem[] };
  // A flag or a logo is named by typing it (owner, 21 Dec 2026: "there should be no option… users should enter the answer
  // themselves"); one dealt before then still has its four to tap
  // An acronym's meaning is typed too (owner, 22 Dec 2026: "show letters, type meaning")
  const acro = kind === "acronyms";
  // A brain teaser's answer is typed too: a word or a number, so the full keyboard (with its 123 key)
  // …and so are the "see it, type it" ones (owner, 26 Dec 2026: Anagrams, Capital Cities, Read the Clock…)
  const typedKind = isTypedKind(kind);
  const teaser = kind === "teasers" || typedKind;
  const named = ((kind === "flags" || kind === "brands") && !p.items?.some((it) => it.options?.length)) || acro || teaser;
  const choice = (kind === "grammar" || kind === "flags" || kind === "brands") && !named;
  const vowels = kind === "vowels";
  const total = vowels ? (p.words?.length ?? 0) : (p.items?.length ?? 0);
  const [step, setStep] = useAnswer<number>("step", 0);
  const [given, setGiven] = useAnswer<(number | string | null)[]>("given", () => Array.from({ length: total }, () => null));
  const [typed, setTyped] = useAnswer<string>("typed", "");
  const [missed, setMissed] = useAnswer<number[]>("missed", []);
  // Hearts (grammar: 2, 3 with an Owl Feather): each wrong pick breaks one, seen by viewers too; the server keeps count
  const lives = puzzleLives(kind, puzzle);
  const [misses, setMisses] = useAnswer<number>("misses", missesBefore);
  const out = lives > 0 && misses >= lives; // the last heart gone (viewers see it too)
  const [busy, setBusy] = useState(false);
  const [shake, setShake] = useState(0);
  const [wrong, setWrong] = useState<string | null>(null); // what was given, when it was wrong
  const [finished, setFinished] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const keys = useGameKeys(); // a touch screen: the game's keyboard types, the phone's stays shut
  const watching = !check;
  const i = Math.min(step, Math.max(0, total - 1));

  useEffect(() => onProgress(given.filter((g) => g !== null).length / Math.max(1, total)), [given, total, onProgress]);
  useEffect(() => {
    if (!watching && !choice) input.current?.focus();
  }, [i, watching, choice]);

  async function submit(answer: number | string) {
    if (!check || busy || disabled || finished || out) return;
    // Name the Characteristics: a word already given is no new word
    if (kind === "traits" && given.some((g, k) => k !== i && typeof g === "string" && traitSame(g, String(answer)))) {
      cue("wrong");
      setShake((k) => k + 1);
      setWrong(`${answer}${USED}`);
      setTyped("");
      return;
    }
    setBusy(true);
    setWrong(null);
    const verdict = await check(i, answer).catch(() => "wrong" as StepVerdict);
    setBusy(false);
    if (verdict === "stop") return;
    if (verdict === "out") {
      cue("wrong");
      setShake((k) => k + 1);
      setMisses(lives);
      return;
    }
    if (verdict === "wrong") {
      cue("wrong");
      setShake((k) => k + 1);
      if (lives) setMisses((m) => Math.min(lives - 1, m + 1));
      if (choice && typeof answer === "number") {
        setMissed((m) => [...m, answer]);
        setWrong(p.items?.[i]?.options[answer] ?? "");
      } else {
        // The box empties for the next try, and says what was wrong
        setWrong(String(answer));
        setTyped("");
        input.current?.focus();
      }
      return;
    }
    cue("right");
    const all = given.map((g, k) => (k === i ? answer : g));
    setGiven(all);
    setTyped("");
    setMissed([]);
    if (i + 1 >= total) {
      setFinished(true);
      onDone(choice || kind === "algebra" ? all.map((a) => Number(a)) : named ? all.map((a) => String(a ?? "").trim()) : all.map((a) => letters(String(a ?? ""))));
      return;
    }
    setStep(i + 1);
  }

  if (!total) return null;
  const item = p.items?.[i];
  const word = p.words?.[i];
  const ask = item?.ask ?? "x =";
  const sum = kind === "algebra" && item;
  const wordy = sum && ask === "Answer =";
  // Lost Vowels: the box holds only the letters for the gaps (owner, 22 Dec 2026), sent as the whole word they make
  const ready = vowels ? !!word && typed.length === gapCount(word.shown) : named ? typed.trim().length > 0 : /^-?\d+$/.test(typed.trim());
  const hearts = lives > 0 && (
    <span className="leading-none tracking-tight" aria-label={`${Math.max(0, lives - misses)} of ${lives} hearts left`}>
      {Array.from({ length: lives }, (_, k) => (k < lives - misses ? "❤️" : "🖤")).join("")}
    </span>
  );

  /** Where they are: question 2 of 5, each done one ticked. */
  const counter = (sideways: boolean) => (
    <div className={sideways ? "hidden items-center gap-3 short:flex" : "flex items-center gap-3 short:hidden"}>
      <p className="font-display text-lg font-extrabold text-gold short:text-sm" data-step-label={sideways ? undefined : ""}>
        Question {i + 1} of {total}
      </p>
      {lives > 0 && (
        <span className="text-lg leading-none tracking-tight short:text-sm" aria-label={`${Math.max(0, lives - misses)} of ${lives} hearts left`} data-hearts={sideways ? undefined : Math.max(0, lives - misses)}>
          {Array.from({ length: lives }, (_, k) => (k < lives - misses ? "❤️" : "🖤")).join("")}
        </span>
      )}
      <div className="flex flex-1 justify-end gap-1.5" aria-hidden="true">
        {Array.from({ length: total }, (_, k) => (
          <span key={k} className={`h-2.5 w-6 rounded-full short:w-4 ${given[k] !== null ? "bg-[#3DD68C]" : k === i ? "bg-gold" : "bg-line"}`} />
        ))}
      </div>
    </div>
  );

  /** Sideways, in the answer row: 2 of 5, and a dot for each (no line of its own: the keyboard needs the room). */
  const tight = (
    <div className="hidden shrink-0 flex-col items-start gap-1 short:flex" data-step-tight="">
      <p className="flex items-center gap-1.5 whitespace-nowrap text-xs font-extrabold text-gold">
        Question {i + 1} of {total} {hearts}
      </p>
      <div className="flex gap-1" aria-hidden="true">
        {Array.from({ length: total }, (_, k) => (
          <span key={k} className={`h-1.5 w-3.5 rounded-full ${given[k] !== null ? "bg-[#3DD68C]" : k === i ? "bg-gold" : "bg-line"}`} />
        ))}
      </div>
    </div>
  );

  // Sideways (short:): a puzzle you tap has the question on the left and the answers on the right; a typed one has the
  // answer box under the question, full width, with the game's keyboard under that (owner, 22 Dec 2026: "why not be under
  // the question to give it more room to breathe")
  return (
    <div className="flex w-full max-w-xl flex-1 flex-col gap-4 short:max-w-4xl short:gap-2" data-step={i} data-steps={total}>
      {counter(false)}
      {vowels && p.theme && <p className="rounded-xl bg-[#F5ECD8] px-3 py-2 text-center font-display text-lg font-extrabold text-[#3A2410] short:hidden">{p.theme}</p>}

      <div key={i} className={`flex flex-col gap-4 short:gap-2 ${choice ? "short:grid short:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] short:items-start short:gap-3" : ""} ${shake ? (shake % 2 ? "loota-shake" : "loota-shake-again") : ""}`}>
        {/* The question, big */}
        {(choice || named) && item && (
          <div className={`flex flex-col items-center gap-3 rounded-2xl bg-ink-2 p-4 ring-1 ring-line short:gap-2 short:p-3 ${named ? "short:flex-row short:justify-center short:gap-4 short:py-2" : ""}`}>
            {item.image && (
              // A flag or a logo, drawn from its own file (its name doesn't say whose it is)
              // eslint-disable-next-line @next/next/no-img-element
              <img src={item.image} alt={`Picture ${i + 1}`} className={`h-32 w-auto max-w-full rounded-md shadow ring-1 ring-black/20 ${named ? "short:h-16 [@media(max-height:340px)]:h-12" : "short:h-24"}`} draggable={false} />
            )}
            {item.sentence && (
              <p className="text-center text-2xl font-bold leading-snug">
                {item.sentence.split("___").map((part, k, all) => (
                  <span key={k}>
                    {part}
                    {k < all.length - 1 && <span className="mx-1 inline-block min-w-16 border-b-2 border-gold text-center text-gold">&nbsp;</span>}
                  </span>
                ))}
              </p>
            )}
            {typedKind && <TypedShow item={item as TypedItem} given={given} typed={typed} onType={watching ? undefined : (t) => setTyped(t.slice(0, 120))} disabled={disabled || finished} />}
            {item.clue && !typedKind && <p className={`text-center font-bold ${teaser ? "text-xl leading-snug short:text-base short:leading-snug" : "text-xl"}`} data-question="">{item.clue}</p>}
            {acro && item.acronym && (
              <p className="text-center font-display text-5xl font-extrabold tracking-wider text-gold short:text-3xl [@media(max-height:340px)]:text-2xl" data-question="">
                {item.acronym}
                <span className="mt-1 block font-sans text-base font-bold tracking-normal text-paper/70 short:ml-3 short:mt-0 short:inline short:text-sm">What does it stand for?</span>
              </p>
            )}
            {named && item.hint && (
              // An Owl Feather: the first letter, and a gap for each letter
              <p className={`text-center font-mono font-extrabold tracking-wide text-gold ${acro ? "whitespace-pre-wrap text-base short:text-sm" : "whitespace-pre text-xl"}`} data-hint="">
                🦉 {item.hint}
              </p>
            )}
          </div>
        )}
        {sum && (
          <div className={`rounded-2xl bg-ink-2 px-4 text-center ring-1 ring-line short:px-3 short:py-2.5 ${keys ? "py-4" : "py-6"}`}>
            <p className={wordy ? "text-xl font-bold leading-snug short:text-base short:leading-snug" : "font-mono text-4xl font-extrabold leading-tight text-gold short:text-3xl"} data-question="">
              {item.equation}
            </p>
          </div>
        )}
        {vowels && word && (
          <div className={`flex flex-col items-center gap-2 rounded-2xl bg-ink-2 px-4 text-center ring-1 ring-line short:gap-1 short:py-2.5 ${keys ? "py-4" : "py-6"}`}>
            {/* The word itself is in the answer box, filled in as they type */}
            <p className="text-xl font-bold text-paper short:text-base" data-question="">
              {p.theme && <span className="hidden font-bold text-gold short:inline">{p.theme} · </span>}
              {word.clue}
            </p>
          </div>
        )}

        {/* The answer: tap one (a choice is sent as it's tapped), or type it and send */}
        <div className="flex flex-col gap-4 short:gap-2">
        {choice && counter(true)}
        {choice && item && (
          <div className="grid grid-cols-2 gap-2.5">
            {item.options.map((o, j) => {
              const out = item.struck?.includes(j) || missed.includes(j);
              return out ? (
                <span key={j} data-struck="" className="flex min-h-14 items-center justify-center rounded-xl bg-ink px-2 text-center text-base font-bold text-paper/35 line-through ring-1 ring-line/50">
                  {item.struck?.includes(j) ? `🦉 ${o}` : o}
                </span>
              ) : (
                <button
                  key={j}
                  type="button"
                  disabled={disabled || busy || watching || finished || out}
                  onClick={() => void submit(j)}
                  data-option={j}
                  className={`min-h-14 rounded-xl px-2 text-base font-bold ring-1 active:bg-gold active:text-ink ${given[i] === j ? "bg-gold text-ink ring-gold" : "bg-ink-2 text-paper ring-line"} disabled:opacity-60`}
                >
                  {o}
                </button>
              );
            })}
          </div>
        )}
        {!choice && (
          <form
            className={`flex gap-3 ${keys ? "flex-row flex-wrap items-center" : "flex-col short:flex-row short:flex-wrap short:items-center"}`}
            onSubmit={(e) => {
              e.preventDefault();
              if (ready) void submit(vowels && word ? letters(fillGaps(word.shown, typed)) : named ? typed.trim() : Number(typed.trim()));
            }}
          >
            {tight}
            <label className={`flex items-center gap-3 short:gap-2 ${keys ? "min-w-0 flex-1" : "short:min-w-0 short:flex-1"}`}>
              <span className={`shrink-0 font-mono font-extrabold short:text-base ${keys ? "text-xl" : "text-2xl"} ${named ? "hidden" : wordy && keys ? "hidden short:inline" : ""}`}>{vowels ? "Word =" : named ? (kind === "flags" ? "Country =" : kind === "brands" ? "Brand =" : "Means =") : ask}</span>
              <span className="relative flex min-w-0 flex-1">
              <input
                ref={input}
                value={typed}
                disabled={disabled || watching || finished}
                inputMode={keys ? "none" : typedKind && item?.keys === "digits" ? "numeric" : vowels || named ? "text" : "numeric"}
                data-keys={vowels ? "vowels" : typedKind && item?.keys === "digits" ? "digits" : teaser ? "text" : named ? "name" : "digits"}
                autoCapitalize={vowels ? "characters" : named ? "words" : "off"}
                autoComplete="off"
                spellCheck={false}
                enterKeyHint="send"
                placeholder={wrong ? (wrong.endsWith(USED) ? `✗ ${wrong.slice(0, -USED.length)} is already used` : `✗ ${wrong} is not right`) : named ? (kind === "flags" ? "Country…" : kind === "brands" ? "Brand…" : teaser ? (typedKind && item?.keys === "digits" ? "Number…" : "Your answer…") : "Stands for…") : undefined}
                aria-label={vowels && word ? `Word ${i + 1}: ${word.shown.replace(/_/g, " blank ")}. Type the missing letters` : acro ? `What ${item?.acronym ?? ""} stands for` : teaser ? `Answer to question ${i + 1}` : named ? `Name for picture ${i + 1}` : `Answer to question ${i + 1}`}
                data-answer=""
                onChange={(e) => {
                  setTyped(vowels && word ? gapLetters(e.target.value, word.shown) : named ? e.target.value.slice(0, acro ? 90 : kind === "sentences" ? 120 : 40) : e.target.value.replace(/[^\d-]/g, "").slice(0, 5));
                }}
                className={`h-16 w-full min-w-0 flex-1 rounded-xl border-2 short:h-12 [@media(max-height:340px)]:h-10 bg-ink-2 ${wrong ? "placeholder:font-sans placeholder:text-base placeholder:font-bold placeholder:tracking-normal placeholder:text-danger-text" : ""} px-3 text-center font-extrabold text-paper outline-none ${acro ? "font-display text-xl short:text-lg" : named ? "font-display text-2xl short:text-xl" : "font-mono text-3xl short:text-2xl"} ${
                  wrong !== null ? "border-danger" : "border-line focus:border-gold"
                } ${vowels ? "text-transparent caret-transparent selection:bg-transparent" : ""}`}
              />
              {vowels && word && !(wrong && !typed) && (
                // The word as it stands, drawn over the box: the box itself holds only the letters for the gaps
                <GapShow shown={word.shown} typed={typed} className={`absolute inset-0 flex items-center justify-center overflow-hidden px-2 font-mono font-extrabold text-gold ${word.shown.length > 10 ? "text-xl tracking-[0.1em]" : word.shown.length > 7 ? "text-2xl tracking-[0.15em]" : "text-3xl tracking-[0.2em] short:text-2xl"}`} />
              )}
              </span>
            </label>
            <button type="submit" disabled={!ready || busy || disabled || watching || finished} data-submit="" className={`h-14 rounded-xl bg-gold font-display text-xl font-extrabold text-ink disabled:opacity-35 short:h-12 short:w-auto short:px-5 short:text-lg [@media(max-height:340px)]:h-10 ${keys ? "h-16 w-16 text-3xl" : ""}`}
              aria-label="Submit">
              {keys ? (
                // Upright with the game's keyboard: a square ✓ (the answer box gets the width); sideways, the word too
                <>
                  <span className="short:hidden">{busy ? "…" : "✓"}</span>
                  <span className="hidden short:inline">{busy ? "Checking…" : "Submit ✓"}</span>
                </>
              ) : busy ? "Checking…" : "Submit ✓"}
            </button>
          </form>
        )}
        {wrong !== null && !out && (
          <p role="status" className={`rounded-xl bg-danger/20 px-3 py-2 text-center text-lg font-extrabold text-paper short:py-1.5 short:text-sm ${choice ? "" : "short:sr-only"}`} data-step-wrong="">
            ✗ {wrong ? (wrong.endsWith(USED) ? `“${wrong.slice(0, -USED.length)}” is already used: a new word!` : `“${wrong}” is not right.`) : "Not right."}{" "}
            {lives ? (lives - misses === 1 ? "One heart left: one more miss and you fail!" : `${lives - misses} hearts left. Try again!`) : "Try again: the clock is running!"}
          </p>
        )}
        {out && (
          <p role="status" className="rounded-xl bg-danger/30 px-3 py-2 text-center text-lg font-extrabold text-paper short:py-1.5 short:text-sm" data-step-out="">
            💔 No hearts left: this round is lost.
          </p>
        )}
        {finished && (
          <p role="status" className={`rounded-xl bg-[#1E9E62]/25 px-3 py-2 text-center text-lg font-extrabold text-paper short:py-1.5 short:text-sm ${choice ? "" : "short:sr-only"}`}>
            ✓ All {total} right!
          </p>
        )}
        </div>
      </div>
    </div>
  );
}
