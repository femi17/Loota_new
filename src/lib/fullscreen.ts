/**
 * Full screen and sideways on a phone (owner, 8 Nov 2026: "on mobile, when a user clicks on free roam or joins a hunt,
 * can we make the hunt/play page a landscape mode in fullscreen. That way gives users more room to see the screen and
 * move"). Browsers only allow it from a tap, so it's asked for from the tap that opens the map (the lobby's buttons) or
 * the map's own "Full screen" offer. Android's Chrome does both; an iPhone's Safari does neither (it can only be asked
 * to turn the phone).
 */
import { useSyncExternalStore } from "react";

/**
 * Switched off (owner, 20 Dec 2026): sideways full screen left too little height for a riddle's question and how to
 * solve it (the box puzzle card was cut off), and a "scroll for more" would slow players down. Upright in the browser
 * fits every card. Set true to bring back the lobby's full screen, the map's offer and its switch.
 */
export const FULLSCREEN_ON = false;

/** A phone (a touch screen whose short side is a phone's). */
export const isTouchPhone = () =>
  typeof window !== "undefined" && window.matchMedia("(pointer: coarse)").matches && Math.min(window.screen.width, window.screen.height) <= 600;

/** Whether this browser can go full screen (not an iPhone's Safari). */
export const canFullscreen = () => typeof document !== "undefined" && !!document.documentElement.requestFullscreen && document.fullscreenEnabled !== false;

export const isFullscreen = () => typeof document !== "undefined" && !!document.fullscreenElement;

/**
 * Full screen as the player's own choice (owner, 20 Dec 2026, from a test player: "return the full screen mode, but
 * make it like a toggle, so users have a choice to toggle on or off"): a switch on the map, remembered on this device.
 * Upright, never turned sideways for them (sideways cut the puzzle cards off); they can turn the phone themselves.
 * Phones only (owner, 20 Dec 2026: "only on mobile, not tablet or desktop").
 */
const CHOICE_KEY = "loota:fullscreen";
/** Whether the player switched full screen on (this device). */
export const fullscreenChosen = () => {
  try {
    return localStorage.getItem(CHOICE_KEY) === "on";
  } catch {
    return false;
  }
};
/** The switch, from a tap: on (full screen now, and again each time they go onto the map) or off. */
export async function setFullscreenChoice(on: boolean): Promise<boolean> {
  try {
    localStorage.setItem(CHOICE_KEY, on ? "on" : "off");
  } catch {}
  if (!on) {
    await leaveFullscreen();
    return false;
  }
  if (!isTouchPhone() || !canFullscreen()) return false;
  try {
    if (!document.fullscreenElement) await document.documentElement.requestFullscreen({ navigationUI: "hide" });
    return true;
  } catch {
    return false;
  }
}

/**
 * From a tap onto the map (the lobby's buttons): full screen when the player switched it on. With the old automatic
 * full screen (FULLSCREEN_ON), sideways too. True when it went full screen.
 */
export async function playFullscreen(): Promise<boolean> {
  if (!FULLSCREEN_ON) return fullscreenChosen() ? setFullscreenChoice(true) : false;
  if (!isTouchPhone() || !canFullscreen()) return false;
  try {
    if (!document.fullscreenElement) await document.documentElement.requestFullscreen({ navigationUI: "hide" });
  } catch {
    return false;
  }
  try {
    // Only allowed while full screen; not every browser can.
    await (screen.orientation as ScreenOrientation & { lock?: (o: string) => Promise<void> }).lock?.("landscape");
  } catch {
    // Left as it is: the player can turn the phone.
  }
  return true;
}

/** Back to a normal screen: no longer turned sideways, out of full screen (the lobby; the help panel's switch). */
export async function leaveFullscreen() {
  try {
    (screen.orientation as ScreenOrientation & { unlock?: () => void }).unlock?.();
  } catch {
    // Not locked, or can't be.
  }
  try {
    if (document.fullscreenElement) await document.exitFullscreen();
  } catch {
    // Already out.
  }
}

const onFullscreenChange = (fn: () => void) => {
  document.addEventListener("fullscreenchange", fn);
  return () => document.removeEventListener("fullscreenchange", fn);
};
/** Whether the page is full screen now, kept up to date. */
export const useFullscreen = () => useSyncExternalStore(onFullscreenChange, isFullscreen, () => false);
/** Whether this is a phone that can go full screen (an Android phone; not an iPhone, a tablet or a computer), for showing the switch. */
export const useCanFullscreen = () => useSyncExternalStore(noChange, () => isTouchPhone() && canFullscreen(), () => false);
/** Whether the player has full screen switched on (the switch's state), kept up to date. */
export const useFullscreenChosen = () => useSyncExternalStore(onFullscreenChange, fullscreenChosen, () => false);
const noChange = () => () => {};
