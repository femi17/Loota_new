import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";
import { Logo } from "@/components/Logo";
import { stopTokenOk } from "@/lib/reminders";
import { stopReminders } from "./actions";

export const metadata: Metadata = { title: "Hunt reminders · Loota", robots: { index: false } };

type Params = Promise<{ u?: string; t?: string; done?: string }>;

/**
 * /stop-emails?u=<player>&t=<token>: the "Stop hunt reminders" link at the foot of each reminder email
 * (src/lib/reminders.ts). Asks first, with a button, because link checkers in mail apps open links on their own.
 */
export default function StopEmailsPage({ searchParams }: { searchParams: Params }) {
  return (
    <div className="flex min-h-screen flex-col">
      <header className="border-b border-line">
        <div className="mx-auto flex max-w-xl items-center px-4 py-4">
          <Logo />
        </div>
      </header>
      <main className="mx-auto flex w-full max-w-xl flex-col gap-4 px-4 py-10">
        <Suspense fallback={<p className="text-muted">Loading…</p>}>
          <Stop searchParams={searchParams} />
        </Suspense>
      </main>
    </div>
  );
}

async function Stop({ searchParams }: { searchParams: Params }) {
  const { u = "", t = "", done } = await searchParams;
  if (!stopTokenOk(u, t)) {
    return (
      <>
        <h1 className="font-display text-3xl font-extrabold">This link doesn&apos;t work</h1>
        <p className="text-muted">Open the link from the latest Loota email again, or write to us and we&apos;ll stop the reminders for you.</p>
      </>
    );
  }
  if (done === "1") {
    return (
      <>
        <h1 className="font-display text-3xl font-extrabold">Done: no more hunt reminders</h1>
        <p className="text-muted">You won&apos;t get reminder emails before hunts. If you win a prize, we&apos;ll still email you your prize code.</p>
        <Link href="/lobby" className="self-start font-bold text-gold hover:underline">
          Go to the lobby →
        </Link>
      </>
    );
  }
  return (
    <>
      <h1 className="font-display text-3xl font-extrabold">Stop hunt reminders?</h1>
      <p className="text-muted">We email you the evening before a hunt opens and half an hour before it starts. You can stop these here.</p>
      <form action={stopReminders}>
        <input type="hidden" name="u" value={u} />
        <input type="hidden" name="t" value={t} />
        <button type="submit" className="h-12 rounded-2xl bg-gold px-6 font-bold text-ink hover:bg-gold-hover">
          Stop hunt reminders
        </button>
      </form>
    </>
  );
}
