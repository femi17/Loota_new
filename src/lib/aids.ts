import type { SupabaseClient } from "@supabase/supabase-js";
import { answerHint, puzzleLives, type PuzzleKind } from "@/game/puzzles";

/**
 * The aids a player readies from their bag for their next puzzle (owner, 20 Dec 2026: minor relics that help only the
 * player): Sands of Time (30 seconds more) and the Owl Feather (on a grammar puzzle, a third heart since 21 Dec 2026; on a flags or logos puzzle, typed since 21 Dec 2026, each answer's first letter and length). Taken only by a fresh puzzle (a Key Trial, a quarter's room, a Djinn room, a supply
 * drop), never by a duel's: see aid_take() in supabase/migrations/*_self_relics.sql.
 */
export const SANDS_SECONDS = 30;
export type Aids = { sands: boolean; owl: boolean };
const NONE: Aids = { sands: false, owl: false };

/** Take the armed aids for a puzzle of this kind about to be made (the Owl Feather waits for a choice puzzle). */
export async function takeAids(admin: SupabaseClient, uid: string, kind: string): Promise<Aids> {
  const { data, error } = await admin.rpc("aid_take", { p_user: uid, p_kind: kind });
  if (error || !data) return NONE;
  const a = data as Partial<Aids>;
  return { sands: !!a.sands, owl: !!a.owl };
}

/**
 * The Owl Feather: on grammar a third heart (`lives: 3`, read by puzzleLives: owner, 21 Dec 2026, grammar has hearts
 * now, and striking one of two words would hand over the answer); where the answer is typed (a flag, a logo), its first
 * letter and a gap for each letter ("G _ _ _ _"; an acronym's meaning, each word's first letter); on any other choice puzzle, one wrong answer struck out of every
 * question (the answer's index is unchanged).
 */
export function strikeWrong<T>(puzzle: T, solution: unknown, kind?: string): T {
  // A puzzle with hearts (grammar, Lost Vowels since 22 Dec 2026): one heart more
  if (kind && puzzleLives(kind, null) && puzzle && typeof puzzle === "object") return { ...puzzle, lives: puzzleLives(kind, null) + 1 } as T;
  const p = puzzle as { items?: { options?: string[] }[] } | null;
  if (!p || !Array.isArray(p.items) || !Array.isArray(solution)) return puzzle;
  return {
    ...p,
    items: p.items.map((item, i) => {
      if (!item.options?.length) {
        const hint = kind ? answerHint(kind as PuzzleKind, solution[i]) : null;
        return hint ? { ...item, hint } : item;
      }
      const right = Number(solution[i]);
      const wrong = (item.options ?? []).map((_, j) => j).filter((j) => j !== right);
      return wrong.length ? { ...item, struck: [wrong[Math.floor(Math.random() * wrong.length)]] } : item;
    }),
  } as T;
}

/** A fresh puzzle with the player's aids applied: its puzzle (struck answers) and its seconds (more time). */
export async function withAids<P>(admin: SupabaseClient, uid: string, kind: string, puzzle: P, solution: unknown, seconds: number) {
  const aids = await takeAids(admin, uid, kind);
  return { aids, puzzle: aids.owl ? strikeWrong(puzzle, solution, kind) : puzzle, seconds: seconds + (aids.sands ? SANDS_SECONDS : 0) };
}
