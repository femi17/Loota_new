"use client";

import { useEffect, useState } from "react";
import type { TypedItem } from "@/game/puzzles/names";

/**
 * One question of a typed puzzle (owner, 26 Dec 2026: Anagrams, Capital Cities, Read the Clock, Memory Test…): the
 * question, and what it shows big: the letters or the code, a clock face, a pyramid or grid of numbers, or (Memory Test)
 * things shown for a few seconds before the question appears. Keyed by the question, so each starts fresh.
 */
export function TypedShow({ item, given = [], typed = "", onType, disabled = false }: { item: TypedItem; given?: (string | number | null)[]; typed?: string; onType?: (next: string) => void; disabled?: boolean }) {
  const peek = item.memo?.length ? Math.max(1, item.peek ?? 6) : 0;
  const [left, setLeft] = useState(peek);
  useEffect(() => {
    if (!peek) return;
    const t = setInterval(() => setLeft((s) => (s > 0 ? s - 1 : 0)), 1000);
    return () => clearInterval(t);
  }, [peek]);
  const remembering = peek > 0 && left > 0;

  return (
    <div className="flex w-full flex-col items-center gap-3 short:flex-row short:justify-center short:gap-4" data-typed="">
      {item.memo?.length ? (
        remembering ? (
          <div className="flex flex-col items-center gap-2" data-memo="">
            <p className="font-display text-lg font-extrabold text-gold short:text-sm">Remember these! {left}s</p>
            <div className="flex flex-wrap justify-center gap-2">
              {item.memo.map((m, k) => (
                <span key={k} className="rounded-xl bg-[#F5ECD8] px-3 py-2 text-lg font-extrabold text-[#3A2410] short:px-2 short:py-1 short:text-sm">
                  {m}
                </span>
              ))}
            </div>
          </div>
        ) : (
          <p className="text-4xl short:text-2xl" aria-hidden="true">🙈</p>
        )
      ) : null}
      {item.big && (
        <p
          className={`max-w-full whitespace-pre-wrap break-words text-center font-extrabold text-gold ${item.mono ? "font-mono" : "font-display"} ${
            item.big.includes("\n") ? "text-2xl leading-tight short:text-lg" : item.big.length > 24 ? "text-2xl short:text-lg" : "text-4xl tracking-wide short:text-2xl"
          }`}
          data-big=""
        >
          {item.big}
        </p>
      )}
      {item.clock && <ClockFace h={item.clock[0]} m={item.clock[1]} />}
      {item.cross && <CrossGrid cross={item.cross} given={given} typed={typed} />}
      {item.rows && <NumberRows rows={item.rows} pyramid={item.shape === "pyramid"} />}
      {!remembering && (
        <div className="flex min-w-0 flex-col items-center gap-2">
          <p className="text-center text-xl font-bold leading-snug short:text-base short:leading-snug" data-question="">
            {item.clue}
          </p>
          {item.chips?.length ? <Chips chips={item.chips} typed={typed} onType={onType} disabled={disabled} /> : null}
          {item.memo === undefined && item.big && item.chips === undefined && item.cross === undefined && given.some((g) => g !== null) && /Word \d+ of/.test(item.clue) && (
            // Name the Characteristics: the words already right
            <p className="text-center text-sm font-bold text-[#3DD68C]" data-traits-done="">
              ✓ {given.filter((g) => g !== null).join(" · ")}
            </p>
          )}
        </div>
      )}
    </div>
  );
}

/** Scrambled Sentences: tap a word to add it to the answer; ⌫ takes the last one back. A word already used is greyed. */
function Chips({ chips, typed, onType, disabled }: { chips: string[]; typed: string; onType?: (next: string) => void; disabled: boolean }) {
  const used = typed.trim() ? typed.trim().split(/\s+/) : [];
  // Which chips are used: each typed word takes the first unused chip that matches it
  const taken = new Set<number>();
  for (const w of used) {
    const k = chips.findIndex((c, i) => !taken.has(i) && c.toLowerCase() === w.toLowerCase());
    if (k >= 0) taken.add(k);
  }
  return (
    <div className="flex flex-wrap justify-center gap-1.5" data-chips="">
      {chips.map((c, k) => (
        <button
          key={k}
          type="button"
          disabled={disabled || !onType || taken.has(k)}
          onClick={() => onType?.(`${used.join(" ")}${used.length ? " " : ""}${c}`)}
          className="rounded-lg bg-[#F5ECD8] px-2.5 py-1.5 text-base font-extrabold text-[#3A2410] active:scale-95 disabled:opacity-30 short:py-1 short:text-sm"
          data-chip={k}
        >
          {c}
        </button>
      ))}
      <button type="button" disabled={disabled || !onType || !used.length} onClick={() => onType?.(used.slice(0, -1).join(" "))} className="rounded-lg bg-ink px-2.5 py-1.5 text-base font-extrabold text-paper ring-1 ring-line disabled:opacity-30 short:py-1 short:text-sm" aria-label="Take the last word back">
        ⌫
      </button>
    </div>
  );
}

/** Mini Crossword: the grid, the words already right filled in, the one asked now in gold with what's being typed. */
function CrossGrid({ cross, given, typed }: { cross: NonNullable<TypedItem["cross"]>; given: (string | number | null)[]; typed: string }) {
  const cells = new Map<string, { ch: string; n?: number; now: boolean }>();
  cross.words.forEach((w, k) => {
    const word = typeof given[k] === "string" ? String(given[k]).toUpperCase().replace(/[^A-Z]/g, "") : k === cross.at ? typed.toUpperCase().replace(/[^A-Z]/g, "") : "";
    for (let i = 0; i < w.len; i++) {
      const key = `${w.r + (w.down ? i : 0)},${w.c + (w.down ? 0 : i)}`;
      const had = cells.get(key);
      cells.set(key, { ch: word[i] || had?.ch || "", n: i === 0 ? w.n : had?.n, now: (had?.now ?? false) || k === cross.at });
    }
  });
  return (
    <div className="grid shrink-0 gap-0.5" style={{ gridTemplateColumns: `repeat(${cross.w}, minmax(0, 1fr))` }} data-cross="">
      {Array.from({ length: cross.h * cross.w }, (_, i) => {
        const cell = cells.get(`${Math.floor(i / cross.w)},${i % cross.w}`);
        return cell ? (
          <span key={i} className={`relative flex h-9 w-9 items-center justify-center rounded-sm font-mono text-lg font-extrabold short:h-6 short:w-6 short:text-sm ${cell.now ? "bg-gold text-ink" : "bg-[#F5ECD8] text-[#3A2410]"}`}>
            {cell.n && <span className="absolute left-0.5 top-0 text-[9px] leading-none short:text-[7px]">{cell.n}</span>}
            {cell.ch}
          </span>
        ) : (
          <span key={i} className="h-9 w-9 short:h-6 short:w-6" />
        );
      })}
    </div>
  );
}

/** A clock face with its two hands (Read the Clock). */
function ClockFace({ h, m }: { h: number; m: number }) {
  const hour = ((h % 12) + m / 60) * 30;
  const minute = m * 6;
  const at = (deg: number, r: number) => [50 + r * Math.sin((deg * Math.PI) / 180), 50 - r * Math.cos((deg * Math.PI) / 180)];
  return (
    <svg viewBox="0 0 100 100" className="h-40 w-40 shrink-0 short:h-24 short:w-24" role="img" aria-label="A clock face" data-clock="">
      <circle cx="50" cy="50" r="47" fill="#F5ECD8" stroke="#3A2410" strokeWidth="3" />
      {Array.from({ length: 60 }, (_, k) => {
        const [x1, y1] = at(k * 6, k % 5 ? 43 : 39);
        const [x2, y2] = at(k * 6, 45);
        return <line key={k} x1={x1} y1={y1} x2={x2} y2={y2} stroke="#3A2410" strokeWidth={k % 5 ? 0.6 : 1.8} />;
      })}
      {Array.from({ length: 12 }, (_, k) => {
        const [x, y] = at((k + 1) * 30, 32);
        return (
          <text key={k} x={x} y={y + 3.5} textAnchor="middle" fontSize="10" fontWeight="800" fill="#3A2410">
            {k + 1}
          </text>
        );
      })}
      <line x1="50" y1="50" x2={at(hour, 22)[0]} y2={at(hour, 22)[1]} stroke="#3A2410" strokeWidth="4" strokeLinecap="round" />
      <line x1="50" y1="50" x2={at(minute, 36)[0]} y2={at(minute, 36)[1]} stroke="#B8860B" strokeWidth="2.5" strokeLinecap="round" />
      <circle cx="50" cy="50" r="3" fill="#3A2410" />
    </svg>
  );
}

/** Missing Number: a pyramid of blocks (top row first) or a grid of rows, the gap a gold "?". */
function NumberRows({ rows, pyramid }: { rows: (number | null)[][]; pyramid: boolean }) {
  return (
    <div className="flex flex-col items-center gap-1.5 short:gap-1" data-rows="">
      {rows.map((row, r) => (
        <div key={r} className="flex gap-1.5 short:gap-1">
          {row.map((v, c) => (
            <span
              key={c}
              className={`flex h-12 items-center justify-center rounded-lg font-mono text-xl font-extrabold short:h-8 short:text-base ${pyramid ? "w-14 short:w-10" : "w-16 short:w-12"} ${
                v === null ? "bg-gold text-ink" : "bg-[#F5ECD8] text-[#3A2410]"
              }`}
            >
              {v === null ? "?" : v}
            </span>
          ))}
        </div>
      ))}
    </div>
  );
}
