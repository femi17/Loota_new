/**
 * The hand-written question banks for the typed puzzles (typed.ts), by kind: `mid` for keys 1–2, `hard` from key 3.
 * An entry is [question, answers that count, a line shown big above it (optional), shown in a fixed-width font].
 */
import type { TypedKind } from "./names.ts";
import { CAPITALS } from "./bank-capitals.ts";
import { WORD_BANKS } from "./bank-words.ts";
import { KNOWLEDGE_BANKS } from "./bank-knowledge.ts";
import { FUN_BANKS } from "./bank-fun.ts";

export type BankEntry = [string, string[], string?, boolean?];
export type Bank = { mid: BankEntry[]; hard?: BankEntry[] };

export const BANKS: Partial<Record<TypedKind, Bank>> = {
  capitals: CAPITALS,
  ...WORD_BANKS,
  ...KNOWLEDGE_BANKS,
  ...FUN_BANKS,
};
