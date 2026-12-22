"use client";

import { fillGaps, gapCount, gapLetters } from "@/game/puzzles/gaps";
import { useGameKeys } from "./GameKeys";
import { useAnswer } from "./mirror";

type Props = { p: { theme: string; words: { shown: string; clue: string; letters: number }[] }; disabled: boolean; onDone: (a: unknown) => void; onProgress: (share: number) => void };

/**
 * The word as it stands: the skeleton with the player's letters in its gaps (theirs in white, the gaps still open in
 * gold, the next one to fill underlined). Drawn over the answer box, whose own text is hidden: the box holds only the
 * letters typed into the gaps (owner, 22 Dec 2026: the player types only the missing letters).
 */
export function GapShow({ shown, typed, className = "" }: { shown: string; typed: string; className?: string }) {
  let j = 0;
  const next = typed.length;
  return (
    <span aria-hidden="true" className={`pointer-events-none whitespace-pre ${className}`} data-gap-show="">
      {[...shown].map((ch, k) => {
        if (ch !== "_") return <span key={k}>{ch}</span>;
        const at = j++;
        const t = typed[at];
        return t ? (
          <span key={k} className="text-paper">
            {t}
          </span>
        ) : (
          <span key={k} className={at === next ? "text-gold underline decoration-2 underline-offset-4" : "text-gold/60"}>
            _
          </span>
        );
      })}
    </span>
  );
}

/** Lost Vowels, all at once (a showdown): fill each word's gaps; "Check" sends the words once every gap is filled. */
export function VowelsPlay({ p, disabled, onDone, onProgress }: Props) {
  const [gaps, setGaps] = useAnswer<string[]>("gaps", () => p.words.map(() => ""));
  const keys = useGameKeys();
  const ready = p.words.map((w, i) => (gaps[i] ?? "").length === gapCount(w.shown));
  const all = ready.every(Boolean);
  return (
    <div className="flex flex-col gap-2">
      <p className="rounded-xl bg-[#F5ECD8] px-3 py-2 text-center font-display text-lg font-extrabold text-[#3A2410]">{p.theme}</p>
      {p.words.map((w, i) => (
        <label key={i} className="flex flex-col gap-1 rounded-xl bg-ink p-2.5 ring-1 ring-line">
          <span className="text-xs text-muted">{w.clue}</span>
          <span className="relative block">
            <input
              value={gaps[i] ?? ""}
              disabled={disabled}
              autoCapitalize="characters"
              inputMode={keys ? "none" : "text"}
              data-keys="vowels"
              autoComplete="off"
              spellCheck={false}
              aria-label={`Word ${i + 1}: ${w.shown.replace(/_/g, " blank ")}. Type the missing letters`}
              onChange={(e) => {
                const next = gaps.map((v, k) => (k === i ? gapLetters(e.target.value, w.shown) : v));
                setGaps(next);
                onProgress(next.filter((v, k) => v.length === gapCount(p.words[k].shown)).length / p.words.length);
              }}
              className={`h-11 w-full rounded-lg border-[1.5px] bg-ink-2 px-3 font-mono text-base text-transparent caret-transparent outline-none selection:bg-transparent ${
                ready[i] ? "border-[#1E9E62]" : "border-line focus:border-gold"
              }`}
            />
            <GapShow shown={w.shown} typed={gaps[i] ?? ""} className="absolute inset-0 flex items-center justify-center font-mono text-lg font-extrabold tracking-[0.25em] text-gold" />
          </span>
        </label>
      ))}
      <button
        type="button"
        disabled={disabled || !all}
        onClick={() => onDone(p.words.map((w, i) => fillGaps(w.shown, gaps[i] ?? "").replace(/[^A-Z]/g, "")))}
        className="h-12 rounded-xl bg-gold font-display text-base font-extrabold text-ink disabled:opacity-35"
      >
        {all ? "Check the words ✓" : "Fill every gap, then check"}
      </button>
    </div>
  );
}
