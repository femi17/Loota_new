import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Logo } from "@/components/Logo";
import { FormMessage } from "@/components/FormField";
import { getPlayer } from "@/lib/player";
import { createAdminClient } from "@/lib/supabase/admin";
import { questionStock, refillRequest } from "@/lib/question-stock";
import { retireQuestion, swapNow } from "./actions";

export const metadata: Metadata = { title: "Questions · Owner tools · Loota" };

type Search = Promise<{ message?: string; error?: string; q?: string }>;

export default function QuestionsPage({ searchParams }: { searchParams: Search }) {
  return (
    <div className="min-h-screen">
      <header className="border-b border-line">
        <div className="mx-auto flex max-w-5xl items-center gap-4 px-4 py-4 sm:px-6">
          <Logo />
          <span className="text-muted">Questions</span>
          <Link href="/admin" className="ml-auto text-sm font-bold text-gold">
            Back to owner tools
          </Link>
        </div>
      </header>
      <Suspense fallback={<p className="p-6 text-muted">Loading…</p>}>
        <Questions searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

type Found = { id: number; category: string; difficulty: number; prompt: string; choices: string[]; answer: number; source: string; status: string; served: number };
const SOURCE: Record<string, string> = { hand: "by hand", claude: "Claude (API)", "claude-code": "Claude Code", opentdb: "Open Trivia" };
const STATUS: Record<string, string> = { live: "In play", stock: "In stock", retired: "Retired" };

/**
 * The question library (owner, 3 Dec 2026): what's in play and in stock per category, how long the stock lasts, the
 * nightly swap, and a search to retire a bad question.
 */
async function Questions({ searchParams }: { searchParams: Search }) {
  const player = await getPlayer();
  if (!player) redirect("/login?next=/admin/questions");
  if (!player.isAdmin) redirect("/lobby");
  const { message, error, q = "" } = await searchParams;
  const stock = await questionStock();
  const low = stock.filter((s) => s.low);
  const words = q.trim().slice(0, 80);
  const { data: found } = words
    ? await createAdminClient()
        .from("trial_questions")
        .select("id, category, difficulty, prompt, choices, answer, source, status, served")
        .ilike("prompt", `%${words.replace(/[%_\\]/g, (c) => `\\${c}`)}%`)
        .order("status")
        .limit(20)
    : { data: [] };
  const total = stock.reduce((n, s) => n + s.row.live, 0);

  return (
    <main className="mx-auto flex max-w-5xl flex-col gap-8 px-4 py-8 sm:px-6">
      <FormMessage error={error} message={message} />

      <section className="flex flex-col gap-3 rounded-3xl bg-ink-2 p-6">
        <h1 className="font-display text-2xl font-extrabold">Question library</h1>
        <p className="text-sm text-muted">
          {total.toLocaleString("en-NG")} questions in play. A player never gets a question they&apos;ve seen while there&apos;s one they haven&apos;t. Every night at 2 a.m.
          the most-asked questions retire (their answers get around) and fresh ones come in from stock. &ldquo;General knowledge&rdquo; quizzes mix every category except
          Nigeria and Road rules, plus logic puzzles (about one question in eight). Sums, number patterns and logic puzzles are made up by the game itself, so they never
          run out and aren&apos;t in this list.
        </p>
        <p className="text-sm text-muted">
          Categories marked <b className="text-paper">Open Trivia</b> refill themselves from the free Open Trivia Database. The others are written by Claude Code: when one runs
          low, send Claude Code the line below and it writes, checks and loads them.
        </p>
        {low.length > 0 ? (
          <div role="alert" className="rounded-xl border border-gold/60 bg-[#3B2F0A] p-3 text-sm">
            <p className="font-bold text-gold">Running low: {low.map((s) => s.row.name).join(", ")}</p>
            <p className="mt-1 select-all font-mono text-xs text-paper">{refillRequest(low)}</p>
          </div>
        ) : (
          <p className="rounded-xl bg-[#1E9E62]/20 p-3 text-sm font-bold text-[#3DD68C]">Every category has enough questions.</p>
        )}
        <form action={swapNow}>
          <button type="submit" className="h-10 rounded-xl border-[1.5px] border-gold px-4 text-sm font-bold">
            Run tonight&apos;s swap now
          </button>
        </form>
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="font-display text-xl font-extrabold">Stock by category</h2>
        <div className="overflow-x-auto rounded-2xl border-[1.5px] border-line">
          <table className="w-full min-w-[640px] text-left text-sm">
            <thead className="text-muted">
              <tr className="border-b border-line">
                <th className="p-3 font-normal">Category</th>
                <th className="p-3 font-normal">In play</th>
                <th className="p-3 font-normal">In stock</th>
                <th className="p-3 font-normal">Retired</th>
                <th className="p-3 font-normal">Asked (7 days)</th>
                <th className="p-3 font-normal">Refill</th>
                <th className="p-3 font-normal">State</th>
              </tr>
            </thead>
            <tbody>
              {stock.map(({ row, label, low: isLow }) => (
                <tr key={row.id} className="border-b border-line last:border-0" data-category={row.id}>
                  <td className="p-3 font-bold">{row.name}</td>
                  <td className="p-3">
                    {row.live}
                    <span className="text-muted"> / {row.live_target}</span>
                  </td>
                  <td className="p-3">{row.stock}</td>
                  <td className="p-3">{row.retired}</td>
                  <td className="p-3">{row.served_7d}</td>
                  <td className="p-3 text-muted">{row.auto_refill ? "Open Trivia" : "Claude Code"}</td>
                  <td className={`p-3 font-bold ${isLow ? "text-gold" : "text-muted"}`}>{label}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="font-display text-xl font-extrabold">Find a question</h2>
        <p className="text-sm text-muted">A wrong, unclear or unsuitable question? Find it and retire it: it&apos;s kept, but never asked again.</p>
        <form className="flex flex-wrap gap-2">
          <input name="q" defaultValue={words} placeholder="Words from the question" aria-label="Words from the question" className="h-11 min-w-0 flex-1 basis-64 rounded-xl border-[1.5px] border-line bg-ink px-3 text-paper outline-none focus:border-gold" />
          <button type="submit" className="h-11 rounded-xl bg-gold px-4 font-bold text-ink">
            Find
          </button>
        </form>
        {words && !(found ?? []).length && <p className="text-muted">No question with &ldquo;{words}&rdquo;.</p>}
        {((found ?? []) as Found[]).map((f) => (
          <div key={f.id} className="flex flex-wrap items-center gap-3 rounded-2xl border-[1.5px] border-line p-4 text-sm">
            <div className="min-w-0 flex-1">
              <p className="font-bold">{f.prompt}</p>
              <p className="text-muted">
                Answer: <span className="text-paper">{f.choices[f.answer]}</span> · {f.category}, level {f.difficulty} · {SOURCE[f.source] ?? f.source} · {STATUS[f.status] ?? f.status} ·
                asked {f.served} times
              </p>
            </div>
            {f.status !== "retired" && (
              <form action={retireQuestion}>
                <input type="hidden" name="id" value={f.id} />
                <input type="hidden" name="q" value={words} />
                <button type="submit" className="h-10 rounded-xl border-[1.5px] border-danger px-4 font-bold text-danger-text">
                  Retire
                </button>
              </form>
            )}
          </div>
        ))}
      </section>
    </main>
  );
}
