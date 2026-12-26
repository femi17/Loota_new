"use client";

import { useState } from "react";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";

export type Slot = {
  hunt: string;
  title: string;
  prize: string;
  place: number;
  review: { body: string; rating: number; status: "waiting" | "approved" | "hidden" } | null;
};

const MAX = 500;

/** One won hunt's review: stars and a few words; sent, it waits for an admin (any change waits again). */
export function ReviewForm({ slot, name }: { slot: Slot; name: string }) {
  const [supabase] = useState(createClient);
  const [rating, setRating] = useState(slot.review?.rating ?? 0);
  const [body, setBody] = useState(slot.review?.body ?? "");
  const [status, setStatus] = useState(slot.review?.status ?? null);
  const [editing, setEditing] = useState(!slot.review);
  const [sending, setSending] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const card = `/card/${slot.hunt}/${encodeURIComponent(name)}`;
  const words = body.trim();

  async function send() {
    if (sending || !rating || words.length < 10) return;
    setSending(true);
    setNote(null);
    const { data, error } = await supabase.rpc("save_winner_review", { p_hunt: slot.hunt, p_body: words, p_rating: rating });
    setSending(false);
    const r = data as { ok: boolean; reason?: string } | null;
    if (error || !r) return setNote("Couldn't send it. Check your connection and try again.");
    if (!r.ok) {
      return setNote(
        r.reason === "length" ? "Write between 10 and 500 letters." : r.reason === "rating" ? "Pick how many stars." : r.reason === "not_winner" ? "Only this hunt's winners can review it." : "Couldn't send it. Try again.",
      );
    }
    setStatus("waiting");
    setEditing(false);
  }

  return (
    <section className="flex flex-col gap-4 rounded-[22px] bg-ink-2 p-5" data-review-form={slot.hunt}>
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="font-display text-xl font-extrabold">{slot.title}</h2>
          <p className="text-sm text-muted">
            You came {slot.place === 1 ? "1st" : slot.place === 2 ? "2nd" : slot.place === 3 ? "3rd" : `${slot.place}th`} · {slot.prize}
          </p>
        </div>
        <Link href={card} className="shrink-0 rounded-lg bg-ink px-3 py-2 text-xs font-bold ring-1 ring-line hover:ring-gold/60">
          Your card
        </Link>
      </div>

      {!editing && status && (
        <div className="flex flex-col gap-2" data-review-saved={status}>
          <p className="text-gold" aria-label={`${rating} out of 5`}>
            {"★".repeat(rating)}
            <span className="text-line">{"★".repeat(5 - rating)}</span>
          </p>
          <p className="leading-relaxed">&ldquo;{words}&rdquo;</p>
          <p className="text-sm text-muted">
            {status === "approved" ? "It's on Loota's front page, with your card. Thank you!" : status === "hidden" ? "We haven't put this one on the front page." : "Thank you! We'll read it and put it on the front page with your card."}{" "}
            <button type="button" onClick={() => setEditing(true)} className="font-bold text-paper underline" data-review-edit="">
              Change it
            </button>
          </p>
        </div>
      )}

      {editing && (
        <>
          <fieldset className="flex flex-col gap-2">
            <legend className="mb-1 font-bold">How was it?</legend>
            <div className="flex gap-1.5" role="radiogroup" aria-label="Stars">
              {[1, 2, 3, 4, 5].map((n) => (
                <button
                  key={n}
                  type="button"
                  role="radio"
                  aria-checked={rating === n}
                  aria-label={`${n} star${n === 1 ? "" : "s"}`}
                  onClick={() => setRating(n)}
                  className={`flex size-12 items-center justify-center rounded-xl text-2xl ring-1 ${n <= rating ? "bg-gold/15 text-gold ring-gold" : "bg-ink text-line ring-line"}`}
                  data-star={n}
                >
                  ★
                </button>
              ))}
            </div>
          </fieldset>
          <label className="flex flex-col gap-2">
            <span className="font-bold">Your words</span>
            <textarea
              value={body}
              onChange={(e) => setBody(e.target.value.slice(0, MAX))}
              rows={5}
              maxLength={MAX}
              placeholder="What was the hunt like? The best moment, the hardest key, what you'd tell someone new…"
              className="rounded-xl bg-ink p-3 text-paper outline-none ring-1 ring-line placeholder:text-muted focus:ring-gold"
              data-review-body=""
            />
            <span className="self-end text-xs tabular-nums text-muted">
              {words.length}/{MAX}
            </span>
          </label>
          {note && (
            <p className="text-sm text-danger-text" data-review-note="">
              {note}
            </p>
          )}
          <button type="button" onClick={() => void send()} disabled={sending || !rating || words.length < 10} className="h-12 rounded-xl bg-gold px-5 font-bold text-ink disabled:opacity-50" data-review-send="">
            {sending ? "Sending…" : status ? "Send the change" : "Send my review"}
          </button>
        </>
      )}
    </section>
  );
}
