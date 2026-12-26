import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Logo } from "@/components/Logo";
import { getPlayer } from "@/lib/player";
import { createClient } from "@/lib/supabase/server";
import { ReviewForm, type Slot } from "./ReviewForm";

export const metadata: Metadata = { title: "Your review · Loota", robots: { index: false } };

/**
 * Where a hunt's prize winners write a review (owner, 26 Dec 2026: "a place for past winners to leave a review… use the
 * reviews on the landing page, and share their card"). An admin approves each one before it shows (/admin/prizes).
 */
export default function ReviewPage() {
  return (
    <div className="flex min-h-screen flex-col">
      <header className="border-b border-line">
        <div className="mx-auto flex max-w-xl items-center justify-between px-4 py-4">
          <Logo />
          <Link href="/lobby" className="text-sm font-bold text-muted hover:text-paper">
            Lobby →
          </Link>
        </div>
      </header>
      <main className="mx-auto flex w-full max-w-xl flex-col gap-5 px-4 py-8">
        <Suspense fallback={<p className="text-muted">Loading…</p>}>
          <Reviews />
        </Suspense>
      </main>
    </div>
  );
}

async function Reviews() {
  const player = await getPlayer();
  if (!player) redirect("/login?next=/review");
  const { data } = await (await createClient()).rpc("my_review_slots");
  const slots = (data ?? []) as Slot[];
  if (!slots.length) {
    return (
      <section className="flex flex-col gap-3 rounded-[22px] bg-ink-2 p-5" data-review-none="">
        <h1 className="font-display text-2xl font-extrabold">Reviews are from our winners</h1>
        <p className="text-muted">Find every key first in a prize hunt, and you can tell other hunters what it was like here.</p>
        <Link href="/lobby" className="flex h-12 items-center justify-center rounded-xl bg-gold px-5 font-bold text-ink">
          Go to the lobby
        </Link>
      </section>
    );
  }
  return (
    <>
      <div className="flex flex-col gap-2">
        <p className="text-sm font-bold uppercase tracking-wide text-gold">Winner&apos;s review</p>
        <h1 className="font-display text-3xl font-extrabold leading-tight">Congratulations, {player.username}!</h1>
        <p className="text-muted">Tell other hunters what it was like. Your review and your hunt card go on Loota&apos;s front page once we&apos;ve read it.</p>
      </div>
      {slots.map((s) => (
        <ReviewForm key={s.hunt} slot={s} name={player.username ?? ""} />
      ))}
    </>
  );
}
