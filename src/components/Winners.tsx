import Link from "next/link";
import { createAdminClient } from "@/lib/supabase/admin";
import { prizeAmount } from "@/game/share-card";

/**
 * The winners of the latest hunts, with their share cards and approved reviews (owner, 26 Dec 2026: "a place for past
 * winners to leave a review… use the reviews on the landing page, and share their card"; "I didn't see the card of
 * winners or the past hunt"). Only what's public already: hunter names, places and the hunt (winners_showcase).
 */
export type Showcase = {
  hunt: string;
  title: string;
  prize: string;
  endsAt: string;
  hunters: number;
  winners: { place: number; name: string; review: { body: string; rating: number } | null }[] | null;
}[];

export async function loadShowcase(): Promise<Showcase> {
  const { data } = await createAdminClient().rpc("winners_showcase");
  return ((data ?? []) as Showcase).filter((h) => h.winners?.length);
}

const medal = (place: number) => (place === 1 ? "🥇" : place === 2 ? "🥈" : place === 3 ? "🥉" : "🏅");
const cardPath = (hunt: string, name: string) => `/card/${hunt}/${encodeURIComponent(name)}`;

function Stars({ n }: { n: number }) {
  return (
    <span className="text-gold" aria-label={`${n} out of 5`}>
      {"★".repeat(n)}
      <span className="text-line">{"★".repeat(5 - n)}</span>
    </span>
  );
}

/** The landing page's winners: each one's share card, what they won, and their review once approved. */
export function WinnersSection({ showcase }: { showcase: Showcase }) {
  const all = showcase.flatMap((h) => (h.winners ?? []).map((w) => ({ ...w, h }))).slice(0, 6);
  if (!all.length) return null;
  return (
    <ul className="flex flex-wrap justify-center gap-5 sm:justify-start" data-winners="">
      {all.map(({ h, ...w }) => {
        const won = prizeAmount(h.prize);
        return (
          <li key={`${h.hunt}:${w.name}`} className="flex w-[min(100%,250px)] flex-col gap-3 rounded-3xl bg-ink-2 p-4 ring-1 ring-line/60" data-winner-card={w.name}>
            <Link href={cardPath(h.hunt, w.name)} className="block overflow-hidden rounded-2xl ring-1 ring-line">
              {/* eslint-disable-next-line @next/next/no-img-element -- drawn on the server per hunter */}
              <img src={`${cardPath(h.hunt, w.name)}/image`} alt={`${w.name}'s card: ${medal(w.place)} in ${h.title}`} width={1080} height={1350} loading="lazy" className="h-auto w-full" />
            </Link>
            <p className="font-bold">
              {medal(w.place)} {w.name}
              <span className="font-normal text-muted">
                {" "}
                won {won ?? "a prize"} in {h.title}
              </span>
            </p>
            {w.review && (
              <blockquote className="flex flex-col gap-1 border-l-2 border-gold pl-3 text-sm leading-relaxed">
                <Stars n={w.review.rating} />
                <p>&ldquo;{w.review.body}&rdquo;</p>
              </blockquote>
            )}
          </li>
        );
      })}
    </ul>
  );
}

/**
 * The lobby's last hunt, out in the open: who won it (each name opens their share card), their reviews, and for a
 * winner who hasn't written one, the way to.
 */
export function LastHunt({ showcase, canReview }: { showcase: Showcase; canReview: boolean }) {
  const h = showcase[0];
  if (!h?.winners?.length) return null;
  const reviews = h.winners.filter((w) => w.review);
  return (
    <section aria-label="The last hunt" className="flex flex-col gap-3 rounded-[22px] bg-ink-2 p-4 ring-1 ring-line" data-last-hunt={h.hunt}>
      <div className="flex items-start gap-3.5">
        <span className="flex size-12 shrink-0 items-center justify-center rounded-xl bg-ink text-2xl" aria-hidden="true">
          🏆
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-xs font-bold uppercase tracking-wide text-gold">The last hunt</p>
          <h2 className="font-display text-base font-extrabold leading-tight">{h.title}</h2>
          <p className="text-xs text-muted">
            {h.hunters.toLocaleString("en-NG")} hunters · {h.winners.length} found every key
          </p>
        </div>
      </div>
      <ul className="flex flex-wrap gap-2">
        {h.winners.map((w) => (
          <li key={w.name}>
            <Link href={cardPath(h.hunt, w.name)} className="flex h-10 items-center gap-1.5 rounded-xl bg-ink px-3 text-sm font-bold ring-1 ring-line hover:ring-gold/60" data-winner-link={w.name}>
              {medal(w.place)} {w.name}
              <span className="text-xs font-normal text-muted">· see the card</span>
            </Link>
          </li>
        ))}
      </ul>
      {reviews.map((w) => (
        <blockquote key={w.name} className="flex flex-col gap-1 border-l-2 border-gold pl-3 text-sm">
          <p>&ldquo;{w.review!.body}&rdquo;</p>
          <footer className="text-xs text-muted">
            <Stars n={w.review!.rating} /> {w.name}
          </footer>
        </blockquote>
      ))}
      {canReview && (
        <Link href="/review" className="flex h-11 items-center justify-center rounded-xl bg-gold px-4 font-bold text-ink" data-review-cta="">
          You won! Tell other hunters what it was like
        </Link>
      )}
    </section>
  );
}
