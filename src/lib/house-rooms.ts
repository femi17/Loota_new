import type { PuzzleKind } from "@/game/puzzles";
import { BOARD_KINDS, TYPED_KINDS } from "@/game/puzzles/names";
import type { createAdminClient } from "@/lib/supabase/admin";

/**
 * The puzzles on the key's chest and the boxes in the town's houses (owner, 3 Nov 2026: "they complete the puzzle";
 * 4 Nov 2026: "Remove this sentrie game, replace with something else… grammar, simple algebra, type 5 coutries
 * starting with L, guess the flag… guess the brand"): each box's kind is drawn from these, its own for each hunter.
 * Used by the game's server only (/api/house/room). Its own for each key too (owner, 8 Nov 2026: "I get same puzzle for
 * key 1 and key 2"), and harder from key to key ("the questions are cheap not tasking"): roomLevel.
 */
// Adire, Plots and Patchwork too (owner, 23 Dec 2026: categories "should never be repeated in every key location once
// it has been given in one"): every kind the game has that a box can hold
// (Adire out again, 23 Dec 2026: "This adire is not clear, it is impossible to finish it": a 6×6 logic grid in 75 s on a
// phone, and in a dark room a white square looks like an undyed one. It stays in the Key Trial.)
// (Patchwork out, 25 Dec 2026: "It is difficult for users to play". A box that gave it before gives another kind.)
// (Number Match in, 25 Dec 2026. Brain Teasers in, 26 Dec 2026: "Make sure our puzzle are… brain teasers". The 19 typed
// kinds in the same day: "add every one of them so we have a strong question database".)
export const ROOM_KINDS: PuzzleKind[] = ["grammar", "algebra", "countries", "flags", "brands", "vowels", "route", "threads", "sudoku", "chain", "ladder", "acronyms", "plots", "numbermatch", "teasers", ...TYPED_KINDS, ...BOARD_KINDS];

/** A seed from the hunter, the hunt, the key, the room and the try (the same puzzle every time they ask, a new one after
 * the time runs out, and another at the next key). */
export function roomSeed(uid: string, hunt: string, key: number, room: number, attempt = 0) {
  let n = 2166136261;
  for (const ch of `${uid}:${hunt}:${key}:${room}${attempt ? `:${attempt}` : ""}`) n = Math.imul(n ^ ch.charCodeAt(0), 16777619) >>> 0;
  return n % 2147483646 || 1;
}

/** Easy boards, only at the first key (owner, 26 Dec 2026: "threads and plots are low level games, so they can be level 1"). */
const FIRST_KEY_ONLY: PuzzleKind[] = ["threads", "plots"];

/** The kinds at a key: Threads and Plots only at Key 1, and no quick picks (flags, brands) at the last keys (owner, 8 Nov
 * 2026: "not tasking"). */
const kindsAt = (key: number) =>
  ROOM_KINDS.filter((k) => !(key > 1 && FIRST_KEY_ONLY.includes(k)) && !(roomLevel(key) >= 3 && (k === "flags" || k === "brands")));

/** Which kind of puzzle a box is locked by at this key: the same for every hunter (owner, 8 Nov 2026: "all the users
 * gets same category but different questions"; each hunter's own puzzle of it comes from roomSeed), and never the kind
 * the same box had at the key before. `uid` is kept for the callers but no longer chooses the kind. */
export function roomKind(_uid: string, hunt: string, key: number, room: number): PuzzleKind {
  let n = roomSeed("", hunt, key, room) ^ 0x9e3779b9;
  n = Math.imul(n ^ (n >>> 16), 0x85ebca6b) >>> 0;
  const kinds = kindsAt(key);
  let k = kinds[n % kinds.length];
  if (key > 1 && k === roomKind("", hunt, key - 1, room)) k = kinds[(kinds.indexOf(k) + 1) % kinds.length];
  // The chain's three locks (rooms 1, 6, 7: owner, 12 Nov 2026) each of another kind
  const before = room === 6 ? [roomKind("", hunt, key, 1)] : room === 7 ? [roomKind("", hunt, key, 1), roomKind("", hunt, key, 6)] : [];
  while (before.includes(k)) k = kinds[(kinds.indexOf(k) + 1) % kinds.length];
  return k;
}

/**
 * The kind of puzzle a box gives this hunter (owner, 23 Dec 2026: "It categories should never be repeated in every key
 * location once it has been given in one"): a kind they haven't had yet in this hunt, in its boxes or its supply drops'
 * puzzles, until they've had every kind; never one they've had at this key. A box they've opened before keeps its kind
 * (a new try after running out of time). Among the kinds left, the hunt's own order for the key and the box, so hunters
 * who've had the same kinds get the same one (the 8 Nov rule, where it can hold).
 */
export async function pickRoomKind(admin: ReturnType<typeof createAdminClient>, uid: string, hunt: string, key: number, room: number): Promise<PuzzleKind> {
  const [{ data: rooms }, { data: runs }] = await Promise.all([
    admin.from("house_room_puzzles").select("key_n, room, kind, created_at").eq("user_id", uid).eq("hunt_id", hunt).order("created_at"),
    admin.from("drop_runs").select("solved, kind, hunt_drops!inner(kinds, hunt_id)").eq("user_id", uid).eq("hunt_drops.hunt_id", hunt),
  ]);
  const mine = (rooms ?? []) as { key_n: number; room: number; kind: string }[];
  const kept = mine.find((r) => r.key_n === key && r.room === room)?.kind;
  if (kept && ROOM_KINDS.includes(kept as PuzzleKind)) return kept as PuzzleKind; // (a kind since taken out of the boxes: a new one)
  const had: string[] = mine.map((r) => r.kind);
  for (const r of (runs ?? []) as unknown as { solved: number; kind: string | null; hunt_drops: { kinds: string[] } | { kinds: string[] }[] }[]) {
    const d = Array.isArray(r.hunt_drops) ? r.hunt_drops[0] : r.hunt_drops;
    had.push(...(d?.kinds ?? []).slice(0, Math.min(3, (r.solved ?? 0) + (r.kind ? 1 : 0)))); // the drop's puzzles they saw
  }
  const kinds = kindsAt(key);
  const here = new Set(mine.filter((r) => r.key_n === key).map((r) => r.kind));
  const times = (k: string) => had.filter((h) => h === k).length;
  let left = kinds.filter((k) => !here.has(k));
  if (!left.length) left = kinds;
  const least = Math.min(...left.map(times));
  left = left.filter((k) => times(k) === least);
  // The hunt's order at this key and box: from where roomKind would start, round the list
  const start = kinds.indexOf(roomKind("", hunt, key, room));
  for (let i = 0; i < kinds.length; i++) {
    const k = kinds[(start + i) % kinds.length];
    if (left.includes(k)) return k;
  }
  return left[0];
}

/** How hard: never the easiest (owner, 8 Nov 2026: "the questions are cheap not tasking"), the hardest from the third key. */
export const roomLevel = (key: number) => (key >= 3 ? 3 : 2);
