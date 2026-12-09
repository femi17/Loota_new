/**
 * The broadcast's auto camera: who to show next when the current turn is up (owner, 3 Nov 2026: each hunter a minute,
 * the whole field between rounds; 9 Nov 2026: "it shows a users, then back to the map to shows all users, then it went
 * straight back to the same user it has shown before. I think the logic is broken").
 *
 * Big hunts (owner, 9 Dec 2026: "So might never cycle back to a user if the numbers grow… Yes, do that"): a round is the
 * leaders (the top TOP_HUNTERS), each once; every SPOTLIGHT_EVERY-th turn goes instead to one of everyone else, picked at
 * random (each of them once before any of them again), so anyone may turn up on the stream; the whole field between
 * rounds. With TOP_HUNTERS or fewer on the map that's everyone in turn, as before. One hunter only: stay on them.
 * Someone doing something (`wanted`) goes next, never the one already shown.
 */
export const TOP_HUNTERS = 10;
export const SPOTLIGHT_EVERY = 4;

/** What the camera remembers between turns. */
export type AutoCam = {
  /** The leaders who've had a turn this round. */
  seen: Set<string>;
  /** Everyone else who's had a spotlight (cleared once they all have). */
  spotlit: Set<string>;
  /** Turns taken by hunters (not the field, not someone doing something): every SPOTLIGHT_EVERY-th is a spotlight. */
  turns: number;
  /** The hunter shown last. */
  last: string | null;
};
export const newAutoCam = (): AutoCam => ({ seen: new Set(), spotlit: new Set(), turns: 0, last: null });

/**
 * The next view: a hunter's id, or "field". `here`: the hunters on the map who are still hunting, leaders first;
 * `current`: the hunter shown, or "field"; `cam`: what the camera remembers (updated); `random`: 0–1 (for the tests).
 */
export function nextAutoView(here: string[], current: string, cam: AutoCam, wanted: string | null, random: () => number = Math.random): string {
  const pick = (id: string) => {
    if (id !== "field") cam.last = id;
    return id;
  };
  if (!here.length) return "field";
  if (here.length === 1) return pick(here[0]);
  const top = here.slice(0, TOP_HUNTERS);
  const rest = here.slice(TOP_HUNTERS);
  if (current !== "field" && top.includes(current)) cam.seen.add(current);
  if (wanted && here.includes(wanted) && wanted !== current) {
    (top.includes(wanted) ? cam.seen : cam.spotlit).add(wanted);
    return pick(wanted);
  }
  // A spotlight on one of everyone else
  if (rest.length && current !== "field" && (cam.turns + 1) % SPOTLIGHT_EVERY === 0) {
    cam.turns++;
    let left = rest.filter((id) => !cam.spotlit.has(id) && id !== current);
    if (!left.length) {
      cam.spotlit.clear();
      left = rest.filter((id) => id !== current);
    }
    const id = left[Math.min(left.length - 1, Math.floor(random() * left.length))];
    cam.spotlit.add(id);
    return pick(id);
  }
  let next = top.find((id) => !cam.seen.has(id)) ?? null;
  if (!next) {
    // The leaders have all had their turn: the whole field, then a new round (not starting with whoever was shown last)
    cam.seen.clear();
    if (current !== "field") return "field";
    next = top.find((id) => id !== cam.last) ?? top[0];
  }
  cam.seen.add(next);
  cam.turns++;
  return pick(next);
}
