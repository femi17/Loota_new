"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import type { HuntStoryView } from "@/game/hunt";
import { createClient } from "@/lib/supabase/client";

/** The scroll remembers the chapter each hunter was reading, per hunt (a convenience: fine if storage is off). */
const chapterKey = (hunt: string) => `loota_story_page_${hunt}`;
const seenKey = (hunt: string) => `loota_story_seen_${hunt}`;
const recall = (key: string) => {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
};
const remember = (key: string, value: string) => {
  try {
    localStorage.setItem(key, value);
  } catch {
    // Storage off (a private window): the scroll just starts at the beginning.
  }
};
/** How many chapters are open now (the server sends text only for those). */
const openCount = (story: HuntStoryView | null) => story?.chapters.filter((c) => c.paragraphs.length > 0).length ?? 0;

/** The hunt's story from the game's server; null: not a story hunt; undefined: offline for a moment (try again later). */
async function storyOf(hunt: string): Promise<HuntStoryView | null | undefined> {
  try {
    const res = await fetch(`/api/hunt/story?hunt=${hunt}`);
    return res.ok ? ((await res.json()) as HuntStoryView) : null;
  } catch {
    return undefined;
  }
}

/**
 * A story hunt's story (owner, 31 Oct 2026), for the scroll: null while it's loading or when the hunt has no story.
 * Asked again when a key is earned (each key opens the next chapter), and every minute.
 */
export function useHuntStory(huntId: string | null) {
  const [loaded, setLoaded] = useState<{ hunt: string; story: HuntStoryView | null } | null>(null);
  const load = useCallback(() => {
    if (huntId) void storyOf(huntId).then((story) => story !== undefined && setLoaded({ hunt: huntId, story }));
  }, [huntId]);
  useEffect(() => {
    if (!huntId) return;
    let live = true;
    const ask = () => void storyOf(huntId).then((story) => live && story !== undefined && setLoaded({ hunt: huntId, story }));
    ask();
    const timer = setInterval(ask, 60_000);
    window.addEventListener("loota:key-earned", ask);
    window.addEventListener("loota:story-open", ask); // a page of the story found in the hunt city
    return () => {
      live = false;
      clearInterval(timer);
      window.removeEventListener("loota:key-earned", ask);
      window.removeEventListener("loota:story-open", ask);
    };
  }, [huntId]);
  const story = huntId && loaded?.hunt === huntId ? loaded.story : null;
  // A chapter not read yet on this phone (a new one has opened): the button glows until the scroll is opened.
  const [seenNow, setSeenNow] = useState(0);
  const opened = openCount(story);
  const unseen = !!huntId && opened > Math.max(seenNow, Number(recall(seenKey(huntId)) ?? 0));
  const seen = useCallback(() => {
    if (huntId) remember(seenKey(huntId), String(opened));
    setSeenNow(opened);
  }, [huntId, opened]);
  return { story, reload: load, unseen, seen };
}

export function ScrollIcon() {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M6 4h11a2 2 0 0 1 2 2v12" />
      <path d="M6 4a2 2 0 0 0-2 2v1h4V6a2 2 0 0 0-2-2Z" />
      <path d="M8 7v11a2 2 0 0 0 2 2h9a2 2 0 0 0 2-2v-1H12v1a2 2 0 0 1-4 0" />
      <path d="M11 9h5M11 12h5" />
    </svg>
  );
}

type Chapter = HuntStoryView["chapters"][number];
/**
 * The pages: one a chapter (owner, 3 Nov 2026: "each chapter should just be 1 page, no next. If next, that means you go to
 * chapter 2"), and the intro a page of its own before Chapter 1 (owner, 24 Dec 2026: "separate the intro from chapter 1
 * so that it doesn't look too lengthy to read").
 */
type Page = Chapter & { opening: string[] };
function pagesOf(chapters: Chapter[]): Page[] {
  return chapters.map((c) => ({ ...c, opening: [] }));
}

const chapterName = (c: { n: number }, all: { n: number }[]) =>
  c.n === 0 ? "Intro" : all.length > 2 && c.n === all[all.length - 1].n ? "The end" : `Chapter ${c.n}`;

const opensWhen = (iso: string) =>
  new Date(iso).toLocaleString("en-NG", { weekday: "long", day: "numeric", month: "long", hour: "numeric", minute: "2-digit", timeZone: "Africa/Lagos" });

/** The scroll's text can't be selected, copied or long-pressed (owner, 31 Oct 2026: don't hand it to an AI in one paste). */
const noCopy = (e: { preventDefault: () => void }) => e.preventDefault();

/**
 * The story, on a scroll the hunter can open and close at any time (owner, 31 Oct 2026: "a scroll that user can always
 * open and close"): read chapter by chapter, each one opened by finding the key before it. Nothing in it is an answer; the answers are
 * dug out of it.
 */
export function StoryScroll({ huntId, story, onClose, reload }: { huntId: string; story: HuntStoryView; onClose: () => void; reload: () => void }) {
  const chapters = pagesOf(story.chapters);
  const [at, setAt] = useState(() => {
    const saved = Number(recall(chapterKey(huntId)));
    return Number.isInteger(saved) && saved >= 0 && saved < chapters.length ? saved : 0;
  });
  const page = useRef<HTMLDivElement>(null);
  const started = chapters.length > 0;
  // One page a chapter: the text steps down in size until the chapter fits the screen (never below 13 px; a long
  // one still scrolls then).
  const [fontPx, setFontPx] = useState(17);

  // Opened: ask for the newest chapters straight away.
  useEffect(() => {
    reload();
  }, [reload]);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const go = (i: number) => {
    setFontPx(17);
    setAt(i);
    remember(chapterKey(huntId), String(i));
    page.current?.scrollTo({ top: 0 });
  };

  const c = chapters[Math.min(at, chapters.length - 1)];
  const size = c ? c.opening.join(" ").length + c.paragraphs.join(" ").length : 0;
  useLayoutEffect(() => {
    const el = page.current;
    if (el && fontPx > 13 && el.scrollHeight > el.clientHeight + 1) setFontPx((p) => p - 1);
  }, [fontPx, at, size]);
  useEffect(() => {
    const onResize = () => setFontPx(17);
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, []);
  const locked = !!c && c.paragraphs.length === 0 && c.opening.length === 0;
  // How long this chapter is open on their screen, told every 5 s (owner, 23 Dec 2026: reaching a key's place without
  // reading its chapter is cheating: the police, 30 min, no bail; the server counts at most the time really passed)
  // (the intro's time counts for Key 1: the server weighs Key 1's reading against the intro and Chapter 1 together)
  const readN = c && !locked ? Math.max(1, c.n) : null;
  useEffect(() => {
    if (readN == null) return;
    const supabase = createClient();
    const tell = () => {
      if (document.visibilityState !== "visible") return;
      void supabase.rpc("chapter_reading", { p_hunt: huntId, p_n: readN }).then(() => undefined); // (sent only with .then)
    };
    tell();
    const t = window.setInterval(tell, 5000);
    return () => {
      window.clearInterval(t);
      tell();
    };
  }, [huntId, readN]);
  const prev = at > 0 ? chapters[at - 1] : null;
  const next = at < chapters.length - 1 ? chapters[at + 1] : null;

  return (
    <div
      className="pointer-events-auto fixed inset-0 z-50 flex select-none items-stretch justify-center bg-black/60 pt-[env(safe-area-inset-top)] [-webkit-touch-callout:none] sm:items-center sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-label="The story"
      onCopy={noCopy}
      onCut={noCopy}
      onContextMenu={noCopy}
      onDragStart={noCopy}
    >
      <div className="relative flex h-full w-full max-w-2xl flex-col sm:h-[88dvh]">
        {/* The scroll's top rod */}
        <div className="relative z-10 mx-auto h-4 w-full shrink-0 rounded-full bg-[linear-gradient(#8A5A2B,#5A3615)] shadow-[0_3px_6px_rgba(0,0,0,0.45)] sm:w-[104%]" aria-hidden="true" />
        <div className="-my-2 flex min-h-0 flex-1 flex-col bg-[radial-gradient(ellipse_at_50%_20%,#F7EBCF_0%,#EBD6A8_70%,#DDC290_100%)] text-[#3B2A16] shadow-[inset_0_0_40px_rgba(120,80,30,0.35)]">
          <div className="flex items-start gap-3 border-b border-[#3B2A16]/15 px-5 pb-2 pt-4 sm:pb-3 sm:pt-5">
            <div className="min-w-0 flex-1">
              <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#7A4E1F]">The story</p>
              <h2 className="font-display text-xl font-extrabold leading-tight sm:text-2xl">{story.title}</h2>
            </div>
            <button
              type="button"
              aria-label="Close the scroll"
              onClick={onClose}
              className="flex size-10 shrink-0 items-center justify-center rounded-full bg-[#3B2A16] text-lg font-bold text-[#F7EBCF]"
            >
              ✕
            </button>
          </div>

          {started && (
            <label className="flex items-center gap-2 border-b border-[#3B2A16]/15 px-5 py-2 text-sm">
              <span className="sr-only">Chapter</span>
              <select
                value={at}
                onChange={(e) => go(Number(e.target.value))}
                className="h-10 min-w-0 flex-1 rounded-lg border border-[#3B2A16]/30 bg-[#F7EBCF] px-2 font-bold text-[#3B2A16]"
              >
                {chapters.map((x, i) => (
                  <option key={x.n} value={i}>
                    {chapterName(x, chapters)} · {x.paragraphs.length ? x.title : `🔒 find Key ${x.withKey}`}
                  </option>
                ))}
              </select>
              <span className="shrink-0 text-xs text-[#7A4E1F]">
                {at + 1} of {chapters.length}
              </span>
            </label>
          )}

          <div ref={page} className="min-h-0 flex-1 overflow-y-auto px-5 py-4 font-serif leading-relaxed sm:px-8 sm:py-5" style={{ fontSize: `${fontPx}px` }}>
            {!started || !c ? (
              <div className="flex flex-col gap-3">
                <p className="italic">{story.logline}</p>
                <p className="rounded-xl bg-[#3B2A16]/10 p-3 text-sm not-italic">
                  The story opens with the hunt, at {opensWhen(story.opensAt)} (Lagos time). Each key you find opens the next chapter. Every answer is hidden in it.
                </p>
              </div>
            ) : locked ? (
              <div className="flex flex-col items-center gap-3 py-10 text-center" data-chapter={c.n} data-locked="true">
                <p className="text-4xl" aria-hidden="true">
                  🔒
                </p>
                <p className="font-display text-xl font-extrabold">{chapterName(c, chapters)}</p>
                <p className="text-sm">
                  This chapter opens when you find <b>Key {c.withKey}</b>. Keep hunting: the scroll glows when it&apos;s here.
                </p>
              </div>
            ) : (
              <article className="flex flex-col gap-[0.8em]" data-chapter={c.n}>
                <header>
                  <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#7A4E1F]">{chapterName(c, chapters)}</p>
                  <h3 className="font-display text-[1.25em] font-extrabold leading-snug">{c.title}</h3>
                  {c.setting && <p className="mt-1 text-sm italic text-[#5C4426]">{c.setting}</p>}
                </header>
                {c.opening.length > 0 && (
                  <div className="flex flex-col gap-[0.8em] border-b border-[#3B2A16]/15 pb-[0.8em] italic">
                    {c.opening.map((text, i) => (
                      <p key={i}>{text}</p>
                    ))}
                  </div>
                )}
                {c.paragraphs.map((text, i) => (
                  <p key={i}>{text}</p>
                ))}
              </article>
            )}
          </div>

          {/* To the chapter before, and to the next one only once it's open (a locked one is just named). */}
          {started && (prev || next) && (
            <div className="flex items-center gap-2 border-t border-[#3B2A16]/15 px-5 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
              {prev && (
                <button type="button" onClick={() => go(at - 1)} className="h-11 flex-1 rounded-xl border-[1.5px] border-[#3B2A16]/40 font-bold">
                  ‹ {chapterName(prev, chapters)}
                </button>
              )}
              {next &&
                (next.paragraphs.length > 0 ? (
                  <button type="button" onClick={() => go(at + 1)} className="h-11 flex-1 rounded-xl bg-[#3B2A16] font-bold text-[#F7EBCF]">
                    {chapterName(next, chapters)} ›
                  </button>
                ) : (
                  <p className="flex-1 text-center text-sm text-[#7A4E1F]" data-next-locked="true">
                    🔒 {chapterName(next, chapters)} opens when you find Key {next.withKey}
                  </p>
                ))}
            </div>
          )}
        </div>
        {/* The scroll's bottom rod */}
        <div className="relative z-10 mx-auto h-4 w-full shrink-0 rounded-full bg-[linear-gradient(#8A5A2B,#5A3615)] shadow-[0_-3px_6px_rgba(0,0,0,0.35)] sm:w-[104%]" aria-hidden="true" />
      </div>
    </div>
  );
}
