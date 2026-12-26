import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Logo } from "@/components/Logo";
import { createClient } from "@/lib/supabase/server";
import { RerunVote, type RerunPoll } from "./RerunVote";

export const metadata: Metadata = { title: "Another treasure hunt? · Loota", robots: { index: false } };

type Params = Promise<{ hunt: string }>;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * /rerun/<hunt>: the rerun poll after a hunt (owner, 26 Dec 2026: "create a poll page on loota, so user can participate
 * and choose if they want a rerun or not, and if they would participate"). Signed-in hunters vote (and can change it
 * while it's open); the totals show once you've voted, or when it has closed. Linked from the lobby and the email.
 */
export default function RerunPage({ params }: { params: Params }) {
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
          <Poll params={params} />
        </Suspense>
      </main>
    </div>
  );
}

async function Poll({ params }: { params: Params }) {
  await connection(); // per visitor (signed in or not, voted or not), never prerendered
  const { hunt } = await params;
  if (!UUID.test(hunt)) notFound();
  const supabase = await createClient();
  const { data } = await supabase.rpc("rerun_poll", { p_hunt: hunt });
  const poll = data as RerunPoll | null;
  if (!poll) notFound();
  return <RerunVote initial={poll} />;
}
