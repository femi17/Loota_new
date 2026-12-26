"use client";

import { useEffect, useRef, useState } from "react";
import { lineCells, nonogramClues, spotDiffs, wordAt, type FloorPuzzle, type NonogramPuzzle, type ScalesPuzzle, type SpotDiffPuzzle, type WordSearchPuzzle } from "@/game/puzzles/boards";
import { cue } from "@/game/sound";
import { useAnswer } from "./mirror";

type Done = { disabled: boolean; onDone: (a: unknown) => void; onProgress: (share: number) => void };

/** Sends the answer once, when it's complete (a reload or a viewer's copy doesn't send it twice). */
function useSendWhen(complete: boolean, answer: unknown, disabled: boolean, onDone: (a: unknown) => void) {
  const sent = useRef(false);
  useEffect(() => {
    if (complete && !disabled && !sent.current) {
      sent.current = true;
      onDone(answer);
    }
    if (!complete) sent.current = false;
  }, [complete, answer, disabled, onDone]);
}
/** A wrong tap's flash, gone after a moment. */
function useFlash<T>() {
  const [flash, setFlash] = useState<T | null>(null);
  useEffect(() => {
    if (flash === null) return;
    const t = window.setTimeout(() => setFlash(null), 650);
    return () => window.clearTimeout(t);
  }, [flash]);
  return [flash, setFlash] as const;
}
const square = "grid aspect-square place-items-center rounded-md font-extrabold transition-colors";

/** Word Search (owner, 26 Dec 2026): tap a word's first letter, then its last. */
export function WordSearchPlay({ p, disabled, onDone, onProgress }: Done & { p: WordSearchPuzzle }) {
  const [found, setFound] = useAnswer<([number, number] | null)[]>("found", () => p.words.map(() => null));
  const [start, setStart] = useState<number | null>(null);
  const [wrong, setWrong] = useFlash<number[]>();
  const count = found.filter(Boolean).length;
  useEffect(() => onProgress(count / p.words.length), [count, p.words.length, onProgress]);
  useSendWhen(count === p.words.length, found, disabled, onDone);
  const lit = new Set(found.flatMap((f) => (f ? (lineCells(p.n, f[0], f[1]) ?? []) : [])));

  function tap(i: number) {
    if (disabled) return;
    if (start === null) return setStart(i);
    if (start === i) return setStart(null);
    const k = wordAt(p, start, i);
    if (k >= 0 && !found[k]) {
      cue("right");
      setFound((f) => f.map((x, j) => (j === k ? [start, i] : x)));
    } else {
      cue("wrong");
      setWrong(lineCells(p.n, start, i) ?? [start, i]);
    }
    setStart(null);
  }

  return (
    <div className="flex w-full flex-col items-center gap-3 short:flex-row short:items-start short:justify-center short:gap-5">
      <div className="flex flex-col items-center gap-1.5 short:max-w-56">
        <p className="text-xs font-bold uppercase tracking-wide text-muted">{p.theme}</p>
        <div className="flex flex-wrap justify-center gap-1.5">
          {p.words.map((w, k) => (
            <span key={w} className={`rounded-md px-2 py-0.5 font-mono text-sm font-extrabold ${found[k] ? "bg-[#3DD68C]/25 text-[#3DD68C] line-through" : "bg-ink text-paper ring-1 ring-line"}`}>
              {w}
            </span>
          ))}
        </div>
        <p className="min-h-5 text-center text-sm font-bold text-muted" role="status">
          {start !== null ? "Now tap its last letter" : count === p.words.length ? "All found!" : "Tap a word's first letter, then its last"}
        </p>
      </div>
      <div className="grid w-full max-w-xs gap-1 short:w-auto short:max-w-none" style={{ gridTemplateColumns: `repeat(${p.n}, minmax(0, 1fr))` }} data-wordsearch="">
        {[...p.grid].map((ch, i) => (
          <button
            key={i}
            type="button"
            disabled={disabled}
            onClick={() => tap(i)}
            aria-label={`Letter ${ch}`}
            className={`${square} text-xl short:h-9 short:w-9 short:text-base ${
              wrong?.includes(i) ? "bg-danger text-paper" : start === i ? "bg-gold text-ink" : lit.has(i) ? "bg-[#3DD68C] text-ink" : "bg-[#F5ECD8] text-[#3A2410]"
            }`}
          >
            {ch}
          </button>
        ))}
      </div>
    </div>
  );
}

/** Nonogram (owner, 26 Dec 2026): the numbers say the runs of filled squares in each row and column, in order. */
export function NonogramPlay({ p, disabled, onDone, onProgress }: Done & { p: NonogramPuzzle }) {
  const [cells, setCells] = useAnswer<number[]>("cells", () => Array(p.n * p.n).fill(0));
  const now = nonogramClues(p.n, cells);
  const rowsOk = p.rows.map((c, r) => c.join() === now.rows[r].join());
  const colsOk = p.cols.map((c, k) => c.join() === now.cols[k].join());
  const solved = rowsOk.every(Boolean) && colsOk.every(Boolean);
  useEffect(() => onProgress((rowsOk.filter(Boolean).length + colsOk.filter(Boolean).length) / (2 * p.n)), [rowsOk, colsOk, p.n, onProgress]);
  useSendWhen(solved, cells, disabled, onDone);
  const big = p.n >= 6;
  return (
    <div className="flex w-full flex-col items-center gap-2" data-nonogram="">
      <p className="text-center text-sm font-bold text-muted">Tap squares to fill them. The numbers are the runs of filled squares, in order.</p>
      <div className="grid gap-1" style={{ gridTemplateColumns: `auto repeat(${p.n}, minmax(0, 1fr))` }}>
        <span />
        {p.cols.map((c, k) => (
          <span key={k} className={`flex flex-col items-center justify-end font-mono text-xs font-extrabold leading-tight short:text-[10px] ${colsOk[k] ? "text-[#3DD68C]" : "text-gold"}`}>
            {c.map((v, j) => (
              <span key={j}>{v}</span>
            ))}
          </span>
        ))}
        {Array.from({ length: p.n }, (_, r) => (
          <div key={r} className="contents">
            <span className={`flex items-center justify-end gap-1 pr-1 font-mono text-xs font-extrabold short:text-[10px] ${rowsOk[r] ? "text-[#3DD68C]" : "text-gold"}`}>{p.rows[r].join(" ")}</span>
            {Array.from({ length: p.n }, (_, c) => {
              const i = r * p.n + c;
              return (
                <button
                  key={c}
                  type="button"
                  disabled={disabled}
                  onClick={() => setCells((cs) => cs.map((v, j) => (j === i ? 1 - v : v)))}
                  aria-label={`Row ${r + 1}, column ${c + 1}${cells[i] ? ", filled" : ""}`}
                  aria-pressed={!!cells[i]}
                  className={`${square} ${big ? "h-10 w-10 short:h-7 short:w-7" : "h-12 w-12 short:h-8 short:w-8"} ${cells[i] ? "bg-[#3A2410] ring-2 ring-gold" : "bg-[#F5ECD8]"}`}
                />
              );
            })}
          </div>
        ))}
      </div>
    </div>
  );
}

/** Spot the Difference (owner, 26 Dec 2026): two pictures, a few squares changed. Tap them (on either). */
export function SpotDiffPlay({ p, disabled, onDone, onProgress }: Done & { p: SpotDiffPuzzle }) {
  const diffs = spotDiffs(p);
  const [found, setFound] = useAnswer<number[]>("found", () => []);
  const [wrong, setWrong] = useFlash<number>();
  useEffect(() => onProgress(found.length / diffs.length), [found.length, diffs.length, onProgress]);
  useSendWhen(found.length === diffs.length, found, disabled, onDone);
  function tap(i: number) {
    if (disabled || found.includes(i)) return;
    if (diffs.includes(i)) {
      cue("right");
      setFound((f) => [...f, i]);
    } else {
      cue("wrong");
      setWrong(i);
    }
  }
  const board = (pics: string[], side: string) => (
    <div className="grid gap-0.5 rounded-lg bg-[#F5ECD8] p-1" style={{ gridTemplateColumns: `repeat(${p.n}, minmax(0, 1fr))` }} data-spot={side}>
      {pics.map((x, i) => (
        <button key={i} type="button" disabled={disabled} onClick={() => tap(i)} aria-label={`${side} picture, square ${i + 1}`} className={`${square} text-xl short:text-base ${p.n >= 6 ? "h-9 w-9 short:h-7 short:w-7" : "h-10 w-10 short:h-8 short:w-8"} ${found.includes(i) ? "ring-2 ring-[#1E9E62] bg-[#3DD68C]/40" : wrong === i ? "bg-danger/60" : ""}`}>
          {x}
        </button>
      ))}
    </div>
  );
  return (
    <div className="flex w-full flex-col items-center gap-2">
      <p className="text-center text-sm font-bold text-muted" role="status">
        {found.length === diffs.length ? "All found!" : `Find ${diffs.length} differences: ${found.length} found`}
      </p>
      <div className="flex flex-col items-center gap-2 short:flex-row short:gap-4">
        {board(p.left, "Left")}
        {board(p.right, "Right")}
      </div>
    </div>
  );
}

/** The Scales (from the Djinn's Wager, owner, 24 Dec 2026): tap stones onto the pan until it weighs what the idol does. */
export function ScalesPlay({ p, disabled, onDone, onProgress }: Done & { p: ScalesPuzzle }) {
  const [pan, setPan] = useAnswer<number[]>("pan", () => []);
  const total = pan.reduce((s, i) => s + p.stones[i], 0);
  useEffect(() => onProgress(Math.min(1, total / p.target)), [total, p.target, onProgress]);
  useSendWhen(total === p.target && pan.length > 0, pan, disabled, onDone);
  const heavy = total > p.target;
  return (
    <div className="flex w-full flex-col items-center gap-3 short:flex-row short:justify-center short:gap-6" data-scales="">
      <div className="flex flex-col items-center gap-1">
        <p className="text-sm font-bold text-muted">The idol weighs</p>
        <p className="font-display text-5xl font-extrabold text-gold short:text-4xl">⚖️ {p.target}</p>
        <p className={`text-lg font-extrabold ${total === p.target ? "text-[#3DD68C]" : heavy ? "text-danger-text" : "text-paper"}`} role="status">
          Your pan: {total} {total === p.target ? "✓ balanced!" : heavy ? "(too heavy: take one off)" : ""}
        </p>
      </div>
      <div className="grid grid-cols-4 gap-2">
        {p.stones.map((w, i) => {
          const on = pan.includes(i);
          return (
            <button
              key={i}
              type="button"
              disabled={disabled}
              onClick={() => setPan((s) => (on ? s.filter((x) => x !== i) : [...s, i]))}
              aria-pressed={on}
              aria-label={`Stone of ${w}`}
              className={`grid h-16 w-16 place-items-center rounded-full font-mono text-xl font-extrabold ring-2 short:h-12 short:w-12 short:text-base ${on ? "bg-gold text-ink ring-gold" : "bg-[#8A8A8A] text-paper ring-[#5A5A5A]"}`}
            >
              {w}
            </button>
          );
        })}
      </div>
    </div>
  );
}

/** The Cursed Floor (from the Djinn's Wager): from the bottom row to the top, only on numbers `k` divides evenly. */
export function FloorPlay({ p, disabled, onDone, onProgress }: Done & { p: FloorPuzzle }) {
  const [path, setPath] = useAnswer<number[]>("path", () => []);
  const [crack, setCrack] = useFlash<number>();
  const [note, setNote] = useState<string | null>(null);
  const last = path[path.length - 1];
  const done = path.length > 0 && Math.floor(last / p.n) === 0;
  useEffect(() => onProgress(path.length ? (p.n - 1 - Math.min(...path.map((i) => Math.floor(i / p.n)))) / (p.n - 1) : 0), [path, p.n, onProgress]);
  useSendWhen(done, path, disabled, onDone);
  function tap(i: number) {
    if (disabled || done) return;
    const r = Math.floor(i / p.n), c = i % p.n;
    if (path.length === 0 && r !== p.n - 1) return setNote("Start on the bottom row");
    if (path.length) {
      const lr = Math.floor(last / p.n), lc = last % p.n;
      if (Math.abs(lr - r) + Math.abs(lc - c) !== 1 || path.includes(i)) return setNote("Step to a tile next to your last one");
    }
    if (p.cells[i] % p.k) {
      // A cursed tile: the floor gives way, back to the start
      cue("wrong");
      setCrack(i);
      setPath([]);
      setNote(`${p.cells[i]} isn't in the ${p.k} times table: the floor cracked! Start again.`);
      return;
    }
    setNote(null);
    setPath((s) => [...s, i]);
  }
  return (
    <div className="flex w-full flex-col items-center gap-2 short:flex-row short:items-center short:justify-center short:gap-5" data-floor="">
      <div className="flex flex-col items-center gap-1 short:max-w-56">
        <p className="text-center font-display text-lg font-extrabold text-gold">Safe: numbers {p.k} divides evenly</p>
        <p className="min-h-5 text-center text-sm font-bold text-muted" role="status">
          {done ? "Across!" : note ?? (path.length ? "Up, left or right, to the top row" : "Step onto a safe tile in the bottom row")}
        </p>
      </div>
      <div className="grid gap-1" style={{ gridTemplateColumns: `repeat(${p.n}, minmax(0, 1fr))` }}>
        {p.cells.map((v, i) => (
          <button
            key={i}
            type="button"
            disabled={disabled}
            onClick={() => tap(i)}
            aria-label={`Tile ${v}`}
            className={`${square} font-mono text-lg ${p.n >= 6 ? "h-11 w-11 short:h-8 short:w-8 short:text-sm" : "h-12 w-12 short:h-9 short:w-9 short:text-base"} ${
              crack === i ? "bg-danger text-paper" : i === last ? "bg-gold text-ink" : path.includes(i) ? "bg-[#3DD68C] text-ink" : "bg-[#6B5A44] text-[#F5ECD8]"
            }`}
          >
            {v}
          </button>
        ))}
      </div>
    </div>
  );
}
