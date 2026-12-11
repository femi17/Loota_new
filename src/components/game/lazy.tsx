"use client";

import dynamic from "next/dynamic";
import { loadPuzzles } from "./puzzles/lazy";

/**
 * Parts of the game nobody sees in their first seconds, kept out of the first load so the map shows sooner on a slow
 * phone connection (owner, 11 Dec 2026: "Is loota built to be fast?"): the key's place in 3D (with its walls and
 * routes), the Djinn's panel and the puzzle boards. They download in the background once the map is drawn.
 */
const loadQuarter = () => import("./QuarterScene");
const loadDjinn = () => import("./DjinnPanel");

export const QuarterScene = dynamic(() => loadQuarter().then((m) => m.QuarterScene), { ssr: false });
export const DjinnPanel = dynamic(() => loadDjinn().then((m) => m.DjinnPanel), { ssr: false });

/** The page waits for this before fetching the Facebook pixel's code, so it doesn't slow the map down. */
export const MAP_READY_EVENT = "loota:map-ready";

let preloaded = false;

/** Called once the map is first drawn: tells the pixel it may load, then fetches the held-back parts. */
export function preloadGameExtras() {
  if (preloaded) return;
  preloaded = true;
  window.dispatchEvent(new Event(MAP_READY_EVENT));
  const fetchAll = () => {
    void loadPuzzles().catch(() => undefined);
    void loadQuarter().catch(() => undefined);
    void loadDjinn().catch(() => undefined);
  };
  if ("requestIdleCallback" in window) window.requestIdleCallback(fetchAll, { timeout: 3000 });
  else setTimeout(fetchAll, 1000);
}
