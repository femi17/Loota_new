import type { Metadata } from "next";
import { Suspense, type ReactNode } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Logo } from "@/components/Logo";
import { FormMessage } from "@/components/FormField";
import { getPlayer } from "@/lib/player";
import { createAdminClient } from "@/lib/supabase/admin";
import { createStoryHunt, setPublished, setStreamUrl } from "./actions";
import { dayName, lagosDay, nextHuntDay } from "./huntDay";
import { StoryPictures } from "./StoryPictures";
import { StoryProgress } from "./StoryProgress";
import { StoryWaiting } from "./StoryWaiting";
import { StoryTrailer } from "./StoryTrailer";
import { CreateButton } from "./CreateButton";
import { TrailerScript, type Trailer } from "./TrailerScript";
import { DeleteHunt } from "./DeleteHunt";
import { DropNow } from "./DropNow";
import { NewHuntFields } from "./NewHuntFields";
import { COUNTRIES, areaLabel, areaRequest, huntArea } from "@/lib/hunt-area";
import { questionStock, refillRequest } from "@/lib/question-stock";

export const metadata: Metadata = { title: "Owner tools · Loota" };

type SearchParams = Promise<{ message?: string; error?: string }>;

export default function AdminPage({ searchParams }: { searchParams: SearchParams }) {
  return (
    <div className="min-h-screen">
      <header className="border-b border-line">
        <div className="mx-auto flex max-w-5xl items-center gap-4 px-4 py-4 sm:px-6">
          <Logo />
          <span className="text-muted">Owner tools</span>
          <Link href="/admin/penalties" className="text-sm font-bold text-gold">
            Penalties
          </Link>
          <Link href="/admin/prizes" className="text-sm font-bold text-gold">
            Prizes
          </Link>
          <Link href="/admin/spending" className="text-sm font-bold text-gold">
            Spending
          </Link>
          <Link href="/admin/questions" className="text-sm font-bold text-gold">
            Questions
          </Link>
          <Link href="/lobby" className="ml-auto text-sm font-bold text-gold">
            Back to the lobby
          </Link>
        </div>
      </header>
      <Suspense fallback={<p className="p-6 text-muted">Loading…</p>}>
        <Admin searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

type HuntRow = {
  id: string;
  title: string;
  prize: string;
  winners: number;
  starts_at: string;
  ends_at: string;
  published: boolean;
  /** A test hunt: only admins see it (owner, 21 Dec 2026). */
  test_only: boolean;
  hunt_keys: { count: number }[];
  hunt_players: { count: number }[];
  /** A story hunt: writing, ready or failed (null: made by hand). */
  story_status: "waiting" | "writing" | "ready" | "failed" | null;
  keys_wanted: number | null;
  region: "world" | "country" | "state";
  area_country: string | null;
  area_state: string | null;
  story_pictures: { n: number; chapter: number; prompt: string; path: string | null }[];
  /** The story's trailer in Storage (bucket story-trailers), shown in the lobby. */
  trailer_path: string | null;
  /** Where the hunt is streamed live (shown to everyone as "Watch live"). */
  stream_url: string | null;
  /** The trailer's voice-over script and voices, from the story (not the whole story: it holds the answers). */
  trailer: Trailer | null;
  voices: { name: string; direction: string }[] | null;
};

/** Where a hunt is in its life, read per request (the page is dynamic). */
function huntStatus(h: { published: boolean; starts_at: string; ends_at: string }) {
  const now = clockNow();
  if (Date.parse(h.ends_at) <= now) return "finished";
  if (!h.published) return "draft";
  return Date.parse(h.starts_at) > now ? "upcoming" : "live";
}
/** The time now (read per request: the page is dynamic). */
const clockNow = () => Date.now();
const STATUS = { live: "● Live", upcoming: "Coming up", draft: "Draft", finished: "Finished" } as const;
/** A story picture's public address in Storage. */
const pictureUrl = (path: string) => `${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/story-pictures/${path}`;
const trailerUrl = (path: string) => `${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/story-trailers/${path}`;

const field = "h-11 rounded-xl border-[1.5px] border-line bg-ink px-3 text-paper outline-none focus:border-gold";
const lagos = (iso: string) =>
  new Date(iso).toLocaleString("en-NG", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit", timeZone: "Africa/Lagos" });

function Field({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return (
    <label className="flex flex-col gap-1 text-sm">
      <span className="text-muted">{label}</span>
      {children}
      {hint && <span className="text-xs text-muted">{hint}</span>}
    </label>
  );
}

async function Admin({ searchParams }: { searchParams: SearchParams }) {
  const player = await getPlayer();
  if (!player) redirect("/login?next=/admin");
  if (!player.isAdmin) redirect("/lobby");
  const { message, error } = await searchParams;

  const { data } = await createAdminClient()
    .from("hunts")
    .select("id, title, prize, winners, starts_at, ends_at, published, test_only, stream_url, story_status, keys_wanted, region, area_country, area_state, trailer_path, trailer:story->production->trailer, voices:story->production->voices, hunt_keys(count), hunt_players(count), story_pictures(n, chapter, prompt, path)")
    .order("starts_at", { ascending: false });
  const hunts = (data ?? []) as HuntRow[];
  // The question library's stock warning (owner, 3 Dec 2026: 'a stock warning in your owner tools')
  const lowStock = (await questionStock()).filter((s) => s.low);
  // Live first, then coming up, drafts, and the finished ones folded away (owner, 31 Oct 2026: tidy the admin).
  const status = huntStatus;
  const groups = [
    { label: "Live now", hunts: hunts.filter((h) => status(h) === "live"), open: true },
    { label: "Coming up", hunts: hunts.filter((h) => status(h) === "upcoming"), open: true },
    { label: "Drafts", hunts: hunts.filter((h) => status(h) === "draft"), open: true },
    { label: "Finished", hunts: hunts.filter((h) => status(h) === "finished"), open: false },
  ];
  // One hunt a day (owner, 31 Oct 2026), planned up to 30 days ahead (owner, 23 Nov 2026: for daily hunts and ads)
  const now = clockNow();
  const firstDay = lagosDay(now);
  const lastDay = lagosDay(now + 30 * 86_400_000);
  const taken: Record<string, string> = {};
  for (const h of hunts) taken[lagosDay(Date.parse(h.starts_at))] = h.title;
  let defaultDay = nextHuntDay(now);
  for (let i = 0; i < 31 && taken[defaultDay]; i++) defaultDay = lagosDay(Date.parse(`${defaultDay}T12:00:00+01:00`) + 86_400_000);
  const planned = Object.keys(taken).filter((d) => d >= firstDay).sort();

  return (
    <main className="mx-auto flex max-w-5xl flex-col gap-8 px-4 py-8 sm:px-6">
      <FormMessage error={error} message={message} />
      {lowStock.length > 0 && (
        <Link href="/admin/questions" role="alert" className="rounded-xl border border-gold/60 bg-[#3B2F0A] p-3 text-sm">
          <span className="block font-bold text-gold">
            Questions running low: {lowStock.map((s) => (s.row.days_left !== null && s.row.days_left < 14 ? `${s.row.name} (${s.row.days_left} days left)` : `${s.row.name} (${s.row.live + s.row.stock} left)`)).join(", ")}
          </span>
          <span className="block text-xs text-paper">Send Claude Code: &ldquo;{refillRequest(lowStock)}&rdquo;. See the question library →</span>
        </Link>
      )}

      {/* Only the keys, the prize and the winners (owner, 31 Oct 2026); Claude Code writes the story, title and description. */}
      <section className="flex flex-col gap-4 rounded-3xl bg-ink-2 p-6">
        <div>
          <h1 className="font-display text-2xl font-extrabold">New story hunt</h1>
          <p className="text-sm text-muted">
            One hunt a day, planned up to 30 days ahead, between 9 am and 9 pm (Lagos time). Set the day, the hours, where the keys are, the keys and the prize;
            then give the request on the hunt&apos;s card to Claude Code, which writes the story, its title and description, and hides the keys in it.
          </p>
          {planned.length > 0 && (
            <p className="text-xs text-muted" aria-label="Days with a hunt">
              Days with a hunt: {planned.map((d) => dayName(d).replace(/ \w+$/, "")).join(" · ")}
            </p>
          )}
        </div>
        <form action={createStoryHunt} className="grid grid-cols-1 gap-4 sm:grid-cols-4">
          <NewHuntFields firstDay={firstDay} lastDay={lastDay} defaultDay={defaultDay} taken={taken} countries={COUNTRIES} />
          <Field label="Keys">
            <input name="keys" type="number" min={1} max={30} defaultValue={5} required className={field} />
          </Field>
          <Field label="Prize">
            <input name="prize" required minLength={2} maxLength={200} className={field} placeholder="₦10,000 cash" />
          </Field>
          <Field label="Winners">
            <input name="winners" type="number" min={1} max={1000} defaultValue={1} required className={field} />
          </Field>
          <CreateButton />
        </form>
      </section>

      {hunts.length === 0 && <p className="text-center text-muted">No hunts yet. Create one above.</p>}
      {groups.map((g) =>
        g.hunts.length === 0 ? null : (
          <details key={g.label} open={g.open} className="group/list">
            <summary className="cursor-pointer list-none font-display text-lg font-extrabold [&::-webkit-details-marker]:hidden">
              <span className="inline-block transition-transform group-open/list:rotate-90">›</span> {g.label} <span className="text-muted">({g.hunts.length})</span>
            </summary>
            <div className="mt-4 flex flex-col gap-6">
              {g.hunts.map((h) => {
                const keys = h.hunt_keys[0]?.count ?? 0;
                const players = h.hunt_players[0]?.count ?? 0;
                return (
                  <section key={h.id} className="flex flex-col gap-4 rounded-3xl border-[1.5px] border-line p-6">
                    <div className="flex flex-wrap items-center gap-3">
                      <span
                        className={`rounded-full px-3 py-1 text-xs font-bold ${
                          status(h) === "live" ? "bg-danger text-white" : status(h) === "upcoming" ? "bg-gold text-ink" : "bg-line"
                        }`}
                      >
                        {STATUS[status(h)]}
                      </span>
                      <h2 className="font-display text-xl font-extrabold">{h.title}</h2>
                      {h.test_only && (
                        <span className="rounded-full bg-[#7C3AED]/25 px-2.5 py-0.5 text-[11px] font-extrabold uppercase tracking-wider text-[#C4B5FD] ring-1 ring-[#7C3AED]/60">
                          🧪 Test · only admins see it
                        </span>
                      )}
                      <div className="ml-auto flex gap-2">
                        {h.published && status(h) !== "finished" && (
                          <Link
                            href={`/broadcast?hunt=${h.id}`}
                            target="_blank"
                            className="flex h-10 items-center rounded-xl bg-danger px-4 text-sm font-bold text-white"
                          >
                            ● Broadcast
                          </Link>
                        )}
                        {status(h) !== "finished" && h.story_status !== "waiting" && h.story_status !== "writing" && h.story_status !== "failed" && (
                          <form action={setPublished}>
                            <input type="hidden" name="hunt" value={h.id} />
                            <input type="hidden" name="publish" value={String(!h.published)} />
                            <button type="submit" className="h-10 rounded-xl border-[1.5px] border-gold px-4 text-sm font-bold">
                              {h.published ? "Unpublish" : "Publish"}
                            </button>
                          </form>
                        )}
                        {(status(h) === "live" || status(h) === "draft") && <DropNow hunt={h.id} />}
                        {status(h) !== "live" && <DeleteHunt hunt={h.id} title={h.title} />}
                      </div>
                    </div>
                    <p className="text-sm text-muted">
                      Prize: {h.prize} · {h.winners} winners · {lagos(h.starts_at)} to {lagos(h.ends_at)} · {keys || h.keys_wanted || 0} keys {areaLabel(huntArea(h))} · {players} hunters joined
                    </p>
                    {status(h) !== "finished" && (
                      <form action={setStreamUrl} className="flex flex-wrap items-center gap-2" data-stream-form>
                        <input type="hidden" name="hunt" value={h.id} />
                        <label className="text-sm text-muted" htmlFor={`stream-${h.id}`}>
                          📺 Live stream link
                        </label>
                        <input
                          id={`stream-${h.id}`}
                          name="stream"
                          type="url"
                          defaultValue={h.stream_url ?? ""}
                          placeholder="https://youtube.com/live/…"
                          className="h-10 min-w-0 flex-1 rounded-xl border-[1.5px] border-line bg-ink px-3 text-sm"
                        />
                        <button type="submit" className="h-10 rounded-xl border-[1.5px] border-gold px-4 text-sm font-bold">
                          Save
                        </button>
                      </form>
                    )}

                    {h.story_status === "waiting" && <StoryWaiting hunt={h.id} keys={h.keys_wanted ?? 5} area={areaRequest(huntArea(h))} />}
                    {(h.story_status === "writing" || h.story_status === "failed") && <StoryProgress hunt={h.id} status={h.story_status} />}
                    {h.story_status === "ready" && (
                      <>
                        <Link href={`/admin/story/${h.id}`} className="flex h-11 w-fit items-center rounded-xl border-[1.5px] border-gold px-4 text-sm font-bold">
                          📖 Read the story and its answers
                        </Link>
                        {h.story_pictures.length > 0 && (
                          <StoryPictures
                            hunt={h.id}
                            pictures={[...h.story_pictures]
                              .sort((a, b) => a.n - b.n)
                              .map((p) => ({ n: p.n, chapter: p.chapter, prompt: p.prompt, url: p.path ? pictureUrl(p.path) : null }))}
                          />
                        )}
                        {h.trailer && <TrailerScript trailer={h.trailer} voices={h.voices ?? []} />}
                        <StoryTrailer hunt={h.id} url={h.trailer_path ? trailerUrl(h.trailer_path) : null} />
                      </>
                    )}
                  </section>
                );
              })}
            </div>
          </details>
        ),
      )}
    </main>
  );
}
