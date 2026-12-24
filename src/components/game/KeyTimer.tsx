"use client";

import { useEffect, useState } from "react";
import { currentKeySeconds, keyTime, type KeyTime } from "@/game/hunt";

/**
 * The key a hunter is on now, ticking beside their keys on the game's leaderboard, as on the broadcast (owner, 24 Dec
 * 2026: "we should not display all the timer for the keys on the leaderboard. Lets do it like the broadcast, you show the
 * timer icon, then the time… h:m:s"). Nothing once they've found every key.
 */
export function KeyTimer({ t }: { t: KeyTime | undefined }) {
  const [now, setNow] = useState(() => Date.now());
  const live = !!t && !t.done;
  useEffect(() => {
    if (!live) return;
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [live]);
  const s = currentKeySeconds(t, now);
  if (s == null || !t) return null;
  return (
    <span className="shrink-0 font-mono text-xs font-normal tabular-nums text-muted" data-key-live="" title={`On key ${t.times.length + 1} for ${keyTime(s)}`}>
      ⏱ {keyTime(s)}
    </span>
  );
}
