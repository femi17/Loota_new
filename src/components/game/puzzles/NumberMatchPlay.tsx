"use client";

import { useEffect, useRef, useState } from "react";
import { makes, type NumberMatchPuzzle } from "@/game/puzzles/numbermatch";
import { useAnswer } from "./mirror";

type Done = { disabled: boolean; onDone: (a: unknown) => void; onProgress: (share: number) => void };

/**
 * Number Match (owner, 25 Dec 2026): the target on top, the grid below. Tap two numbers that make it, added or one
 * taken from the other; right, and the next target comes; wrong, and both let go. Sent when the last target is made.
 */
export function NumberMatchPlay({ p, disabled, onDone, onProgress }: Done & { p: NumberMatchPuzzle }) {
  const [pairs, setPairs] = useAnswer<[number, number][]>("pairs", () => []);
  const [picked, setPicked] = useState<number | null>(null);
  const [wrong, setWrong] = useState<[number, number] | null>(null);
  const [flash, setFlash] = useState<[number, number] | null>(null);
  const sent = useRef(0);
  const at = pairs.length; // the target now
  const target = p.targets[at];

  useEffect(() => onProgress(Math.min(1, pairs.length / p.targets.length)), [pairs.length, p.targets.length, onProgress]);
  useEffect(() => {
    if (!disabled && pairs.length >= p.targets.length && sent.current !== pairs.length) {
      sent.current = pairs.length;
      onDone(pairs);
    }
  }, [pairs, p.targets.length, disabled, onDone]);
  useEffect(() => {
    if (!wrong) return;
    const t = window.setTimeout(() => setWrong(null), 600);
    return () => window.clearTimeout(t);
  }, [wrong]);
  useEffect(() => {
    if (!flash) return;
    const t = window.setTimeout(() => setFlash(null), 700);
    return () => window.clearTimeout(t);
  }, [flash]);

  function tap(i: number) {
    if (disabled || target === undefined) return;
    if (picked === null) {
      setPicked(i);
      return;
    }
    if (picked === i) {
      setPicked(null); // let go
      return;
    }
    const pair: [number, number] = [picked, i];
    setPicked(null);
    if (makes(p.numbers[picked], p.numbers[i], target)) {
      setPairs((ps) => [...ps, pair]);
      setFlash(pair);
    } else {
      setWrong(pair);
    }
  }

  const sum = (a: number, b: number, t: number) => (a + b === t ? `${a} + ${b}` : `${Math.max(a, b)} − ${Math.min(a, b)}`);

  return (
    <div className="flex flex-col gap-2.5 short:w-full short:flex-row short:items-start short:gap-3">
      <div className="flex flex-col items-center gap-1.5 short:min-w-0 short:flex-1">
        <p className="text-center text-xs font-bold uppercase tracking-wide text-muted">
          Target {Math.min(at + 1, p.targets.length)} of {p.targets.length}
        </p>
        <p className="font-display text-4xl font-extrabold text-gold" aria-live="polite">
          {target ?? "✓"}
        </p>
        <p className="min-h-5 text-center text-sm font-bold text-muted" role="status">
          {wrong
            ? `${p.numbers[wrong[0]]} and ${p.numbers[wrong[1]]} don't make ${target}`
            : target === undefined
              ? "All made!"
              : picked === null
                ? "Tap two numbers that add up to it, or take one from the other"
                : `${p.numbers[picked]} and…?`}
        </p>
        {pairs.length > 0 && (
          <div className="flex flex-wrap justify-center gap-1.5">
            {pairs.map(([a, b], k) => (
              <span key={k} className="rounded-md bg-ink px-2 py-0.5 text-xs font-bold text-[#3DD68C] ring-1 ring-line">
                {sum(p.numbers[a], p.numbers[b], p.targets[k])} = {p.targets[k]} ✓
              </span>
            ))}
          </div>
        )}
      </div>
      <div className="mx-auto grid w-full max-w-xs gap-1.5 short:flex-1" style={{ gridTemplateColumns: `repeat(${p.n}, minmax(0, 1fr))` }}>
        {p.numbers.map((v, i) => {
          const isPicked = picked === i;
          const isWrong = !!wrong && wrong.includes(i);
          const isFlash = !!flash && flash.includes(i);
          return (
            <button
              key={i}
              type="button"
              disabled={disabled}
              aria-pressed={isPicked}
              aria-label={`Number ${v}`}
              onClick={() => tap(i)}
              className={`grid aspect-square place-items-center rounded-xl font-mono text-2xl font-extrabold ring-2 transition-colors ${
                isFlash
                  ? "bg-[#3DD68C] text-ink ring-[#3DD68C]"
                  : isWrong
                    ? "bg-danger text-paper ring-danger"
                    : isPicked
                      ? "bg-gold text-ink ring-gold"
                      : "bg-[#F5ECD8] text-[#3A2410] ring-transparent"
              }`}
            >
              {v}
            </button>
          );
        })}
      </div>
    </div>
  );
}
