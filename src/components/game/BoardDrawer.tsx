"use client";

import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { keyTimesLine, type BoardRow, type KeyTimes } from "@/game/hunt";

/** 🏆 on the map's right: the hunt's leaderboard, in the side drawer (owner, 21 Dec 2026), fresh each time it opens. */
export function BoardDrawer({ huntId }: { huntId: string }) {
  const [supabase] = useState(() => createClient());
  const [board, setBoard] = useState<BoardRow[] | null>(null);
  const [times, setTimes] = useState<Map<string, number[]>>(new Map());
  useEffect(() => {
    let gone = false;
    const load = () => {
      void supabase.rpc("hunt_board", { p_hunt: huntId }).then(({ data }) => {
        if (!gone) setBoard((data ?? []) as BoardRow[]);
      });
      // Each key's time (owner, 23 Dec 2026), under each name
      void supabase.rpc("hunt_key_times", { p_hunt: huntId }).then(({ data }) => {
        if (!gone) setTimes(new Map(((data ?? []) as KeyTimes).map((t) => [t.name, t.times])));
      });
    };
    load();
    // A key taken while it's open: the board moves
    window.addEventListener("loota:key-news", load);
    return () => {
      gone = true;
      window.removeEventListener("loota:key-news", load);
    };
  }, [supabase, huntId]);

  if (!board) return <p className="text-sm text-muted">Loading…</p>;
  return (
    <ol className="flex flex-col gap-1 text-sm" aria-label="The leaderboard" data-board="">
      {board.length === 0 && <li className="px-2 text-muted">No hunters yet.</li>}
      {board.map((row) => (
        <li key={row.rank} className={`flex items-center gap-2 rounded-lg px-2 py-1.5 ${row.me ? "bg-ink-2 font-bold" : ""}`}>
          <span className="w-6 shrink-0 text-right text-xs text-muted">{row.rank}</span>
          <span className="flex min-w-0 flex-1 flex-col">
            <span className="truncate">{row.username}</span>
            {!!times.get(row.username)?.length && (
              <span className="truncate text-[10px] font-normal text-muted" data-key-times="">
                {keyTimesLine(times.get(row.username))}
              </span>
            )}
          </span>
          <span className="shrink-0 font-bold text-gold" aria-label={`${row.keysHeld} key${row.keysHeld === 1 ? "" : "s"}`}>
            🗝 {row.keysHeld}
          </span>
        </li>
      ))}
    </ol>
  );
}
