"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";

/**
 * Loota's own keyboard for typed answers (owner, 22 Dec 2026: on a sideways phone the phone's keyboard "takes 95%, making
 * it hard to see the question"; "Yes, do"). On a touch screen the phone's keyboard never opens on a puzzle: each answer
 * box is marked `data-keys` ("digits", "letters", "vowels" or "name") and gets `inputMode="none"` (see `useGameKeys`), and
 * this keyboard, under the question, types into it. A real keyboard still works everywhere, and a mouse-and-keyboard
 * screen never sees this.
 *
 * It types into the box that has the focus inside its scope (the closest `[data-keys-scope]`), else the first open one,
 * as if typed: the box's own onChange runs (and keeps its own limits: digits only, 5 long…).
 */

const coarse = () => typeof window !== "undefined" && window.matchMedia("(pointer: coarse)").matches;
const onCoarseChange = (fn: () => void) => {
  const m = window.matchMedia("(pointer: coarse)");
  m.addEventListener("change", fn);
  return () => m.removeEventListener("change", fn);
};

/** True on a touch screen: the answer boxes take `inputMode="none"` and the game's keyboard does the typing. */
export function useGameKeys() {
  return useSyncExternalStore(onCoarseChange, coarse, () => false);
}

type Mode = "digits" | "letters" | "vowels" | "name";
const ROWS = ["QWERTYUIOP", "ASDFGHJKL", "ZXCVBNM"];
const VOWELS = "AEIOU";
const valueSetter = () => Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")?.set;

/** Types `next` into the box as if the player had: React's onChange runs with it. */
function typeInto(box: HTMLInputElement, next: string) {
  valueSetter()?.call(box, next);
  box.dispatchEvent(new Event("input", { bubbles: true }));
}

export function GameKeys({ className = "" }: { className?: string }) {
  const touch = useGameKeys();
  const here = useRef<HTMLDivElement>(null);
  const [mode, setMode] = useState<Mode | null>(null);

  const scope = () => (here.current?.closest("[data-keys-scope]") as HTMLElement | null) ?? null;
  const boxes = () => [...(scope()?.querySelectorAll<HTMLInputElement>("input[data-keys]") ?? [])].filter((b) => !b.disabled);
  const target = () => {
    const open = boxes();
    const focused = document.activeElement;
    return open.find((b) => b === focused) ?? open.find((b) => !b.value) ?? open[0] ?? null;
  };

  // Which keys to show: those of the box it types into; none when there's no box (a puzzle you tap, or all done)
  useEffect(() => {
    if (!touch) return;
    const root = scope();
    if (!root) return;
    const look = () => {
      const t = target();
      setMode(t ? ((t.dataset.keys as Mode) ?? "letters") : null);
      // The box the keys type into shows it (its gold edge), before anything is tapped
      if (t && !(document.activeElement instanceof HTMLInputElement && root.contains(document.activeElement))) t.focus({ preventScroll: true });
    };
    look();
    const watch = new MutationObserver(look);
    watch.observe(root, { childList: true, subtree: true, attributes: true, attributeFilter: ["disabled", "data-keys"] });
    root.addEventListener("focusin", look);
    return () => {
      watch.disconnect();
      root.removeEventListener("focusin", look);
    };
  }, [touch]); // eslint-disable-line react-hooks/exhaustive-deps

  // The page knows the keyboard is up (sideways, the lines it can do without step aside)
  useEffect(() => {
    const root = scope();
    if (!root) return;
    if (touch && mode) root.setAttribute("data-keys-on", "");
    else root.removeAttribute("data-keys-on");
    return () => root.removeAttribute("data-keys-on");
  }, [touch, mode]);

  if (!touch || !mode) return <div ref={here} hidden />;

  const press = (key: string) => {
    const box = target();
    if (!box) return;
    if (document.activeElement !== box) box.focus({ preventScroll: true });
    if (key === "back") typeInto(box, box.value.slice(0, -1));
    else if (key === " ") {
      if (box.value && !box.value.endsWith(" ")) typeInto(box, box.value + " ");
    } else typeInto(box, box.value + (mode === "name" && box.value && !box.value.endsWith(" ") ? key.toLowerCase() : key));
  };

  // A key: acts on the press (no wait for the finger to lift) and never takes the focus from the answer box
  const key = (k: string, label: string, extra = "") => (
    <button
      key={k}
      type="button"
      tabIndex={-1}
      aria-label={k === "back" ? "Delete" : k === " " ? "Space" : label}
      data-key={k}
      onPointerDown={(e) => {
        e.preventDefault();
        press(k);
      }}
      onClick={(e) => {
        // A click with no press before it (a screen reader, a test): still types
        if (e.detail === 0) press(k);
      }}
      className={`flex h-11 min-w-0 flex-1 select-none items-center justify-center rounded-lg font-display text-lg font-extrabold shadow-[0_2px_0_rgba(0,0,0,0.35)] active:translate-y-px active:bg-gold active:text-ink short:h-10 short:text-base [@media(max-height:340px)]:h-9 ${extra}`}
    >
      {label}
    </button>
  );
  const plain = "bg-ink-2 text-paper ring-1 ring-line";
  const back = key("back", "⌫", "bg-line text-paper flex-[1.5]");

  return (
    <div ref={here} className={`sticky bottom-0 z-10 bg-ink/95 px-2 pb-2 pt-1.5 backdrop-blur-sm ${className}`} data-game-keys={mode} style={{ paddingBottom: "max(0.5rem, env(safe-area-inset-bottom))" }}>
      {mode === "digits" ? (
        <>
          {/* Upright: a phone's number pad. Sideways: one row. */}
          <div className="mx-auto grid max-w-sm grid-cols-3 gap-1.5 short:hidden">
            {["1", "2", "3", "4", "5", "6", "7", "8", "9", "-", "0"].map((d) => key(d, d === "-" ? "−" : d, plain))}
            {back}
          </div>
          <div className="hidden gap-1.5 short:flex">
            {["1", "2", "3", "4", "5", "6", "7", "8", "9", "0", "-"].map((d) => key(d, d === "-" ? "−" : d, plain))}
            {back}
          </div>
        </>
      ) : (
        <div className="mx-auto flex max-w-3xl flex-col gap-1.5">
          {ROWS.map((row, r) => (
            <div key={r} className={`flex gap-1.5 ${r === 1 ? "px-[4.5%]" : ""}`}>
              {r === 2 && mode === "name" && key(" ", "space", `${plain} flex-[2] text-sm`)}
              {[...row].map((ch) => key(ch, ch, mode === "vowels" && VOWELS.includes(ch) ? "bg-gold/25 text-gold ring-1 ring-gold" : plain))}
              {r === 2 && back}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
