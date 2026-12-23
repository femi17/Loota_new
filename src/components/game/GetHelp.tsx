"use client";

import { useState } from "react";

/**
 * "Get help" at the top of the ? drawer, in a hunt and in free roam (owner, 23 Dec 2026: "just the get help button. the
 * issue should be sent to the support@playloota.com"). The player writes what went wrong; the server adds who they are,
 * the hunt and key, where they are and their phone, and emails support (POST /api/help), who replies to their email.
 */
export function GetHelp({ inHunt }: { inHunt: boolean }) {
  const [open, setOpen] = useState(false);
  const [message, setMessage] = useState("");
  const [stuck, setStuck] = useState(false);
  const [state, setState] = useState<"idle" | "sending" | "sent">("idle");
  const [error, setError] = useState<string | null>(null);

  async function send() {
    if (state === "sending") return;
    if (message.trim().length < 3) {
      setError("Tell us a little about what went wrong.");
      return;
    }
    setState("sending");
    setError(null);
    const res = await fetch("/api/help", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ message, stuck: inHunt && stuck, screen: `${window.innerWidth}×${window.innerHeight}` }),
    }).catch(() => null);
    const j = (await res?.json().catch(() => null)) as { ok?: boolean; error?: string } | null;
    if (res?.ok && j?.ok) {
      setState("sent");
      setMessage("");
      setStuck(false);
    } else {
      setState("idle");
      setError(j?.error ?? "Couldn't send it. Check your connection and try again.");
    }
  }

  if (state === "sent")
    return (
      <div data-help-sent className="rounded-xl bg-[#1E9E62]/15 p-3 ring-1 ring-[#1E9E62]/60" role="status">
        <p className="font-bold">✓ Sent. Thank you.</p>
        <p className="text-muted">We&apos;ll reply to your email address as soon as we can.</p>
        <button type="button" onClick={() => setState("idle")} className="mt-1 text-sm font-bold text-gold">
          Send another
        </button>
      </div>
    );

  if (!open)
    return (
      <button
        type="button"
        data-get-help
        onClick={() => setOpen(true)}
        className="flex items-center gap-3 rounded-xl bg-ink-2 p-2.5 text-left ring-1 ring-gold/70"
      >
        <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-ink text-lg" aria-hidden="true">
          🆘
        </span>
        <span>
          <b className="text-gold">Get help</b>
          <span className="block text-muted">Something wrong or stuck? Tell us.</span>
        </span>
      </button>
    );

  return (
    <form
      data-help-form
      className="flex flex-col gap-2 rounded-xl bg-ink-2 p-3 ring-1 ring-gold/70"
      onSubmit={(e) => {
        e.preventDefault();
        void send();
      }}
    >
      <div className="flex items-center justify-between">
        <b className="text-gold">🆘 Get help</b>
        <button type="button" aria-label="Close" onClick={() => setOpen(false)} className="text-muted">
          ✕
        </button>
      </div>
      <label className="flex flex-col gap-1">
        <span className="text-muted">What happened?</span>
        <textarea
          name="message"
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          maxLength={2000}
          rows={4}
          autoFocus
          placeholder="e.g. The chest at the key won't open"
          className="rounded-lg bg-ink px-3 py-2 text-paper placeholder:text-muted/70"
        />
      </label>
      {inHunt && (
        <label className="flex items-center gap-2">
          <input type="checkbox" name="stuck" checked={stuck} onChange={(e) => setStuck(e.target.checked)} className="size-4 accent-[#F4B41A]" />
          <span>I&apos;m stuck in the hunt right now</span>
        </label>
      )}
      <p className="text-xs text-muted">We see your name, {inHunt ? "your hunt and key, " : ""}where you are on the map and your phone, so no need to explain those. We reply to your email.</p>
      {error && (
        <p role="alert" className="text-sm text-danger-text">
          {error}
        </p>
      )}
      <button type="submit" disabled={state === "sending"} className="rounded-lg bg-gold px-4 py-2 font-bold text-ink disabled:opacity-60">
        {state === "sending" ? "Sending…" : "Send"}
      </button>
    </form>
  );
}
