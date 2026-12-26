import type { Metadata } from "next";
import { Suspense, type ReactNode } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Logo } from "@/components/Logo";
import { HunterFigure } from "@/components/HunterFigure";
import { ChestArt } from "@/components/ChestArt";
import { Countdown } from "@/components/Countdown";
import { getPlayer, type Player } from "@/lib/player";
import { listHunts } from "@/lib/hunts";
import { WatchLive } from "@/components/WatchLive";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { LastHunt, loadShowcase } from "@/components/Winners";
import { logOut } from "../(auth)/actions";
import { joinHunt } from "./actions";
import { JoinButton, LeaveFullscreen, PlayLink } from "./PlayButtons";
import { PictureCarousel } from "./PictureCarousel";
import { LobbyChat } from "./LobbyChat";
import { huntResumesAt, type HuntSummary } from "@/game/hunt";
import { areaLabel, huntArea } from "@/lib/hunt-area";
import { COINS_FREE } from "@/game/coinPacks";

/**
 * The lobby, "play first" (owner, 7 Nov 2026: "we need to redesign the lobby… the free roam when there is no hunt should
 * be at the top"; chose design A on the canvas): one big card at the top says what to do now — the live hunt you're in,
 * else Free roam — then the other hunts as compact cards, clan and look as tiles, and past hunts folded away.
 */

/** Now (read per request: the lobby is dynamic). */
const nowMs = () => Date.now();

const PHASE_LABEL = { draft: "Draft", upcoming: "Coming up", live: "Live now", paused: "Back at 9 am", ended: "Ended" } as const;
/** Live first, then resting for the night, then coming up, then ended. */
const ORDER = { live: 0, paused: 1, upcoming: 2, draft: 3, ended: 4 } as const;

const when = (iso: string) =>
  `${new Date(iso).toLocaleString("en-NG", { weekday: "short", day: "numeric", month: "short", ...(new Date(iso).getFullYear() !== new Date().getFullYear() && { year: "numeric" }), hour: "numeric", minute: "2-digit", timeZone: "Africa/Lagos" })} (Lagos time)`;

const storage = (bucket: string, path: string) => `${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/${bucket}/${path}`;

type Trailer = { video: string; poster: string | null };
/** What the lobby shows of a hunt beyond its summary: its trailer, its story pictures and where it's played. */
type Extra = { trailer: Trailer | null; pictures: string[]; area: string | null };

/**
 * Each hunt's trailer (owner, 31 Oct 2026: "What will be in the lobby, story trailer, I will create that"), its story
 * pictures (owner, 18 Dec 2026: "the picture and the details about the hunt shows there") and its area. Read with the
 * server's key: players can't read hunts themselves (it holds the story's answers), so only these leave the server.
 */
async function extrasOf(ids: string[]) {
  if (!ids.length) return new Map<string, Extra>();
  const { data } = await createAdminClient().from("hunts").select("id, trailer_path, region, area_country, area_state, story_pictures(n, path)").in("id", ids);
  return new Map(
    (data ?? []).map((h) => {
      const pictures = [...(h.story_pictures ?? [])].filter((p) => p.path).sort((a, b) => a.n - b.n).map((p) => storage("story-pictures", p.path!));
      const area = huntArea(h);
      return [h.id, { trailer: h.trailer_path ? { video: storage("story-trailers", h.trailer_path), poster: pictures[0] ?? null } : null, pictures, area: area.region === "world" ? null : areaLabel(area).replace(/^in /, "") }];
    }),
  );
}

/** "Fri 25 Dec, 10:00 am – 9:00 pm (Lagos time)", or both full times when it runs over several days. */
function span(startIso: string, endIso: string) {
  const day = (iso: string) => new Date(iso).toLocaleDateString("en-NG", { weekday: "short", day: "numeric", month: "short", timeZone: "Africa/Lagos" });
  const time = (iso: string) => new Date(iso).toLocaleTimeString("en-NG", { hour: "numeric", minute: "2-digit", hour12: true, timeZone: "Africa/Lagos" });
  return day(startIso) === day(endIso) ? `${day(startIso)}, ${time(startIso)} – ${time(endIso)} (Lagos time)` : `${day(startIso)}, ${time(startIso)} – ${day(endIso)}, ${time(endIso)} (Lagos time)`;
}

/** How many keys the player holds in each hunt they're in. */
async function keysHeld(player: string, ids: string[]) {
  if (!ids.length) return new Map<string, number>();
  const { data } = await createAdminClient().from("hunt_players").select("hunt_id, keys_held").eq("user_id", player).in("hunt_id", ids);
  return new Map((data ?? []).map((r) => [r.hunt_id, r.keys_held ?? 0]));
}

const Icon = {
  play: (size = 18) => (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M7 4.5v15l12-7.5z" />
    </svg>
  ),
  key: (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true">
      <circle cx="8" cy="15" r="4" />
      <path d="M10.8 12.2 20 3M17 6l3 3M15 8l2 2" />
    </svg>
  ),
  people: (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true">
      <circle cx="9" cy="8" r="3.5" />
      <path d="M2.5 20c.8-3.6 3.4-5.5 6.5-5.5s5.7 1.9 6.5 5.5M16 4.5a3.5 3.5 0 0 1 0 7M18 14.6c1.8.7 3 2.5 3.5 5.4" />
    </svg>
  ),
  clock: (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true">
      <circle cx="12" cy="12" r="9" />
      <path d="M12 7v5l3 2" />
    </svg>
  ),
  trophy: (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#F4B41A" strokeWidth="2" strokeLinecap="round" className="shrink-0" aria-hidden="true">
      <path d="M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0z" />
      <path d="M17 5h3v2a3 3 0 0 1-3 3M7 5H4v2a3 3 0 0 0 3 3" />
    </svg>
  ),
  pin: (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true">
      <path d="M12 21s-7-6.2-7-12a7 7 0 0 1 14 0c0 5.8-7 12-7 12z" />
      <circle cx="12" cy="9" r="2.5" />
    </svg>
  ),
  map: (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="m3 6 6-3 6 3 6-3v15l-6 3-6-3-6 3z" />
      <path d="M9 3v15M15 6v15" />
    </svg>
  ),
  chevron: (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true">
      <path d="m9 6 6 6-6 6" />
    </svg>
  ),
  shield: (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M12 3 4 6v6c0 4.5 3.4 8 8 9 4.6-1 8-4.5 8-9V6z" />
    </svg>
  ),
  shirt: (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M8 3 3 6l2 5 2-1v11h10V10l2 1 2-5-5-3a4 4 0 0 1-8 0z" />
    </svg>
  ),
  past: (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
      <path d="M3 12a9 9 0 1 0 3-6.7L3 8" />
      <path d="M3 3v5h5M12 7v5l3 2" />
    </svg>
  ),
};

/** A few streets, a park, water and the hunter's pin: free roam at a glance. */
function MapArt() {
  return (
    <svg viewBox="0 0 390 168" preserveAspectRatio="xMidYMid slice" className="absolute inset-0 size-full" aria-hidden="true">
      <rect width="390" height="168" fill="#E9E2D3" />
      <path d="M0 120 C80 110 120 150 210 140 S330 100 390 112 V168 H0 Z" fill="#A9CBE0" />
      <rect x="250" y="18" width="90" height="56" rx="10" fill="#CFE0B4" />
      <path d="M-10 70 H400" stroke="#D6CCB8" strokeWidth="16" />
      <path d="M-10 70 H400" stroke="#fff" strokeWidth="11" />
      <path d="M120 -10 L150 180" stroke="#D6CCB8" strokeWidth="12" />
      <path d="M120 -10 L150 180" stroke="#fff" strokeWidth="8" />
      <path d="M150 70 C200 60 220 30 300 20" stroke="#fff" strokeWidth="6" fill="none" />
      <path d="M40 0 L60 70 L30 168" stroke="#fff" strokeWidth="5" fill="none" />
      <circle cx="140" cy="70" r="22" fill="#2F6FEB" opacity="0.15" />
      <circle cx="140" cy="70" r="13" fill="#2F6FEB" stroke="#fff" strokeWidth="4" />
    </svg>
  );
}

function TrailerVideo({ hunt, trailer, className }: { hunt: HuntSummary; trailer: Trailer; className: string }) {
  return (
    <video
      src={trailer.video}
      poster={trailer.poster ?? undefined}
      controls
      playsInline
      preload="metadata"
      aria-label={`${hunt.title}: the trailer`}
      className={`bg-ink object-cover ${className}`}
    />
  );
}

function LiveChip({ children }: { children: ReactNode }) {
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full bg-danger px-2.5 py-1 text-[11px] font-extrabold uppercase tracking-wider text-paper">
      <span className="loota-live-dot size-1.5 rounded-full bg-paper" aria-hidden="true" />
      {children}
    </span>
  );
}

/** The countdown a hunt card shows: to its end, its 9 am return, or its start. */
function HuntClock({ h }: { h: HuntSummary }) {
  if (h.phase === "ended") return <>Ended</>;
  const to = h.phase === "live" ? h.endsAt : h.phase === "paused" ? new Date(huntResumesAt(nowMs())).toISOString() : h.startsAt;
  return (
    <>
      {h.phase === "live" ? "Ends in " : h.phase === "paused" ? "Back in " : "Starts in "}
      <Countdown to={to} fallback="…" />
    </>
  );
}

/**
 * The hunt, first and big (owner, 18 Dec 2026: "Hunt should be placed priority on, free roam… on the right as a
 * sidebar, that way the picture and the details about the hunt shows there"): its trailer or story pictures, what it is,
 * where, a big countdown, the prize and the way in (Join, Continue, or "you're in" till it opens).
 */
function FeaturedHunt({ h, extra, held }: { h: HuntSummary; extra?: Extra; held: number }) {
  const live = h.phase === "live";
  const clockLabel = live ? "Ends in" : h.phase === "paused" ? "Back in" : "Starts in";
  const clockTo = live ? h.endsAt : h.phase === "paused" ? new Date(huntResumesAt(nowMs())).toISOString() : h.startsAt;
  const stats: [string, ReactNode][] = [
    ["Prize", h.prize],
    ["Winners", h.winners],
    ["Keys", h.keys],
    ["Hunters", h.players],
  ];
  return (
    <section aria-label="The hunt" className="overflow-hidden rounded-[28px] bg-ink-2 ring-[1.5px] ring-gold">
      <div className="relative aspect-video">
        {extra?.trailer ? (
          <TrailerVideo hunt={h} trailer={extra.trailer} className="absolute inset-0 size-full" />
        ) : extra?.pictures.length ? (
          <PictureCarousel pictures={extra.pictures} title={h.title} />
        ) : (
          <div className="absolute inset-0 flex items-center justify-center bg-[radial-gradient(ellipse_at_50%_60%,#4A3510_0%,#182033_70%)]">
            <ChestArt size={140} />
          </div>
        )}
        {/* A FREE ribbon across the corner (owner, 19 Dec 2026: "add a ribbon on the hunt… the free ribbon") */}
        <div className="pointer-events-none absolute right-0 top-0 z-10 size-36 overflow-hidden" aria-hidden="true">
          <span className="absolute right-[-46px] top-[40px] block w-[200px] rotate-45 bg-[#1E9E62] py-2 text-center text-[16px] font-extrabold uppercase tracking-[0.2em] text-white shadow-[0_4px_12px_rgba(0,0,0,0.45)] ring-1 ring-white/30">
            Free
          </span>
        </div>
        <span className="sr-only">Free entry</span>
        <span className="pointer-events-none absolute left-3 top-3 flex flex-wrap gap-2">
          {live ? (
            <LiveChip>{h.joined ? "Live · you're in" : "Live now"}</LiveChip>
          ) : (
            <span className="inline-flex rounded-full bg-ink/85 px-3 py-1 text-[11px] font-extrabold uppercase tracking-wider text-gold">{h.phase === "paused" ? "Resting till 9 am" : "Next hunt"}</span>
          )}
          {h.joined && !live && <span className="inline-flex rounded-full bg-gold px-3 py-1 text-[11px] font-extrabold uppercase tracking-wider text-ink">You&apos;re in</span>}
        </span>
      </div>
      <article className="flex flex-col gap-5 p-5 lg:p-7">
        <div className="flex flex-col gap-2">
          {extra?.area && (
            <span className="inline-flex items-center gap-1.5 text-[13px] font-bold text-gold">
              {Icon.pin}
              {extra.area}
            </span>
          )}
          <h1 className="font-display text-3xl font-extrabold leading-tight lg:text-4xl">{h.title}</h1>
          {h.description && <p className="text-muted lg:text-lg">{h.description}</p>}
        </div>

        <div className="flex flex-col gap-3 rounded-2xl bg-ink p-4 sm:flex-row sm:items-center sm:gap-5">
          <div className="flex flex-col">
            <span className="text-xs font-bold uppercase tracking-wider text-muted">{clockLabel}</span>
            <span className="font-display text-4xl font-extrabold leading-none text-gold lg:text-5xl">
              <Countdown to={clockTo} fallback="…" />
            </span>
          </div>
          <p className="flex items-center gap-2 text-sm text-muted sm:border-l sm:border-line sm:pl-5">
            {Icon.clock}
            <span>{span(h.startsAt, h.endsAt)}</span>
          </p>
        </div>

        <dl className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
          {stats.map(([label, value]) => (
            <div key={label} className="flex flex-col gap-0.5 rounded-2xl bg-ink px-3.5 py-3">
              <dt className="text-[11px] font-bold uppercase tracking-wider text-muted">{label}</dt>
              <dd className={`font-display font-extrabold leading-tight ${label === "Prize" ? "text-gold" : "text-xl"}`}>{value}</dd>
            </div>
          ))}
        </dl>

        {h.joined && live && (
          <div className="flex flex-col gap-2">
            <b className="text-sm">{held >= h.keys ? `All ${h.keys} keys found` : `Key ${held + 1} of ${h.keys}`}</b>
            <div className="flex gap-1.5" role="img" aria-label={`${held} of ${h.keys} keys found`}>
              {Array.from({ length: h.keys }, (_, i) => (
                <span key={i} className={`h-2 flex-1 rounded-full ${i < held ? "bg-gold" : i === held ? "bg-line ring-[1.5px] ring-inset ring-gold" : "bg-line"}`} />
              ))}
            </div>
          </div>
        )}

        {h.joined ? (
          live ? (
            <PlayLink href={`/play?hunt=${h.id}`} className="flex h-14 items-center justify-center gap-2 rounded-2xl bg-gold text-lg font-extrabold text-ink hover:bg-gold-hover">
              {Icon.play()}
              Continue the hunt
            </PlayLink>
          ) : (
            <p className="rounded-2xl border-[1.5px] border-gold px-4 py-3.5 text-center font-bold text-gold">
              You&apos;re in. The keys open {h.phase === "paused" ? "again at 9 am" : `on ${span(h.startsAt, h.endsAt).split(" –")[0]}`}.
            </p>
          )
        ) : (
          <form action={joinHunt} className="flex flex-col gap-2">
            <input type="hidden" name="hunt" value={h.id} />
            <JoinButton className="flex h-14 w-full items-center justify-center gap-2 rounded-2xl bg-gold text-lg font-extrabold text-ink hover:bg-gold-hover">
              {Icon.play()}
              Join the hunt, free
            </JoinButton>
            <p className="text-center text-sm text-muted">
              <b className="text-[#3DD68C]">100% free: no entry fee, nothing to pay to win.</b>
              {!live && " Joining now saves your place; nobody can open a key before the start."}
            </p>
          </form>
        )}
        {h.streamUrl && <WatchLive url={h.streamUrl} live={live} className="h-11 text-sm" />}
        <GuideLinks />
      </article>
    </section>
  );
}

/**
 * How to play and the rules, for players waiting for a hunt to open (owner, 18 Dec 2026: "include the how to play, the
 * rules, link in the lobby, so as they wait, they understand it").
 */
function GuideLinks() {
  return (
    <nav aria-label="How it works" className="grid grid-cols-2 gap-2.5">
      <Link href="/how-to-play" className="flex h-11 items-center justify-center rounded-xl bg-ink text-sm font-bold hover:bg-line">
        How to play
      </Link>
      <Link href="/rules" className="flex h-11 items-center justify-center rounded-xl bg-ink text-sm font-bold hover:bg-line">
        Hunt rules
      </Link>
    </nav>
  );
}

/** The top card when you're not in a live hunt (owner, 7 Nov 2026: free roam at the top when there's no hunt). */
function FreeRoamHero({ resting }: { resting: boolean }) {
  return (
    <section aria-label="Free roam" className="overflow-hidden rounded-[28px] bg-ink-2 ring-[1.5px] ring-gold">
      <div className="relative h-40">
        <MapArt />
        <span className="absolute left-3 top-3 inline-flex items-center gap-1.5 rounded-full bg-ink px-3 py-1.5 text-xs font-bold">
          {Icon.pin}
          {resting ? "Your hunt is resting till 9 am" : "You're not in a live hunt"}
        </span>
      </div>
      <div className="flex flex-col gap-3 p-5">
        <div>
          <h1 className="font-display text-3xl font-extrabold leading-none">Free roam</h1>
          <p className="mt-1.5 text-muted">Explore from where you are: the Lamp&apos;s Detours, roadside games, rides and finds.</p>
        </div>
        <PlayLink href="/play" className="flex h-14 items-center justify-center gap-2 rounded-2xl bg-gold text-lg font-extrabold text-ink hover:bg-gold-hover">
          {Icon.play()}
          Play free roam
        </PlayLink>
        <GuideLinks />
      </div>
    </section>
  );
}

/** Free roam in the sidebar, beside a hunt (owner, 18 Dec 2026: "free roam, can be on the right as a sidebar"). */
function FreeRoamCard({ resting }: { resting: boolean }) {
  return (
    <section aria-label="Free roam" className="overflow-hidden rounded-[22px] bg-ink-2">
      <div className="relative h-28">
        <MapArt />
        {resting && <span className="absolute left-3 top-3 rounded-full bg-ink px-3 py-1.5 text-xs font-bold">Your hunt rests till 9 am</span>}
      </div>
      <div className="flex flex-col gap-3 p-4">
        <div>
          <h2 className="font-display text-xl font-extrabold leading-none">Free roam</h2>
          <p className="mt-1 text-sm text-muted">Off the hunt: the Lamp&apos;s Detours, road games, rides and finds.</p>
        </div>
        <PlayLink href="/play" className="flex h-12 items-center justify-center gap-2 rounded-2xl border-[1.5px] border-gold font-extrabold text-gold hover:bg-gold hover:text-ink">
          {Icon.play(16)}
          Play free roam
        </PlayLink>
      </div>
    </section>
  );
}

/** A hunt in the list: what it is, how it stands, and Join (or the way back in). */
function HuntCard({ h, extra }: { h: HuntSummary; extra?: Extra }) {
  const trailer = extra?.trailer ?? undefined;
  const thumb = extra?.pictures[0];
  const live = h.phase === "live";
  const action = h.phase === "ended" ? null : h.joined ? (
    <PlayLink href={`/play?hunt=${h.id}`} className="inline-flex h-11 shrink-0 items-center rounded-xl bg-gold px-4 font-extrabold text-ink hover:bg-gold-hover">
      {live ? "Continue" : "You're in"}
    </PlayLink>
  ) : (
    <form action={joinHunt} className="shrink-0">
      <input type="hidden" name="hunt" value={h.id} />
      <JoinButton className="h-11 rounded-xl border-[1.5px] border-gold px-4 font-extrabold text-gold hover:bg-gold hover:text-ink">
        Join free
      </JoinButton>
    </form>
  );
  return (
    <article className="flex flex-col gap-3 overflow-hidden rounded-[22px] bg-ink-2 p-3.5">
      {trailer && <TrailerVideo hunt={h} trailer={trailer} className="aspect-video w-full rounded-2xl" />}
      <div className="flex gap-3">
        {!trailer &&
          (thumb ? (
            // eslint-disable-next-line @next/next/no-img-element -- a story picture from Storage, shown as it is
            <img src={thumb} alt="" className="size-20 shrink-0 rounded-2xl object-cover" />
          ) : (
            <div className="flex size-20 shrink-0 items-center justify-center rounded-2xl bg-ink">
              <ChestArt size={56} glow={live} />
            </div>
          ))}
        <div className="flex min-w-0 flex-col gap-1.5">
          <div>
            {live ? (
              <LiveChip>Live</LiveChip>
            ) : (
              <span className="inline-flex rounded-full bg-line px-2.5 py-1 text-[11px] font-extrabold uppercase tracking-wider">{PHASE_LABEL[h.phase]}</span>
            )}
          </div>
          <h3 className="font-display text-lg font-extrabold leading-tight">{h.title}</h3>
          {h.test && (
            <p className="w-fit rounded-full bg-[#7C3AED]/25 px-2.5 py-0.5 text-[11px] font-extrabold uppercase tracking-wider text-[#C4B5FD] ring-1 ring-[#7C3AED]/60" data-test-hunt="">
              🧪 Test hunt · only admins can see it
            </p>
          )}
          <div className="flex flex-wrap gap-x-3 gap-y-1 text-[13px] text-muted">
            <span className="inline-flex items-center gap-1">
              {Icon.key}
              {h.keys} keys
            </span>
            <span className="inline-flex items-center gap-1">
              {Icon.people}
              {h.players} hunter{h.players === 1 ? "" : "s"}
            </span>
            <span className="inline-flex items-center gap-1">
              {Icon.clock}
              <HuntClock h={h} />
            </span>
          </div>
        </div>
      </div>
      {h.description && <p className="text-sm text-muted">{h.description}</p>}
      <div className="flex items-center gap-3">
        <p className="flex min-w-0 flex-1 items-center gap-1.5 text-[13px] text-muted">
          {Icon.trophy}
          <span className="min-w-0">
            <b className="text-paper">{h.prize}</b> · {h.winners} winner{h.winners === 1 ? "" : "s"}
          </span>
        </p>
        {action}
      </div>
      <p className="text-xs text-muted">
        {h.phase === "upcoming"
          ? `Starts ${when(h.startsAt)}`
          : live
            ? `${h.allDay ? "Hunting round the clock" : "Hunting 9 am – 9 pm daily"} · ends ${when(h.endsAt)}`
            : h.phase === "paused"
              ? `Resting for the night: back at 9 am (Lagos time) · ends ${when(h.endsAt)}`
              : `Ended ${when(h.endsAt)}`}
      </p>
      {h.streamUrl && h.phase !== "ended" && <WatchLive url={h.streamUrl} live={live} className="h-11 text-sm" />}
    </article>
  );
}

async function LobbyBody({ player }: { player: Player }) {
  const hunts = (await listHunts()).sort((x, y) => ORDER[x.phase] - ORDER[y.phase]);
  const open = hunts.filter((h) => h.phase !== "ended");
  const [extras, held] = await Promise.all([
    extrasOf(open.map((h) => h.id)),
    keysHeld(player.id, open.filter((h) => h.joined).map((h) => h.id)),
  ]);
  // The hunt in the big spot: the live one you're in, else the first open hunt (live, resting, then coming up).
  const featured = open.find((h) => h.joined && h.phase === "live") ?? open[0] ?? null;
  const others = open.filter((h) => h !== featured);
  const past = hunts.filter((h) => h.phase === "ended");
  const resting = open.some((h) => h.joined && h.phase === "paused");

  return (
    <div className="grid gap-5 pb-16 lg:grid-cols-[minmax(0,1fr)_340px] lg:items-start">
      {/* Every hunter, in a hunt or not (owner, 26 Dec 2026): a 💬 icon at the bottom right opens it as a drawer */}
      <LobbyChat />
      <div className="flex min-w-0 flex-col gap-5">
        {featured ? <FeaturedHunt h={featured} extra={extras.get(featured.id)} held={held.get(featured.id) ?? 0} /> : <FreeRoamHero resting={resting} />}

        {(others.length > 0 || !featured) && (
          <section aria-label="Hunts" className="flex flex-col gap-2.5">
            <div className="flex items-baseline justify-between">
              <h2 className="font-display text-xl font-extrabold">{featured ? "More hunts" : "Hunts"}</h2>
              {others.some((h) => h.phase === "live") && <span className="text-[13px] text-muted">{others.filter((h) => h.phase === "live").length} live</span>}
            </div>
            {others.length ? (
              others.map((h) => <HuntCard key={h.id} h={h} extra={extras.get(h.id)} />)
            ) : (
              <div className="flex items-center gap-3 rounded-[22px] border-[1.5px] border-dashed border-line p-4">
                <ChestArt size={52} glow={false} />
                <p className="text-sm text-muted">No hunts live yet. The next one will appear here with its prize, keys and start time.</p>
              </div>
            )}
          </section>
        )}

        <LastHuntBlock />
        <RerunPolls />
      </div>

      <aside aria-label="More to do" className="flex flex-col gap-4 lg:sticky lg:top-5">
        {/* On a desktop the hunt card's own links sit below the fold: the guide up here too */}
        {featured && (
          <section aria-label="New here" className="hidden flex-col gap-3 rounded-[22px] bg-ink-2 p-4 lg:flex">
            <div>
              <h2 className="font-display text-xl font-extrabold leading-none">New here?</h2>
              <p className="mt-1 text-sm text-muted">How the hunt works, in a few minutes&apos; read.</p>
            </div>
            <GuideLinks />
          </section>
        )}
        {featured && <FreeRoamCard resting={resting} />}

        <section className="grid grid-cols-2 gap-2.5">
          <ClanTile />
          <Link href="/look" className="flex min-h-28 flex-col gap-2.5 rounded-[20px] bg-ink-2 p-3.5 hover:bg-line">
            <span className="flex size-10 items-center justify-center rounded-xl bg-ink text-gold">{Icon.shirt}</span>
            <span className="font-display text-base font-extrabold">Your look</span>
            <span className="text-xs text-muted">Change your hunter</span>
          </Link>
        </section>

        {past.length > 0 && (
          <details className="group rounded-[18px] border-[1.5px] border-dashed border-line">
            <summary className="flex cursor-pointer list-none items-center gap-2.5 px-4 py-3.5 text-sm text-muted [&::-webkit-details-marker]:hidden">
              {Icon.past}
              <span className="flex-1">Past hunts ({past.length})</span>
              <span className="transition-transform group-open:rotate-90">{Icon.chevron}</span>
            </summary>
            <div className="flex flex-col gap-2.5 p-2.5 pt-0">
              {past.map((h) => (
                <HuntCard key={h.id} h={h} />
              ))}
            </div>
          </details>
        )}
      </aside>
    </div>
  );
}

/** The last hunt and its winners, out in the open (owner, 26 Dec 2026: "I didn't see the card of winners or the past hunt"). */
async function LastHuntBlock() {
  const [showcase, slots] = await Promise.all([loadShowcase(), (async () => (await (await createClient()).rpc("my_review_slots")).data)()]);
  const mine = (slots ?? []) as { hunt: string; review: unknown }[];
  return <LastHunt showcase={showcase} canReview={mine.some((s) => !s.review)} />;
}

/**
 * A past hunt's rerun poll, while it's open (owner, 26 Dec 2026: "create a poll page on loota… also, in the previous hunt
 * in the lobby"): out in the open, not folded away with the past hunts.
 */
async function RerunPolls() {
  const { data } = await (await createClient()).rpc("rerun_polls_open");
  const polls = (data ?? []) as { hunt: string; title: string; closesAt: string; nextAt: string | null; votes: number; voted: boolean }[];
  const day = (iso: string) => new Date(iso).toLocaleDateString("en-NG", { timeZone: "Africa/Lagos", weekday: "long", day: "numeric", month: "long" });
  if (!polls.length) return null;
  return (
    <>
      {polls.map((p) => (
        <Link
          key={p.hunt}
          href={`/rerun/${p.hunt}`}
          className="flex items-center gap-3.5 rounded-[22px] bg-ink-2 p-4 ring-1 ring-gold/50 hover:bg-line"
          data-rerun-card={p.hunt}
        >
          <span className="flex size-12 shrink-0 items-center justify-center rounded-xl bg-ink text-2xl" aria-hidden="true">
            🗳️
          </span>
          <span className="flex min-w-0 flex-1 flex-col gap-0.5">
            <span className="font-display text-base font-extrabold leading-tight">Do you want another treasure hunt?</span>
            <span className="text-xs text-muted">
              {p.voted ? "You've voted. See how others voted, or change yours." : `A brand new story${p.nextAt ? `, on ${day(p.nextAt)}` : ""}. Vote by ${day(p.closesAt)}.`}
              {p.votes > 0 && ` ${p.votes} ${p.votes === 1 ? "vote" : "votes"} so far.`}
            </span>
          </span>
          <span className={`shrink-0 rounded-lg px-3 py-2 text-sm font-bold ${p.voted ? "bg-ink text-paper" : "bg-gold text-ink"}`}>{p.voted ? "Results" : "Vote"}</span>
        </Link>
      ))}
    </>
  );
}

/** The player's clan, or the offer to start or join one (owner, 31 Oct 2026: "clan up or solo"). */
async function ClanTile() {
  const { data } = await (await createClient()).rpc("my_clan");
  const mine = data as { clan: { name: string; crest: string; colour: string } | null; members?: unknown[] } | null;
  const clan = mine?.clan;
  return (
    <Link
      href="/clan"
      className="flex min-h-28 flex-col gap-2.5 rounded-[20px] bg-ink-2 p-3.5 hover:bg-line"
      style={clan ? { boxShadow: `inset 0 0 0 1.5px ${clan.colour}` } : undefined}
      aria-label={clan ? `Your clan: ${clan.name}` : "Clan up"}
    >
      <span className="flex size-10 items-center justify-center rounded-xl bg-ink text-xl text-gold">{clan ? <span aria-hidden="true">{clan.crest}</span> : Icon.shield}</span>
      <span className="truncate font-display text-base font-extrabold">{clan ? clan.name : "Clan up"}</span>
      <span className="text-xs text-muted">{clan ? `${mine?.members?.length ?? 1} of 5 hunters` : "Hunt with up to 4 friends"}</span>
    </Link>
  );
}

export const metadata: Metadata = { title: "Lobby · Loota" };

export default function LobbyPage() {
  return (
    <div className="flex min-h-screen flex-col">
      <Suspense fallback={<LobbyFallback />}>
        <Lobby />
      </Suspense>
    </div>
  );
}

function LobbyFallback() {
  return (
    <header className="flex items-center justify-between border-b border-line px-4 py-3">
      <Logo />
      <span className="text-muted">Loading…</span>
    </header>
  );
}

async function Lobby() {
  const player = await getPlayer();
  if (!player) redirect("/login?next=/lobby");
  if (!player.home) redirect("/onboarding");

  return (
    <>
      <header className="border-b border-line">
        <div className="mx-auto flex max-w-6xl items-center gap-2.5 px-4 py-3">
          <Logo />
          <Link
            href="/play?coins=1"
            className="ml-auto inline-flex h-10 items-center gap-1.5 rounded-full bg-ink-2 px-3.5 font-bold ring-1 ring-line hover:ring-gold"
            aria-label={`${player.coins} coins: ${COINS_FREE ? "get more free" : "buy more"}`}
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#F4B41A" strokeWidth="2.4" aria-hidden="true">
              <circle cx="12" cy="12" r="8.5" />
            </svg>
            {player.coins.toLocaleString("en-NG")}
            {COINS_FREE && <span className="rounded-full bg-[#3DD68C] px-2 text-[11px] font-extrabold leading-5 text-ink">+ FREE</span>}
          </Link>
          <form action={logOut}>
            <button type="submit" className="h-10 rounded-xl border-[1.5px] border-line px-3 text-sm text-muted hover:border-muted hover:text-paper">
              Log out
            </button>
          </form>
        </div>
      </header>

      <LeaveFullscreen />
      <main className="mx-auto flex w-full max-w-6xl flex-col gap-5 px-4 pb-10 pt-5">
        <section className="flex items-center gap-3">
          <div className="flex size-13 shrink-0 items-end justify-center overflow-hidden rounded-2xl bg-map">
            <HunterFigure look={player.look} width={30} label={`${player.username}'s hunter`} />
          </div>
          <div className="flex min-w-0 flex-1 flex-col">
            <span className="text-[13px] text-muted">Welcome back, hunter</span>
            <span className="break-all font-display text-[22px] font-extrabold leading-tight">{player.username}</span>
          </div>
        </section>

        <LobbyBody player={player} />

        {player.isAdmin && (
          <Link href="/admin" className="self-start text-sm font-bold text-gold hover:underline">
            Owner tools: create and publish hunts →
          </Link>
        )}
      </main>
    </>
  );
}
