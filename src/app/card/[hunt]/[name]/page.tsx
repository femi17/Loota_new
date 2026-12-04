import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { Logo } from "@/components/Logo";
import { huntCard, ordinalOf, type HuntCard } from "@/lib/hunt-card";

type Params = Promise<{ hunt: string; name: string }>;

/** What the card says, in a sentence (the shared link's title and description). */
function sentence(c: HuntCard) {
  if (c.winner && c.won) return `${c.name} won ${c.won} in Loota's treasure hunt`;
  if (c.winner) return `${c.name} won Loota's treasure hunt`;
  if (c.place) return `${c.name} found all ${c.keys} keys, ${ordinalOf(c.place)} of ${c.hunters} ${c.hunters === 1 ? "hunter" : "hunters"}`;
  return `${c.name} is hunting: ${c.keysHeld} of ${c.keys} keys`;
}

const origin = async () => {
  const h = await headers();
  return `${h.get("x-forwarded-proto") ?? "https"}://${h.get("x-forwarded-host") ?? h.get("host") ?? "www.playloota.com"}`;
};

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { hunt, name } = await params;
  const card = await huntCard(hunt, decodeURIComponent(name));
  if (!card) return { title: "Loota" };
  const base = await origin();
  const path = `/card/${card.hunt}/${encodeURIComponent(card.name)}`;
  const title = `${sentence(card)} · Loota`;
  const description = "A treasure hunt on a real map: crack riddles, travel real roads and race other hunters to the keys. Free to play.";
  return {
    title,
    description,
    openGraph: { title, description, url: `${base}${path}`, siteName: "Loota", type: "website", images: [{ url: `${base}${path}/image?f=og`, width: 1200, height: 630 }] },
    twitter: { card: "summary_large_image", title, description, images: [`${base}${path}/image?f=og`] },
  };
}

/** A hunter's share card (owner, 4 Dec 2026): the page a shared link opens, with the way in for newcomers. */
export default function CardPage({ params }: { params: Params }) {
  return (
    <div className="flex min-h-screen flex-col">
      <header className="px-6 py-5">
        <Logo />
      </header>
      <Suspense fallback={<p className="p-6 text-muted">Loading…</p>}>
        <Card params={params} />
      </Suspense>
    </div>
  );
}

async function Card({ params }: { params: Params }) {
  const { hunt, name } = await params;
  const card = await huntCard(hunt, decodeURIComponent(name));
  if (!card) notFound();
  const path = `/card/${card.hunt}/${encodeURIComponent(card.name)}`;
  return (
    <main className="mx-auto flex w-full max-w-md flex-col items-center gap-5 px-4 pb-16 text-center">
      {/* eslint-disable-next-line @next/next/no-img-element -- drawn on the server per hunter */}
      <img src={`${path}/image`} alt={sentence(card)} width={1080} height={1350} className="w-full rounded-3xl shadow-2xl ring-1 ring-line" />
      <h1 className="font-display text-2xl font-extrabold">{sentence(card)}.</h1>
      <p className="text-muted">
        Loota is a treasure hunt on a real map: crack the riddle, travel there on real roads by foot, okada, bus or plane, and race other hunters to the keys.
        Free to play on your phone.
      </p>
      <Link href="/signup" className="flex h-12 w-full items-center justify-center rounded-2xl bg-gold font-display text-lg font-extrabold text-ink">
        Create your hunter, free
      </Link>
      <Link href="/rules" className="text-sm font-bold text-gold">
        How prize hunts work
      </Link>
    </main>
  );
}
