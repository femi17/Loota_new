import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { makeFreshPuzzle, puzzleSeconds, type PuzzleKind } from "@/game/puzzles";
import { roomSeed } from "@/lib/house-rooms";
import { rememberPuzzle, seenInBoxes } from "@/lib/seen-puzzles";
import { withAids } from "@/lib/aids";
import { puzzleFor } from "@/lib/puzzle-for";

/**
 * POST /api/drop/puzzle { drop }: the hunter's puzzle at a supply drop (owner, 20 Dec 2026: "when they reach, they all
 * have to solve 3 puzzle. first to win it get its"). They must be within 60 m of the landed drop, in its live hunt.
 * The drop's 3 kinds are the same for everyone (its `kinds`); each hunter gets their own questions, and a new puzzle
 * after the time runs out (thrown about 2 km away, as at a key's house). The answer is never sent.
 * See supabase/migrations/*_supply_drops.sql.
 */
export async function POST(request: Request) {
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getClaims();
  const uid = auth?.claims?.sub;
  if (!uid) return Response.json({ error: "Not signed in" }, { status: 401 });
  const body = (await request.json().catch(() => null)) as { drop?: number } | null;
  const drop = Number(body?.drop);
  if (!Number.isInteger(drop) || drop < 1) return Response.json({ ok: false, reason: "no_drop" }, { status: 400 });

  const admin = createAdminClient();
  const { data: at } = await admin.rpc("drop_try", { p_user: uid, p_drop: drop });
  const step = at as { ok: boolean; reason?: string; try?: number; solved?: number; fresh?: boolean } | null;
  if (!step?.ok) return Response.json(step ?? { ok: false, reason: "error" });
  const { data: d } = await admin.from("hunt_drops").select("hunt_id, kinds").eq("id", drop).single();
  const kinds = (d?.kinds ?? []) as PuzzleKind[];
  const n = Math.min(2, step.solved ?? 0);
  const kind = kinds[n] ?? "grammar";
  const level = 2;
  let made: { puzzle: unknown; answer: unknown } = { puzzle: null, answer: null };
  let seconds = puzzleSeconds(kind, level);
  let shown: unknown = null;
  if (step.fresh) {
    const seen = await seenInBoxes(admin, uid, kind, d?.hunt_id);
    made = makeFreshPuzzle(kind, level, roomSeed(uid, `drop:${drop}`, n + 1, 1, step.try ?? 0), seen.mine, seen.others, await puzzleFor(admin, uid, kind));
    // The player's readied aids (Sands of Time, an Owl Feather)
    const aided = await withAids(admin, uid, kind, made.puzzle, made.answer, seconds);
    shown = aided.puzzle;
    seconds = aided.seconds;
  }
  const { data, error } = await admin.rpc("drop_ready", {
    p_user: uid,
    p_drop: drop,
    p_kind: kind,
    p_puzzle: shown,
    p_solution: made.answer,
    p_try: step.try ?? 0,
    p_seconds: seconds,
  });
  if (error) return Response.json({ error: "Couldn't open the drop" }, { status: 500 });
  if (step.fresh && (data as { ok?: boolean } | null)?.ok !== false) await rememberPuzzle(admin, uid, kind, made.puzzle);
  return Response.json(data);
}
