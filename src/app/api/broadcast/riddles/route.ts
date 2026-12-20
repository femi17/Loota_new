import type { NextRequest } from "next/server";
import { getPlayer } from "@/lib/player";
import { createAdminClient } from "@/lib/supabase/admin";
import type { Work } from "@/lib/story/engine";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * The envelope ends with where in the key's place to look ("Search the candle stall. Leave the bell yard alone.", "Dig
 * beside the canoe; your detector will sing."). Those sentences are left out; anything else in that paragraph (a code
 * the riddle needs: "My code: 1·30, 1·31, 1·32.") stays.
 */
const HINT = /^\W*(search|dig|leave)\b|detector/i;

function withoutHint(paragraphs: string[]) {
  if (paragraphs.length < 2) return paragraphs;
  const sentences = paragraphs[paragraphs.length - 1].split(/(?<=[.!?])\s+/);
  if (!sentences.some((x) => HINT.test(x))) return paragraphs;
  const kept = sentences.filter((x) => !HINT.test(x)).join(" ").trim();
  return kept ? [...paragraphs.slice(0, -1), kept] : paragraphs.slice(0, -1);
}

/**
 * GET /api/broadcast/riddles?hunt=…: each key's chapter riddle, for the broadcast (owner, 20 Dec 2026: "Home users just
 * need to know what the players are solving… we never reveal the answer"). Chapter n is key n's envelope. Only the
 * riddle: the hint at its end (which spot to search once there) is left out. Never the answers. Owner only, from the
 * hunt's start.
 */
export async function GET(request: NextRequest) {
  const player = await getPlayer();
  if (!player?.isAdmin) return Response.json({ error: "Owner only" }, { status: 403 });
  const hunt = request.nextUrl.searchParams.get("hunt") ?? "";
  if (!UUID.test(hunt)) return Response.json({ error: "Unknown hunt" }, { status: 404 });

  const { data: h } = await createAdminClient().from("hunts").select("story, story_status, starts_at").eq("id", hunt).maybeSingle();
  const work = h?.story as Work | null | undefined;
  if (!h || h.story_status !== "ready" || !work?.skeleton || Date.parse(h.starts_at) > Date.now()) return Response.json({ riddles: {} });

  const riddles: Record<number, { title: string; paragraphs: string[] }> = {};
  for (const c of work.skeleton.chapters) {
    if (c.n < 1) continue;
    const paragraphs = withoutHint((work.chapters?.[c.n]?.text ?? "")
      .split(/\n\s*\n/)
      .map((p) => p.trim().replace(/^["“”]+\s*/, "").replace(/\s*["“”]+$/, ""))
      .filter(Boolean));
    if (paragraphs.length) riddles[c.n] = { title: c.title, paragraphs };
  }
  return Response.json({ riddles });
}
