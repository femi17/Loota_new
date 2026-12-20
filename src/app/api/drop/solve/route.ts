import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { checkPuzzle, rightCount, type AnyPuzzle, type PuzzleKind } from "@/game/puzzles";

/**
 * POST /api/drop/solve { drop, answer }: the hunter's answer to their supply-drop puzzle, checked here by the puzzle's
 * rules. Right: on to the next of the 3, and after the third the drop's Wonder is theirs if nobody beat them to it
 * (drop_solved). Wrong: try again while the clock runs. Too late: thrown about 2 km away.
 */
export async function POST(request: Request) {
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getClaims();
  const uid = auth?.claims?.sub;
  if (!uid) return Response.json({ error: "Not signed in" }, { status: 401 });
  const body = (await request.json().catch(() => null)) as { drop?: number; answer?: unknown } | null;
  const drop = Number(body?.drop);
  if (!Number.isInteger(drop) || drop < 1) return Response.json({ ok: false, reason: "no_drop" }, { status: 400 });

  const admin = createAdminClient();
  const { data: got } = await admin.rpc("drop_get", { p_user: uid, p_drop: drop });
  const p = got as { ok: boolean; reason?: string; kind?: string; puzzle?: unknown; solution?: unknown; late?: boolean } | null;
  if (!p?.ok) return Response.json({ ok: false, reason: p?.reason ?? "no_puzzle" });
  if (p.late) {
    const { data: thrown } = await admin.rpc("drop_try", { p_user: uid, p_drop: drop });
    return Response.json({ ...((thrown as object | null) ?? { ok: false }), late: true });
  }
  if (!(body?.answer != null && checkPuzzle(p.kind as PuzzleKind, p.puzzle as AnyPuzzle, body.answer, p.solution))) {
    return Response.json({ ok: true, right: false, rightOf: rightCount(p.kind as PuzzleKind, body?.answer, p.solution) });
  }
  const { data, error } = await admin.rpc("drop_solved", { p_user: uid, p_drop: drop });
  if (error) return Response.json({ error: "Couldn't open the drop" }, { status: 500 });
  return Response.json({ right: true, ...(data as object) });
}
