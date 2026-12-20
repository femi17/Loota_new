"use client";

import { useState } from "react";
import { createClient } from "@/lib/supabase/client";

/**
 * "📦 Drop now": a supply drop in this hunt straight away (owner, 20 Dec 2026), for a test hunt under way or to liven up
 * a live one. Drops also fall by themselves at random times while a published hunt is live (drop_tick, every minute).
 */
export function DropNow({ hunt }: { hunt: string }) {
  const [note, setNote] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const drop = async () => {
    setBusy(true);
    const { data, error } = await createClient().rpc("drop_now", { p_hunt: hunt });
    setBusy(false);
    const r = data as { ok: boolean; reason?: string; drop?: { place: string | null; wonder: string } } | null;
    if (error || !r) return setNote("Couldn't drop one.");
    if (r.ok && r.drop) return setNote(`Dropped near ${r.drop.place ?? "a road"}: lands in 2 minutes.`);
    setNote(
      r.reason === "waiting" ? "One is already waiting to be cracked." : r.reason === "not_live" ? "Only while the hunt is under way." : "No road spot found inside the hunt's area.",
    );
  };
  return (
    <span className="flex items-center gap-2">
      <button type="button" disabled={busy} onClick={() => void drop()} className="h-10 rounded-xl border-[1.5px] border-gold px-4 text-sm font-bold disabled:opacity-50" data-drop-now>
        📦 Drop now
      </button>
      {note && <span className="text-xs text-muted">{note}</span>}
    </span>
  );
}
