"use client";

import { useEffect } from "react";

/** Where typing is meant to happen (answers, chat, search): copying and pasting there stays as it is. */
const typing = (t: EventTarget | null) => {
  const el = t as HTMLElement | null;
  return !!el && (el.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName));
};

/**
 * No right-click and no copying on the map (owner, 26 Dec 2026: "disbale right-click or copying questions"), so a
 * riddle, a chapter or a puzzle can't be lifted off the page into an AI. Text can't be selected (not by a long press
 * either), the right-click and long-press menus don't open (no "Search with Google Lens" on a picture), and copy, cut,
 * select-all, save, print and view-source keys do nothing. Answer boxes and the chat work as before. With
 * FullscreenGuard, this stops the easy ways; it can't stop someone who knows the browser's developer tools.
 */
export function NoCopy() {
  useEffect(() => {
    const root = document.documentElement;
    root.classList.add("loota-nocopy");
    const block = (e: Event) => {
      if (!typing(e.target)) e.preventDefault();
    };
    const keys = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      const mod = e.ctrlKey || e.metaKey;
      // Developer tools and view source (a deterrent: the browser's menu still has them)
      if (e.key === "F12" || (mod && e.shiftKey && (k === "i" || k === "j" || k === "c")) || (mod && k === "u")) {
        e.preventDefault();
        return;
      }
      if (typing(e.target)) return;
      if (mod && (k === "c" || k === "x" || k === "a" || k === "s" || k === "p")) e.preventDefault();
    };
    document.addEventListener("contextmenu", block, { capture: true });
    document.addEventListener("copy", block, { capture: true });
    document.addEventListener("cut", block, { capture: true });
    document.addEventListener("selectstart", block, { capture: true });
    document.addEventListener("dragstart", block, { capture: true });
    document.addEventListener("keydown", keys, { capture: true });
    return () => {
      root.classList.remove("loota-nocopy");
      document.removeEventListener("contextmenu", block, { capture: true });
      document.removeEventListener("copy", block, { capture: true });
      document.removeEventListener("cut", block, { capture: true });
      document.removeEventListener("selectstart", block, { capture: true });
      document.removeEventListener("dragstart", block, { capture: true });
      document.removeEventListener("keydown", keys, { capture: true });
    };
  }, []);
  return null;
}
