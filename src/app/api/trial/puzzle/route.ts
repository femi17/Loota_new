import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { makeFreshPuzzle, puzzleItems, puzzleLives, type PuzzleKind } from "@/game/puzzles";
import { inkedPieces, makeTornMap } from "@/game/puzzles/tornmap";
import { drawingAround } from "@/lib/tornmap-drawing";
import { takeAids, strikeWrong, SANDS_SECONDS } from "@/lib/aids";
import { puzzleFor } from "@/lib/puzzle-for";

/**
 * POST /api/trial/puzzle: the signed-in player's Key Trial puzzle (owner, 24 Oct 2026: tasks, not only questions).
 * Made the first time it's asked for, from the attempt's seed and level, and kept with its answer in the database
 * (puzzle_ready starts the clock then); later calls (a reload) get the same puzzle and the time left. The answer is
 * never sent.
 */
export async function POST() {
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getClaims();
  const uid = auth?.claims?.sub;
  if (!uid) return Response.json({ error: "Not signed in" }, { status: 401 });

  const admin = createAdminClient();
  const { data: t } = await admin
    .from("trial_attempts")
    .select("id, kind, level, seed, puzzle, hunt_id, key_n")
    .eq("user_id", uid)
    .eq("status", "active")
    .neq("kind", "quiz")
    .maybeSingle();
  if (!t) return Response.json({ error: "No puzzle trial" }, { status: 404 });

  let puzzle = t.puzzle;
  let solution: unknown = null;
  if (!puzzle && t.kind === "tornmap") {
    // The streets around the key, torn up: wider out where there are too few streets to make a puzzle of.
    const { data: k } = await admin.from("hunt_keys").select("spot_lng, spot_lat").eq("hunt_id", t.hunt_id).eq("n", t.key_n).single();
    const n = 3; // nine pieces at every key (makeTornMap)
    let half = (t.level ?? 1) <= 1 ? 170 : 220;
    let drawing = await drawingAround(k!.spot_lng, k!.spot_lat, half);
    for (let wider = 0; wider < 3 && inkedPieces(drawing, n) < n * n * 0.75; wider++) {
      half *= 1.6;
      drawing = await drawingAround(k!.spot_lng, k!.spot_lat, half);
    }
    const made = makeTornMap(Number(t.seed ?? 1), t.level ?? 1, drawing);
    puzzle = made.puzzle;
    solution = made.answer;
  } else if (!puzzle) {
    // None of what they've had before (owner, 19 Nov 2026: "The games are repeated"): their past Key Trials and
    // showdowns of this kind
    const [past, fights] = await Promise.all([
      admin.from("trial_attempts").select("puzzle").eq("user_id", uid).eq("kind", t.kind).not("puzzle", "is", null).neq("id", t.id).order("started_at", { ascending: false }).limit(60),
      admin.from("showdowns").select("puzzle").or(`thief.eq.${uid},target.eq.${uid}`).eq("kind", t.kind).not("puzzle", "is", null).order("created_at", { ascending: false }).limit(30),
    ]);
    const seen = new Set([...(past.data ?? []), ...(fights.data ?? [])].flatMap((r) => puzzleItems(t.kind, r.puzzle)));
    const made = makeFreshPuzzle(t.kind as PuzzleKind, t.level ?? 1, Number(t.seed ?? 1), seen, undefined, await puzzleFor(admin, uid, t.kind));
    puzzle = made.puzzle;
    solution = made.answer;
  }
  // A new puzzle takes the player's readied aids: an Owl Feather gives grammar a third heart (or shows a
  // typed answer's first letter), Sands of Time adds 30 seconds (once its clock has started)
  const aids = t.puzzle ? { sands: false, owl: false } : await takeAids(admin, uid, t.kind);
  if (aids.owl) puzzle = strikeWrong(puzzle, solution, t.kind);
  // Hearts (grammar, Lost Vowels) are the trial's lives (puzzle_result takes one a miss): one more with the feather
  if (!t.puzzle && puzzleLives(t.kind, puzzle)) await admin.from("trial_attempts").update({ lives: puzzleLives(t.kind, puzzle) }).eq("id", t.id);
  const { data: view, error } = await admin.rpc("puzzle_ready", { p_attempt: t.id, p_puzzle: puzzle, p_solution: solution });
  if (error) return Response.json({ error: "Couldn't start the puzzle" }, { status: 500 });
  if (aids.sands) {
    await admin.rpc("aid_trial_time", { p_attempt: t.id, p_secs: SANDS_SECONDS });
    const { data: longer } = await admin.rpc("puzzle_ready", { p_attempt: t.id, p_puzzle: puzzle, p_solution: solution });
    return Response.json(longer ?? view);
  }
  return Response.json(view);
}
