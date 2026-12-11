"use client";

import dynamic from "next/dynamic";

/**
 * The puzzle boards (sudoku, word games, chess, the maps…) are a large download that no one needs until a key, a house or
 * a showdown opens one, so they are kept out of the game's first load (owner, 11 Dec 2026: "Is loota built to be fast?").
 * GameMap fetches them in the background once the map is drawn (preloadGameExtras), so a timed puzzle never waits on
 * the network; these wrappers only download on the spot if a puzzle opens before that finished.
 */
export const loadPuzzles = () => import("./PuzzleTrial");

export const PuzzleTrial = dynamic(() => loadPuzzles().then((m) => m.PuzzleTrial), { ssr: false });
export const PuzzleBoard = dynamic(() => loadPuzzles().then((m) => m.PuzzleBoard), { ssr: false });

/** The word games' dictionary, ready before a clock starts. */
export const preloadWords = () => import("./WordPlay").then((m) => m.preloadWords());
