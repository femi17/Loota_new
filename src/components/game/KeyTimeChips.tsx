"use client";

import { useEffect, useState } from "react";
import { currentKeySeconds, keyTime, type KeyTime } from "@/game/hunt";

/**
 * A hunter's time on each key, under their name on the game's leaderboard (owner, 24 Dec 2026: "the leaderboard can list
 * all… or you find a better UI"): a small chip a key, "K1 11:30", wrapping as the keys add up, and the key they're on
 * now as a gold chip that ticks.
 */
export function KeyTimeChips({ t }: { t: KeyTime | undefined }) {
  const [now, setNow] = useState(() => Date.now());
  const live = !!t && !t.done;
  useEffect(() => {
    if (!live) return;
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [live]);
  if (!t) return null;
  const current = currentKeySeconds(t, now);
  if (!t.times.length && current == null) return null;
  return (
    <span className="mt-0.5 flex flex-wrap gap-1 font-mono text-[10px] font-normal tabular-nums leading-none" data-key-times="">
      {t.times.map((s, i) => (
        <span key={i} className="rounded-md bg-paper/10 px-1.5 py-1 text-paper/90">
          <span className="text-muted">K{i + 1}</span> {keyTime(s)}
        </span>
      ))}
      {current != null && (
        <span className="flex items-center gap-1 rounded-md px-1.5 py-1 text-gold ring-1 ring-gold/60" data-key-live="" title="On this key now">
          <span className="size-1.5 animate-pulse rounded-full bg-gold" aria-hidden="true" />K{t.times.length + 1} {keyTime(current)}
        </span>
      )}
    </span>
  );
}
