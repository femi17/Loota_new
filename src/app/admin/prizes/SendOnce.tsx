"use client";

import { useFormStatus } from "react-dom";

/** "Send from support", off from the first tap until the answer comes back (owner, 25 Dec 2026: "should be disabled,
 * when clicked once"), so one tap sends one email. */
export function SendOnce() {
  const { pending } = useFormStatus();
  return (
    <button type="submit" disabled={pending} aria-busy={pending} className="h-11 self-start rounded-xl bg-gold px-5 font-bold text-ink disabled:opacity-60" data-send-once="">
      {pending ? "Sending…" : "Send from support"}
    </button>
  );
}
