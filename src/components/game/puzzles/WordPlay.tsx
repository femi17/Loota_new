"use client";

import { useEffect, useRef, useState } from "react";
import { chainFault, ladderFault, tidyWord, type WordGamePuzzle } from "@/game/puzzles/words";
import { useGameKeys } from "./GameKeys";
import { useAnswer } from "./mirror";

type Done = { disabled: boolean; onDone: (a: unknown) => void; onProgress: (share: number) => void };

/** The dictionary, fetched once (its own chunk, ~175 KB): early, when a key or a showdown is near (preloadWords), so
 * the clock isn't spent waiting for it on a slow connection; else when a word game is first on screen. */
let loading: Promise<Set<string>> | null = null;
export function preloadWords() {
  loading ??= import("@/game/puzzles/words-data").then((m) => new Set(m.WORDS.split(" ")));
  loading.catch(() => {
    loading = null;
  });
  return loading;
}
function useDictionary() {
  const [dict, setDict] = useState<Set<string> | null>(null);
  useEffect(() => {
    let live = true;
    preloadWords().then((d) => live && setDict(d)).catch(() => {
      loading = null;
    });
    return () => {
      live = false;
    };
  }, []);
  return dict;
}

/** Sends the words once there are enough (no "Check" to tap: the clock is running). */
function useSendWhenFull(words: string[], count: number, disabled: boolean, onDone: (a: unknown) => void, onProgress: (s: number) => void) {
  const sent = useRef(0);
  useEffect(() => {
    onProgress(Math.min(1, words.length / count));
  }, [words.length, count, onProgress]);
  useEffect(() => {
    if (!disabled && words.length >= count && sent.current !== words.length) {
      sent.current = words.length;
      onDone(words);
    }
  }, [words, count, disabled, onDone]);
}

function Trail({ start, words, count }: { start: string; words: string[]; count: number }) {
  const end = useRef<HTMLDivElement>(null);
  useEffect(() => {
    end.current?.scrollIntoView({ block: "nearest", inline: "end" });
  }, [words.length]);
  return (
    <div className="flex flex-col gap-1.5">
      <p className="text-center font-display text-sm font-extrabold text-gold">
        {words.length} of {count} words
      </p>
      <div className="flex max-h-24 flex-wrap gap-1 overflow-y-auto rounded-xl bg-ink p-2 ring-1 ring-line">
        <span className="rounded-md bg-gold px-2 py-0.5 font-mono text-sm font-extrabold uppercase text-ink">{start}</span>
        {words.map((w, i) => (
          <span key={i} className="rounded-md bg-[#1E9E62]/25 px-2 py-0.5 font-mono text-sm font-bold uppercase text-paper ring-1 ring-[#1E9E62]/60">
            {w}
          </span>
        ))}
        <div ref={end} />
      </div>
    </div>
  );
}

/**
 * Word Chain (owner, 2 Dec 2026): the first letter is given (the last of the word before); type the rest and press Go.
 * Each word is ticked or refused at once, by the same rules the server checks.
 */
export function ChainPlay({ p, disabled, onDone, onProgress }: Done & { p: WordGamePuzzle }) {
  const dict = useDictionary();
  const [words, setWords] = useAnswer<string[]>("words", () => []);
  const [typed, setTyped] = useState("");
  const [fault, setFault] = useState<string | null>(null);
  const input = useRef<HTMLInputElement>(null);
  const keys = useGameKeys();
  useSendWhenFull(words, p.count, disabled, onDone, onProgress);
  const last = words.at(-1) ?? p.start;
  const need = last.at(-1)!;

  function go() {
    if (!dict || disabled) return;
    const raw = tidyWord(typed);
    if (!raw) return;
    const isWord = (w: string) => dict.has(w);
    const used = [p.start, ...words];
    // The given letter and what's typed; or what's typed alone, if they typed the first letter again themselves
    let word = need + raw;
    if (raw[0] === need && chainFault(last, word, used, isWord) && !chainFault(last, raw, used, isWord)) word = raw;
    const why = chainFault(last, word, used, isWord);
    if (why) {
      setFault(why);
      return;
    }
    setWords((ws) => [...ws, word]);
    setTyped("");
    setFault(null);
    input.current?.focus();
  }

  return (
    <div className="flex flex-col gap-2.5">
      <Trail start={p.start} words={words} count={p.count} />
      <form
        className="flex items-stretch gap-1.5"
        onSubmit={(e) => {
          e.preventDefault();
          go();
        }}
      >
        <span className="grid w-11 place-items-center rounded-lg bg-gold font-mono text-xl font-extrabold uppercase text-ink" aria-label={`Starts with ${need}`}>
          {need}
        </span>
        <input
          ref={input}
          value={typed}
          disabled={disabled || !dict}
          autoComplete="off"
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          enterKeyHint="go"
          inputMode={keys ? "none" : "text"}
          data-keys="letters"
          aria-label="The rest of the word"
          placeholder={dict ? "…the rest of the word" : "Loading words…"}
          onChange={(e) => {
            setTyped(e.target.value.replace(/[^a-zA-Z]/g, "").slice(0, 20));
            setFault(null);
          }}
          className={`h-12 min-w-0 flex-1 rounded-lg border-[1.5px] bg-ink-2 px-3 font-mono text-lg font-bold lowercase text-paper outline-none ${fault ? "border-danger" : "border-line focus:border-gold"}`}
        />
        <button type="submit" disabled={disabled || !dict || !typed} className="h-12 rounded-lg bg-gold px-4 font-display font-extrabold text-ink disabled:opacity-35">
          Go
        </button>
      </form>
      <div className="flex min-h-7 items-center justify-between gap-2">
        <p className="text-sm font-bold text-danger" role="status">
          {fault ?? ""}
        </p>
        {words.length > 0 && (
          <button type="button" disabled={disabled} onClick={() => setWords((ws) => ws.slice(0, -1))} className="rounded-md px-2 py-1 text-xs font-bold text-muted ring-1 ring-line">
            ↩ Undo last
          </button>
        )}
      </div>
    </div>
  );
}

const ABC = [..."abcdefghijklmnopqrstuvwxyz"];

/**
 * Word Ladder (owner, 2 Dec 2026): tap a letter of the word, then the new letter from the board below; a good word is
 * added and becomes the word to change (the same letter stays picked, to try the next). A keyboard works too.
 */
export function LadderPlay({ p, disabled, onDone, onProgress }: Done & { p: WordGamePuzzle }) {
  const dict = useDictionary();
  const [words, setWords] = useAnswer<string[]>("words", () => []);
  const [at, setAt] = useState<number | null>(null);
  const [fault, setFault] = useState<string | null>(null);
  useSendWhenFull(words, p.count, disabled, onDone, onProgress);
  const now = words.at(-1) ?? p.start;

  function put(c: string) {
    if (!dict || disabled) return;
    if (at === null) {
      setFault("Tap a letter of the word first");
      return;
    }
    const word = now.slice(0, at) + c + now.slice(at + 1);
    if (word === now) return;
    const why = ladderFault(now, word, [p.start, ...words], (w) => dict.has(w));
    if (why) {
      setFault(`${word.toUpperCase()}: ${why.toLowerCase()}`);
      return;
    }
    setWords((ws) => [...ws, word]);
    setFault(null);
  }

  // A keyboard (a computer): 1–4 or the arrows pick the letter, a letter changes it
  const keys = useRef(put);
  useEffect(() => {
    keys.current = put;
  });
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const el = e.target as HTMLElement | null;
      if (el && (el.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName))) return; // typing somewhere else
      if (/^[1-4]$/.test(e.key)) setAt(Number(e.key) - 1);
      else if (e.key === "ArrowLeft") setAt((a) => Math.max(0, (a ?? 1) - 1));
      else if (e.key === "ArrowRight") setAt((a) => Math.min(3, (a ?? -1) + 1));
      else if (/^[a-zA-Z]$/.test(e.key)) keys.current(e.key.toLowerCase());
      else return;
      e.preventDefault();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  return (
    <div className="flex flex-col gap-2.5 short:w-full short:flex-row short:items-start short:gap-3">
      <div className="flex flex-col gap-2.5 short:min-w-0 short:flex-1">
      <Trail start={p.start} words={words} count={p.count} />
      <div className="flex justify-center gap-2">
        {[...now].map((c, i) => (
          <button
            key={i}
            type="button"
            disabled={disabled}
            aria-label={`Change letter ${i + 1}, ${c}`}
            aria-pressed={at === i}
            onClick={() => {
              setAt(i);
              setFault(null);
            }}
            className={`grid h-14 w-14 place-items-center rounded-xl font-mono text-3xl font-extrabold uppercase ring-2 ${at === i ? "bg-gold text-ink ring-gold" : "bg-[#F5ECD8] text-[#3A2410] ring-transparent"}`}
          >
            {c}
          </button>
        ))}
      </div>
      <p className={`min-h-5 text-center text-sm font-bold ${fault ? "text-danger" : "text-muted"}`} role="status">
        {fault ?? (!dict ? "Loading words…" : at === null ? "Tap the letter you want to change" : "")}
      </p>
      </div>
      <div className="grid grid-cols-7 gap-1 short:flex-1">
        {ABC.map((c) => (
          <button
            key={c}
            type="button"
            disabled={disabled || !dict || at === null || now[at] === c}
            onClick={() => put(c)}
            className="h-10 rounded-lg bg-ink-2 font-mono text-lg font-bold uppercase text-paper ring-1 ring-line active:bg-gold active:text-ink disabled:opacity-35"
          >
            {c}
          </button>
        ))}
        <button
          type="button"
          disabled={disabled || !words.length}
          onClick={() => {
            setWords((ws) => ws.slice(0, -1));
            setFault(null);
          }}
          className="col-span-2 h-10 rounded-lg text-xs font-bold text-muted ring-1 ring-line disabled:opacity-35"
        >
          ↩ Undo
        </button>
      </div>
    </div>
  );
}
