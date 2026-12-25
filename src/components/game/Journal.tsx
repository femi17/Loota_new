"use client";

import { useState } from "react";
import type { Place } from "@/game/places";

/**
 * The Journal (owner, 25 Dec 2026: "When a hunter gets a key location and is thrown out, we should be able to buy a
 * journal, where each address can be stored… users won't have to keep typing the address again when going back to the
 * place, they can easily just map it out"). Bought once (50 coins, kept: profiles.journal, buy_journal). Every place the
 * hunter sets off to with Directions is kept here, on this phone only: never sent to the server, so no other player and
 * no broadcast ever sees it.
 */
export const JOURNAL_PRICE = 50;
const MAX_PLACES = 30;

type Saved = Place & { at: number };

const keyOf = (playerId: string) => `loota:journal:${playerId}`;

export function readJournal(playerId: string): Saved[] {
  try {
    const list = JSON.parse(localStorage.getItem(keyOf(playerId)) ?? "[]") as Saved[];
    return Array.isArray(list) ? list.filter((p) => p && typeof p.name === "string" && Number.isFinite(p.lng) && Number.isFinite(p.lat)) : [];
  } catch {
    return [];
  }
}

/** Keep a place (the newest first; the same place again moves to the top). */
export function addToJournal(playerId: string, place: Place) {
  try {
    const same = (p: Saved) => p.name === place.name || (Math.abs(p.lng - place.lng) < 0.0002 && Math.abs(p.lat - place.lat) < 0.0002);
    const list = [{ name: place.name, detail: place.detail ?? "", lng: place.lng, lat: place.lat, at: Date.now() }, ...readJournal(playerId).filter((p) => !same(p))];
    localStorage.setItem(keyOf(playerId), JSON.stringify(list.slice(0, MAX_PLACES)));
  } catch {
    // private browsing or storage full: nothing kept
  }
}

function forget(playerId: string, place: Saved) {
  try {
    localStorage.setItem(keyOf(playerId), JSON.stringify(readJournal(playerId).filter((p) => p.at !== place.at)));
  } catch {
    // nothing to do
  }
}

/** In the Directions drawer: the places kept, one tap to go; or the offer to buy the Journal. */
export function JournalBlock({ playerId, owned, coins, onBuy, onPick }: { playerId: string; owned: boolean; coins: number; onBuy: () => Promise<string>; onPick: (place: Place) => void }) {
  const [places, setPlaces] = useState<Saved[]>(() => (owned ? readJournal(playerId) : []));
  const [note, setNote] = useState<string | null>(null);
  const [buying, setBuying] = useState(false);

  if (!owned)
    return (
      <div className="mb-3 flex items-center gap-3 rounded-2xl bg-ink-2 p-3 ring-1 ring-gold/50" data-journal="offer">
        <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-gold/15 text-xl" aria-hidden="true">📓</span>
        <div className="min-w-0 flex-1">
          <p className="font-bold leading-tight">Journal</p>
          <p className="text-xs text-muted">Keeps every place you go to with Directions, so after being thrown out you tap it and go back. Only on this phone: nobody else sees it.</p>
          {note && <p className="mt-1 text-xs font-bold text-gold">{note}</p>}
        </div>
        <button
          type="button"
          disabled={buying || coins < JOURNAL_PRICE}
          onClick={async () => {
            setBuying(true);
            setNote(await onBuy());
            setBuying(false);
          }}
          className="h-10 shrink-0 rounded-xl bg-gold px-3 text-sm font-bold text-ink disabled:opacity-50"
          data-journal-buy
        >
          Buy · {JOURNAL_PRICE}
        </button>
      </div>
    );

  return (
    <div className="mb-3 rounded-2xl bg-ink-2 p-3" data-journal={places.length}>
      <p className="mb-1.5 text-sm font-bold">📓 Your journal</p>
      {places.length === 0 ? (
        <p className="text-xs text-muted">Empty for now. Every place you go to with Directions is kept here, on this phone only.</p>
      ) : (
        <ul className="flex max-h-56 flex-col gap-1.5 overflow-y-auto">
          {places.map((p) => (
            <li key={p.at} className="flex items-center gap-2">
              <button type="button" onClick={() => onPick(p)} className="flex min-w-0 flex-1 flex-col rounded-xl bg-ink px-3 py-2 text-left active:scale-[0.98]" data-journal-place>
                <span className="truncate text-sm font-bold text-paper">{p.name}</span>
                {p.detail && <span className="truncate text-xs text-muted">{p.detail}</span>}
              </button>
              <button
                type="button"
                aria-label={`Remove ${p.name} from your journal`}
                onClick={() => {
                  forget(playerId, p);
                  setPlaces(readJournal(playerId));
                }}
                className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-ink text-muted"
              >
                <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true">
                  <path d="M6 6l12 12M18 6L6 18" />
                </svg>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
