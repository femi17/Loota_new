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
 *
 * `follow` (owner, 22 Dec 2026: "When the address icon pops up… keyboard on landscape covers the whole screen, we can
 * just build the keyboard, in the modal, also do this for where keyboard input is necessary"): for search and chat
 * boxes (`data-keys="text"`): letters, numbers and space, shown in the panel only while one of its boxes has the focus,
 * like a phone's own keyboard; ⌄ puts it away, Go sends, and ⌨ opens the phone's keyboard instead for that box.
 *
 * `under` (owner, 26 Dec 2026: "The keyboard jumps when searching making me press something else. the keyboard should
 * be fixed on the search icon, so it doesn't move when the map searches for address"): the keys sit right under the
 * search box, and the results show below the keys, so results coming and going never move a key under the finger.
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

type Mode = "digits" | "letters" | "vowels" | "name" | "text";
/** The text keyboard's second page: numbers and signs. */
const NUMBER_ROWS = ["1234567890", "-/:;()&@'\""];
const ROWS = ["QWERTYUIOP", "ASDFGHJKL", "ZXCVBNM"];
const valueSetter = () => Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")?.set;

/** Types `next` into the box as if the player had: React's onChange runs with it. */
function typeInto(box: HTMLInputElement, next: string) {
  valueSetter()?.call(box, next);
  box.dispatchEvent(new Event("input", { bubbles: true }));
}

export function GameKeys({ className = "", follow = false, under = false }: { className?: string; follow?: boolean; under?: boolean }) {
  const touch = useGameKeys();
  const here = useRef<HTMLDivElement>(null);
  const [mode, setMode] = useState<Mode | null>(null);
  const [numbers, setNumbers] = useState(false); // the text keyboard on its numbers page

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
      if (follow) {
        // Only while one of the panel's boxes is being typed in (and hasn't been handed to the phone's own keyboard)
        const f = document.activeElement;
        const typing = f instanceof HTMLInputElement && root.contains(f) && !!f.dataset.keys && !f.disabled && f.inputMode === "none";
        setMode(typing ? ((f.dataset.keys as Mode) ?? "text") : null);
        if (!typing) setNumbers(false);
        return;
      }
      const t = target();
      setMode(t ? ((t.dataset.keys as Mode) ?? "letters") : null);
      // The box the keys type into shows it (its gold edge), before anything is tapped
      if (t && !(document.activeElement instanceof HTMLInputElement && root.contains(document.activeElement))) t.focus({ preventScroll: true });
    };
    look();
    const watch = new MutationObserver(look);
    watch.observe(root, { childList: true, subtree: true, attributes: true, attributeFilter: ["disabled", "data-keys"] });
    root.addEventListener("focusin", look);
    // (following the focus: gone once it leaves the boxes; a key never takes it)
    const left = () => window.setTimeout(look, 0);
    if (follow) root.addEventListener("focusout", left);
    return () => {
      watch.disconnect();
      root.removeEventListener("focusin", look);
      root.removeEventListener("focusout", left);
    };
  }, [touch]); // eslint-disable-line react-hooks/exhaustive-deps

  // Following a box in a scrolling panel: room under the keys (`room`), and the panel scrolled so the box being typed
  // in shows just above them, never under them. Its results (the box's list marked `data-keys-above`, owner, 22 Dec
  // 2026: "when the result from the search drops down, the keyboard covers the result") show between the box and the
  // keys: the panel scrolls the box up to make room, and the list is never taller than that room (`--keys-gap`, which
  // the list reads as its max height).
  const [room, setRoom] = useState(0);
  useEffect(() => {
    if (!follow || !touch || !mode || under) return;
    const keys = here.current;
    const root = scope();
    if (!keys || !root) return;
    let scroller: HTMLElement | null = null;
    for (let p = keys.parentElement; p && !scroller; p = p.parentElement) {
      const o = getComputedStyle(p).overflowY;
      if (o === "auto" || o === "scroll") scroller = p;
    }
    let frame = 0;
    let trim = 0; // what the panel itself takes off the room (its padding, a header): learnt from the first fit
    const fit = () => {
      window.cancelAnimationFrame(frame);
      frame = window.requestAnimationFrame(() => {
        const box = document.activeElement;
        if (!(box instanceof HTMLInputElement) || !root.contains(box)) return;
        const kh = keys.offsetHeight;
        const b = box.getBoundingClientRect();
        if (!scroller) {
          // (no scrolling panel: the keys follow the list, so the list takes what's left of the screen under the box)
          root.style.setProperty("--keys-gap", `${Math.max(64, Math.round(window.innerHeight - b.bottom - kh - 16))}px`);
          return;
        }
        setRoom(kh);
        const view = scroller.getBoundingClientRect();
        // Box at the top of the panel, then the list, then the keys at the bottom
        const gap = Math.max(64, Math.round(view.height - kh - b.height - 28 - trim));
        root.style.setProperty("--keys-gap", `${gap}px`);
        window.requestAnimationFrame(() => {
          const v = scroller.getBoundingClientRect();
          const bx = box.getBoundingClientRect();
          const k = keys.getBoundingClientRect();
          const list = root.querySelector<HTMLElement>("[data-keys-above]");
          const end = list ? Math.max(bx.bottom, list.getBoundingClientRect().bottom) : bx.bottom;
          const up = bx.top - v.top - 8; // how far it can scroll and still show the box
          if (bx.top < v.top || bx.bottom > k.top - 4) scroller.scrollTop += up;
          else if (end > k.top - 4) scroller.scrollTop += Math.min(end - (k.top - 4), up);
          else if (k.bottom > v.bottom) scroller.scrollTop += k.bottom - v.bottom;
          // A full list still reaching under the keys: take that much off the room (once it settles, it stays)
          window.requestAnimationFrame(() => {
            const l = list?.getBoundingClientRect();
            const over = l ? l.bottom - (keys.getBoundingClientRect().top - 4) : 0;
            if (l && over > 0.5 && l.height >= gap - 1 && gap > 64) {
              trim += Math.ceil(over);
              fit();
            }
          });
        });
      });
    };
    fit();
    // Again when results come or go, another box takes the focus, or the screen turns
    const grow = new ResizeObserver(fit);
    grow.observe(root);
    if (scroller) grow.observe(scroller);
    root.addEventListener("focusin", fit);
    return () => {
      window.cancelAnimationFrame(frame);
      grow.disconnect();
      root.removeEventListener("focusin", fit);
      root.style.removeProperty("--keys-gap");
    };
  }, [follow, touch, mode, under]);

  // Right under the box: the box goes to the top of the panel once, when the keys open or another box takes the focus,
  // so the keys sit under it and the results under them. Never moved after that: not when results come or go (owner,
  // 26 Dec 2026). (The box's scope ends with a `data-keys-room` space, so even the last box in a panel can go up.)
  useEffect(() => {
    if (!under || !touch || !mode) return;
    const keys = here.current;
    const root = scope();
    if (!keys || !root) return;
    let scroller: HTMLElement | null = null;
    for (let p = keys.parentElement; p && !scroller; p = p.parentElement) {
      const o = getComputedStyle(p).overflowY;
      if (o === "auto" || o === "scroll") scroller = p;
    }
    let frame = 0;
    const show = () => {
      window.cancelAnimationFrame(frame);
      frame = window.requestAnimationFrame(() => {
        const box = document.activeElement;
        if (!scroller || !(box instanceof HTMLInputElement) || !root.contains(box)) return;
        const v = scroller.getBoundingClientRect();
        const b = box.getBoundingClientRect();
        const up = Math.round(b.top - v.top - 8);
        if (Math.abs(up) > 2) scroller.scrollTop += up;
      });
    };
    show();
    root.addEventListener("focusin", show);
    return () => {
      window.cancelAnimationFrame(frame);
      root.removeEventListener("focusin", show);
    };
  }, [under, touch, mode]);

  // The page knows the keyboard is up (sideways, the lines it can do without step aside)
  useEffect(() => {
    const root = scope();
    if (!root) return;
    if (touch && mode) root.setAttribute("data-keys-on", "");
    else root.removeAttribute("data-keys-on");
    return () => root.removeAttribute("data-keys-on");
  }, [touch, mode]);

  if (!touch || !mode) return <div ref={here} hidden />;
  const spare = follow && room > 0 ? <div aria-hidden="true" style={{ height: room }} /> : null;

  const press = (key: string) => {
    const box = target();
    if (!box) return;
    if (document.activeElement !== box) box.focus({ preventScroll: true });
    if (key === "hide") box.blur();
    else if (key === "numbers") setNumbers((n) => !n);
    else if (key === "phone") {
      // The phone's own keyboard for this box (emoji, accents, another language): until the panel closes
      box.inputMode = "text";
      box.blur();
      window.setTimeout(() => box.focus(), 50);
    } else if (key === "enter") {
      if (box.form) box.form.requestSubmit();
      else box.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true }));
    } else if (key === "back") typeInto(box, box.value.slice(0, -1));
    else if (mode === "text") {
      if (key === " ") {
        if (box.value && !box.value.endsWith(" ")) typeInto(box, box.value + " ");
        return;
      }
      // Sentence case: a capital to begin with and after a full stop, small letters after
      const capital = !box.value.trim() || /[.?!]\s$/.test(box.value);
      typeInto(box, box.value + (/^[A-Z]$/.test(key) && !capital ? key.toLowerCase() : key));
    } else if (key === " ") {
      if (box.value && !box.value.endsWith(" ")) typeInto(box, box.value + " ");
    } else typeInto(box, box.value + (mode === "name" && box.value && !box.value.endsWith(" ") ? key.toLowerCase() : key));
  };

  // A key: acts on the press (no wait for the finger to lift) and never takes the focus from the answer box
  const key = (k: string, label: string, extra = "") => (
    <button
      key={k}
      type="button"
      tabIndex={-1}
      aria-label={{ back: "Delete", " ": "Space", hide: "Hide the keyboard", numbers: numbers ? "Letters" : "Numbers", phone: "Use the phone's keyboard", enter: "Go" }[k] ?? label}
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
    <>
    <div ref={here} className={`${under ? "relative" : "sticky bottom-0"} z-10 bg-ink/95 px-2 pb-2 pt-1.5 backdrop-blur-sm ${className}`} data-game-keys={mode} style={{ paddingBottom: "max(0.5rem, env(safe-area-inset-bottom))" }}>
      {mode === "text" ? (
        <div className="mx-auto flex max-w-3xl flex-col gap-1.5">
          {(numbers ? NUMBER_ROWS : ROWS.slice(0, 2)).map((row, r) => (
            <div key={r} className={`flex gap-1.5 ${!numbers && r === 1 ? "px-[4.5%]" : ""}`}>
              {[...row].map((ch) => key(ch, ch, `${plain} short:h-8!`))}
            </div>
          ))}
          <div className="flex gap-1.5">
            {key("numbers", numbers ? "ABC" : "123", "bg-line text-paper flex-[1.5] text-sm short:h-8!")}
            {[...(numbers ? ".,?!#+" : ROWS[2])].map((ch) => key(ch, ch, `${plain} short:h-8!`))}
            {key("back", "⌫", "bg-line text-paper flex-[1.5] short:h-8!")}
          </div>
          <div className="flex gap-1.5">
            {key("hide", "⌄", "bg-line text-paper short:h-8!")}
            {key("phone", "⌨", "bg-line text-paper text-base short:h-8!")}
            {key(",", ",", `${plain} short:h-8!`)}
            {key(" ", "space", `${plain} flex-[4] text-sm short:h-8!`)}
            {key(".", ".", `${plain} short:h-8!`)}
            {key("enter", "Go", "bg-gold text-ink flex-[1.5] text-base short:h-8!")}
          </div>
        </div>
      ) : mode === "digits" ? (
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
              {[...row].map((ch) => key(ch, ch, plain))}
              {r === 2 && back}
            </div>
          ))}
        </div>
      )}
    </div>
    {spare}
    </>
  );
}
