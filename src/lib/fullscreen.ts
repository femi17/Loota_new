/**
 * Full screen and sideways on a phone (owner, 8 Nov 2026: "on mobile, when a user clicks on free roam or joins a hunt,
 * can we make the hunt/play page a landscape mode in fullscreen. That way gives users more room to see the screen and
 * move"). Browsers only allow it from a tap, so it's asked for from the tap that opens the map (the lobby's buttons) or
 * the map's own "Full screen" offer. Android's Chrome does both; an iPhone's Safari does neither (it can only be asked
 * to turn the phone).
 */
import { useSyncExternalStore } from "react";

/**
 * Switched off on 20 Dec 2026 (sideways cut the riddle cards off) and back on 21 Dec 2026 (owner, on Android: "I think we
 * should auto-rotate like we have before, the icon should be removed. Now that we have the riddles in full screen mode, I
 * think it should solve the issue of the riddle been cut off"): the riddles have their own page now, laid out for a phone
 * held sideways too. Joining or playing goes full screen and sideways; the help panel's switch is the way out.
 */
export const FULLSCREEN_ON = true;

/** A phone (a touch screen whose short side is a phone's). */
export const isTouchPhone = () =>
  typeof window !== "undefined" && window.matchMedia("(pointer: coarse)").matches && Math.min(window.screen.width, window.screen.height) <= 600;

/** Whether this browser can go full screen (not an iPhone's Safari). */
export const canFullscreen = () => typeof document !== "undefined" && !!document.documentElement.requestFullscreen && document.fullscreenEnabled !== false;

export const isFullscreen = () => typeof document !== "undefined" && !!document.fullscreenElement;

/** Whether the player left full screen themselves (the help panel's switch, the lobby), not by Android's back gesture. */
let leftOnPurpose = false;
export const leftFullscreenOnPurpose = () => leftOnPurpose;
/** The map has just opened: whatever happened before (the lobby leaves full screen), it wants full screen again. */
export const wantFullscreen = () => {
  leftOnPurpose = false;
};

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
/**
 * Turned sideways and held there. Only allowed once full screen, and Android can refuse it while the screen is still
 * changing (owner, 21 Dec 2026: "When I switch out of fullscreen, I cannot go back to landscape again"), so it's tried
 * again a few times while full screen lasts.
 */
async function lockSideways() {
  const o = screen.orientation as (ScreenOrientation & { lock?: (o: string) => Promise<void> }) | undefined;
  if (!o?.lock) return;
  for (let k = 0; k < 4 && document.fullscreenElement; k++) {
    try {
      await o.lock("landscape");
      return;
    } catch {
      await wait(250 * (k + 1)); // not yet: the screen is still changing
    }
  }
}

/** From a tap onto the map (the lobby's buttons, the map's offer, the help panel's switch): full screen and sideways. True when it went full screen. */
export async function playFullscreen(): Promise<boolean> {
  if (!FULLSCREEN_ON) return false;
  if (!isTouchPhone() || !canFullscreen()) return false;
  leftOnPurpose = false;
  try {
    if (!document.fullscreenElement) await document.documentElement.requestFullscreen({ navigationUI: "hide" });
  } catch {
    return false;
  }
  await lockSideways(); // not every browser can: left as it is, the player can turn the phone
  return true;
}

// However full screen began, a phone in it is turned sideways (and held there)
if (typeof document !== "undefined") {
  document.addEventListener("fullscreenchange", () => {
    if (FULLSCREEN_ON && document.fullscreenElement && isTouchPhone()) void lockSideways();
  });
}

/** Back to a normal screen: no longer turned sideways, out of full screen (the lobby; the help panel's switch). */
export async function leaveFullscreen() {
  leftOnPurpose = true;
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
const noChange = () => () => {};

/**
 * Every device that can plays full screen (owner, 25 Dec 2026: "Now it is possible to cheat using the laptop or desktop.
 * All device must play in fullscreen… chrome has a tool called ask gemini, they can cheat with that"). Chrome's Gemini
 * opens beside the page, which takes it out of full screen: then the game hides (FullscreenGuard). Only an iPhone is let
 * off: it can't go full screen from a web page. (No "saved to a home screen" exemption any more, owner, 26 Dec 2026: "I
 * got a play page with hunt?<id> but it doesnt require me to go full screen… You need to tighten this for anti cheat".
 * Loota has no app manifest, so nothing installs as an app, and Chrome reports "display-mode: fullscreen" while a page
 * is full screen or the browser is (F11): a page that opened then was let off for the whole visit.)
 */
export const mustPlayFullscreen = () => FULLSCREEN_ON && canFullscreen();

/** A computer (a mouse, not a touch screen): there, looking away from the game (another window, Gemini's panel) hides it too. */
export const isComputer = () => typeof window !== "undefined" && window.matchMedia("(pointer: fine)").matches && !window.matchMedia("(pointer: coarse)").matches;

/** From a tap: full screen on any device (a phone also turns sideways). True when it is. */
export async function goFullscreen(): Promise<boolean> {
  if (isTouchPhone()) return playFullscreen();
  leftOnPurpose = false;
  try {
    if (!document.fullscreenElement) await document.documentElement.requestFullscreen({ navigationUI: "hide" });
    return true;
  } catch {
    return false;
  }
}
