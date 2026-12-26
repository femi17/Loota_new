"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { goFullscreen, isComputer, isFullscreen, mustPlayFullscreen } from "@/lib/fullscreen";

/**
 * The game only shows in full screen (owner, 25 Dec 2026: "All device must play in fullscreen… chrome has a tool called
 * ask gemini, they can cheat with that"). Out of it (Esc, the back gesture, Gemini's panel opening beside the page), or
 * on a computer with another window in front, everything on the page is hidden, the riddle and puzzle screens too (they
 * sit outside the map), so nothing can be read or pictured: only this card, with the way back. Clocks keep running.
 */
export function FullscreenGuard() {
  const [why, setWhy] = useState<"fullscreen" | "away" | null>(null);

  useEffect(() => {
    // Asked again on every check, never settled once at the start (owner, 26 Dec 2026: back to /play?hunt=… by the
    // browser's back arrow, the game showed out of full screen and they could walk): only an iPhone is let off.
    const check = () => {
      if (!mustPlayFullscreen()) return setWhy(null);
      setWhy(!isFullscreen() ? "fullscreen" : isComputer() && !document.hasFocus() ? "away" : null);
    };
    check();
    document.addEventListener("fullscreenchange", check);
    window.addEventListener("blur", check);
    window.addEventListener("focus", check);
    window.addEventListener("pageshow", check); // back or forward to a page the browser kept
    window.addEventListener("popstate", check);
    document.addEventListener("visibilitychange", check);
    // (a panel opened beside the page doesn't always take the focus at once)
    const t = window.setInterval(check, 1000);
    return () => {
      document.removeEventListener("fullscreenchange", check);
      window.removeEventListener("blur", check);
      window.removeEventListener("focus", check);
      window.removeEventListener("pageshow", check);
      window.removeEventListener("popstate", check);
      document.removeEventListener("visibilitychange", check);
      window.clearInterval(t);
    };
  }, []);

  // Everything but this card hidden: hidden things can't be read off the page, by a person or by a browser's assistant
  useEffect(() => {
    document.documentElement.classList.toggle("loota-guard", !!why);
    return () => document.documentElement.classList.remove("loota-guard");
  }, [why]);

  if (!why) return null;
  return createPortal(
    <div id="loota-guard" role="dialog" aria-modal="true" aria-label="Play full screen" className="fixed inset-0 z-[2147483647] flex items-center justify-center bg-ink p-6 text-paper">
      <div className="flex w-full max-w-md flex-col items-center gap-4 text-center">
        <span className="text-5xl" aria-hidden="true">
          {why === "fullscreen" ? "⛶" : "👀"}
        </span>
        <h2 className="font-display text-2xl font-extrabold text-gold">{why === "fullscreen" ? "Loota plays in full screen" : "Come back to the game"}</h2>
        <p className="text-sm leading-relaxed text-paper/80">
          {why === "fullscreen"
            ? "To keep every hunt fair, the map, the story and the puzzles only show in full screen."
            : "The game hides while another window or panel is in front of it, to keep every hunt fair."}{" "}
          <b className="text-paper">{"Any clock keeps running while you're away."}</b>
        </p>
        <button
          type="button"
          onClick={() => {
            if (why === "fullscreen") void goFullscreen();
            else window.focus();
          }}
          className="h-12 rounded-xl bg-gold px-6 font-display text-base font-extrabold text-ink"
        >
          {why === "fullscreen" ? "⛶ Play full screen" : "Back to the game"}
        </button>
      </div>
    </div>,
    document.body,
  );
}
