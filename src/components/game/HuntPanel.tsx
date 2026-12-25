"use client";

import { useEffect, useRef, useState, type ReactNode, type RefObject } from "react";
import { LootaLogo } from "@/components/Logo";
import { cardPath, prizeAmount, shareText } from "@/game/share-card";
import { createClient } from "@/lib/supabase/client";
import {
  ordinal,
  type AnswerResult,
  type BoardRow,
  type Bonus,
  type HuntRecap,
  type HuntStoryView,
  type FeedEvent,
  type HuntFeed,
  type HuntState,
  type SearchResult,
  type AnyTrialView,
  type RiddleClock,
  type TrialView,
  type KeyTime,
  type KeyTimes,
  huntResumesAt,
} from "@/game/hunt";
import { KeyTimer } from "./KeyTimer";
import type { LngLat } from "@/game/geo";
import type { Place } from "@/game/places";
import { PlaceSearch } from "./PlaceSearch";
import { toast } from "./NewsToasts"; // hunt news shows on the map's news strip
import { PuzzleTrial, preloadWords } from "./puzzles/lazy";
import { cue } from "@/game/sound";
import { Confetti } from "./Confetti";
import { Celebration } from "./Celebration";
import { StoryScene } from "./StoryScene";
import { defaultBeat, taunt, type StoryBeat, type StoryLine } from "@/game/story";

/** What the hunt panel needs from the map. */
export type HuntActions = {
  /** Check for the key where the hunter stands (also saves the position). */
  search: (hunt: string) => Promise<SearchResult | null>;
  /** Move the hunter to a spot the server has recorded. */
  placeAt: (lng: number, lat: number) => void;
  /** Hold the hunter still during a Key Trial. */
  setFrozen: (frozen: boolean) => void;
  say: (text: string, alert?: boolean) => void;
  /** Which way and how far a spot is from the hunter, as the screen shows it (bearing in degrees, 0 = up). */
  pointer: (lng: number, lat: number) => { bearing: number; metres: number };
  /** Hold the hunter still until they've named the riddle's place (the riddle clock). */
  setHold: (hold: boolean) => void;
  /** Plan the way to a place (the journey planner, as the directions button does). */
  goTo: (place: Place) => void;
  /** Where the hunter is. */
  where: () => LngLat;
  /** Ask the police now (an arrest just made: the cell, on screen). */
  lawNow: () => void;
};

const ANSWER_MS = 15_000;
const CYCLE_MS = 75_000; // 15 s to answer, then a 60 s wait

/** The riddle clock now, from the server's times: answering (s left), waiting (s left), locked or ready. */
function clockNow(c: (RiddleClock & { skew: number; at: number }) | null, now: number) {
  if (!c) return null;
  // A story hunt's trap (a wrong place: 3 to 10 minutes) runs straight to its end, no 15 s answer box: the riddle hunts'
  // 75 s cycle below showed a frozen "Name the place 15s" in its place, and no countdown (owner, 24 Dec 2026)
  if (c.story) {
    if (c.phase !== "wait") return { phase: c.phase, left: 0 };
    const left = Math.ceil((Date.parse(c.until) - (Math.max(now, c.at) + c.skew)) / 1000);
    return left > 0 ? { phase: "wait" as const, left } : { phase: "open" as const, left: 0 };
  }
  if (c.phase !== "answer" && c.phase !== "wait") return { phase: c.phase, left: 0 };
  const start = c.phase === "answer" ? Date.parse(c.endsAt) - ANSWER_MS : Date.parse(c.until) - CYCLE_MS;
  // The card's clock ticks once a second and can lag while the map loads: never older than the server's answer.
  const since = Math.max(0, Math.max(now, c.at) + c.skew - start);
  const e = since % CYCLE_MS;
  return e < ANSWER_MS ? { phase: "answer" as const, left: Math.ceil((ANSWER_MS - e) / 1000) } : { phase: "wait" as const, left: Math.ceil((CYCLE_MS - e) / 1000) };
}

const FEED_MS = 6000;
/** A finish with no place: staff, their families and test accounts play but aren't in the prize race (the rules). */
const NOT_IN_RACE = "Your account isn't in the prize race, so you finish without a place.";
const far = (m: number) => (m >= 1000 ? `${(m / 1000).toFixed(1)} km` : `${m} m`);

/** A line of hunt news. */
function newsOf(e: FeedEvent) {
  const where = e.metres != null ? ` · ${far(e.metres)} from you` : "";
  if (e.kind === "key") return `🔑 ${e.who} found Key ${e.key}${where}`;
  if (e.kind === "relay") return `🗺️ ${e.who} opened a relay chest: a clue toward Key ${e.key}${where}`;
  if (e.kind === "trial") return `⚔️ ${e.who} is in the Key ${e.key} trial${where}`;
  if (e.kind === "finished") return `🏁 ${e.who} finished ${ordinal(e.place ?? 0)}!`;
  if (e.kind === "first") return `🥇 ${e.who} was FIRST to Key ${e.key}! +100 coins`;
  if (e.kind === "showdown") return `⚔️ ${e.who} won a showdown at Key ${e.key}${e.text ? ` against ${e.text}` : ""}!`;
  return `👋 ${e.who} joined the hunt`;
}

type Ending =
  /** `correct`: a quiz's right answer (a puzzle has none to show). */
  | { kind: "failed"; reason: "wrong" | "timeout"; correct: string | null; saved: boolean }
  | { kind: "key"; keysHeld: number; keys: number; riddle: string; bonuses: Bonus[] }
  | { kind: "relay"; key: number; riddle: string }
  | { kind: "finished"; place: number; winner: boolean; bonuses: Bonus[] };

const BONUS_TEXT: Record<Bonus["kind"], string> = { first: "🥇 First to this key", golden: "✨ Golden minutes", showdown: "⚔️ Showdown won" };

const REFRESH_MS = 30_000;

/**
 * The hunt card (riddle, keys, Search here, leaderboard) and the Key Trial.
 * Answers are checked only by the server; this never knows them.
 */
/**
 * The trial on the map (owner, 18 Oct 2026: scenes in the world): the card tells the map as a trial begins
 * ("loota:trial", on), as each answer is right ("loota:trial-step") and how it ends ("loota:trial", off, with the
 * outcome); `scene` while the map shows it: the card steps aside and the questions sit in a strip at the bottom.
 */
const trialEvent = (detail: { on: boolean; outcome?: "key" | "relay" | "finished" | "failed" | "error" }) => window.dispatchEvent(new CustomEvent("loota:trial", { detail }));

export function HuntPanel({
  huntId,
  username = "",
  actions,
  onHide,
  scene = false,
  keeper = "The Keeper",
  inArea = false,
  storyHunt = false,
}: {
  huntId: string;
  /** The player's hunter name: their share card's link (owner, 4 Dec 2026). */
  username?: string;
  actions: RefObject<HuntActions | null>;
  onHide: () => void;
  scene?: boolean;
  /** Who asks the trial on the map (the key's place: the market woman, the guide, the Keeper of the Key…). */
  keeper?: string;
  /** In the key's area (the metal detector feels its heat): only then can you search (owner, 20 Oct 2026). */
  inArea?: boolean;
  /** A story hunt: each key found opens the next chapter of the story on the scroll (owner, 31 Oct 2026). */
  storyHunt?: boolean;
}) {
  const supabase = useRef(createClient()).current;
  const [state, setState] = useState<HuntState | null>(null);
  const [open, setOpen] = useState(true);
  const [feedback, setFeedback] = useState<{ text: string; hot: boolean } | null>(null);
  const [searching, setSearching] = useState(false);
  const [trial, setTrial] = useState<AnyTrialView | null>(null);
  const [ending, setEnding] = useState<Ending | null>(null);
  /** A story hunt finished: the story's outro, on a scroll before the reward (owner, 24 Dec 2026). */
  const [outro, setOutro] = useState<{ title: string; text: string } | null>(null);
  // All the keys (owner, 19 Nov 2026): confetti over the whole screen, from the Key Trial or a Wonder ("loota:all-keys")
  const [allKeys, setAllKeys] = useState<{ title: string; line: string } | null>(null);
  useEffect(() => {
    const onAll = (e: Event) => setAllKeys({ title: "All the keys!", line: (e as CustomEvent<{ line?: string }>).detail?.line ?? "You've finished the hunt!" });
    window.addEventListener("loota:all-keys", onAll);
    return () => window.removeEventListener("loota:all-keys", onAll);
  }, []);
  // The finish email (owner, 23 Nov 2026): sent once the panel shows the hunter finished, whatever brought the last key;
  // a winner's holds the prize code (src/lib/prize.ts). The server sends it once, so a reload only asks where it went.
  const finishedHere = !!state?.finishedAt;
  const [mailed, setMailed] = useState<{ status: string; to?: string; winner?: boolean } | null>(null);
  useEffect(() => {
    if (!finishedHere) return;
    let live = true;
    void fetch("/api/hunt/finish-email", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ hunt: huntId }) })
      .then((r) => r.json())
      .then((r: { status: string; to?: string; winner?: boolean }) => live && setMailed(r))
      .catch(() => undefined);
    return () => {
      live = false;
    };
  }, [finishedHere, huntId]);
  const prizeLine =
    mailed?.status === "sent"
      ? `We've emailed your prize code to ${mailed.to}. To claim: share your hunt card on your socials, then reply to that email with the link to your post. Once we've checked it, your win is confirmed.`
      : "The Loota team will email you about your prize.";
  // The story (owner, 24 Oct 2026: the Masquerade): a beat at the start, after each key, at a relay, at the finish.
  const [story, setStory] = useState<{ lines: StoryLine[]; mood: "sly" | "cross" | "beaten" } | null>(null);
  const [board, setBoard] = useState<BoardRow[] | null>(null);
  const [boardTimes, setBoardTimes] = useState<Map<string, KeyTime>>(new Map());
  const [feed, setFeed] = useState<HuntFeed | null>(null);
  // "🔥 N hunters are already in your key's area" is a hint, not a fixture (owner, 23 Dec 2026: "it should not stay,
  // treat as only a hint"): it shows for a few seconds when the count first appears or rises (or after a new key), then goes.
  const [areaHint, setAreaHint] = useState(0);
  const areaSeen = useRef<{ key: number; n: number }>({ key: -1, n: 0 });
  const areaCount = feed?.inMyArea ?? 0;
  const areaKey = state?.keysHeld ?? -1;
  useEffect(() => {
    const seen = areaSeen.current;
    const rose = areaKey !== seen.key ? areaCount > 0 : areaCount > seen.n;
    areaSeen.current = { key: areaKey, n: areaCount };
    if (!rose) {
      setAreaHint(0); // the same or fewer: nothing new to say (and a re-run has cleared the timer, so never leave it up)
      return;
    }
    setAreaHint(areaCount);
    const t = setTimeout(() => setAreaHint(0), 8000);
    return () => clearTimeout(t);
  }, [areaCount, areaKey]);
  const [now, setNow] = useState(() => Date.now());
  const [revealed, setRevealed] = useState<string | null>(null); // the riddle being revealed (the start of the hunt)
  const [clock, setClock] = useState<(RiddleClock & { skew: number; at: number }) | null>(null);
  const [locking, setLocking] = useState(false);
  const feedSince = useRef<string | null>(null);
  const [tip, setTip] = useState<HuntFeed["tip"]>(null);
  const [rival, setRival] = useState<string | null>(null); // a showdown: someone else in this key's trial
  const [recap, setRecap] = useState<HuntRecap | null>(null);
  const recentTrials = useRef<{ who: string; key: number; at: number }[]>([]);
  const skew = useRef(0); // the server's clock minus this device's
  // A story hunt (owner, 1 Nov 2026): the story is on the scroll, so no Masquerade, no sealed first riddle, no clock.
  const storyRef = useRef(storyHunt);
  useEffect(() => {
    if (storyHunt) storyRef.current = true;
  }, [storyHunt]);
  const lastRank = useRef<number | null>(null);
  const [, setClueShut] = useState(0); // the final-approach line closed (kept on the device, per key)

  function startTrial(view: AnyTrialView) {
    actions.current?.setFrozen(true);
    setEnding(null);
    setTrial(view);
    trialEvent({ on: true });
    const near = recentTrials.current.find((x) => x.key === view.key && Date.now() - x.at < 90_000);
    if (near) setRival(near.who);
  }

  async function refresh() {
    const { data } = await supabase.rpc("hunt_state", { p_hunt: huntId });
    const next = data as HuntState | null;
    if (!next) return;
    setState(next);
    if (next.phase === "live" && next.joined && !next.finishedAt) {
      const c = await loadClock();
      if (c?.story) storyRef.current = true;
    } else setClock(null);
    if (!storyRef.current && next.phase === "live" && next.joined && next.keysHeld === 0 && next.riddle && !next.finishedAt) {
      const seen = `loota:riddle-seen:${next.id}`;
      let shown = false;
      try {
        shown = localStorage.getItem(seen) === "1";
        localStorage.setItem(seen, "1");
      } catch {
        shown = false;
      }
      if (!shown) {
        setRevealed(next.riddle);
        void tellStory("start"); // the Masquerade first, then the riddle
      }
    }
    if (next.thrown) {
      actions.current?.placeAt(next.thrown.lng, next.thrown.lat);
      actions.current?.say("Your Key Trial ran out of time while you were away, so you were thrown 2 km from the key.", true);
    }
    if (next.trial) startTrial(next.trial);
  }
  const refreshRef = useRef(refresh);
  useEffect(() => {
    refreshRef.current = refresh;
  });

  // Start once the map is ready (it may still be loading), then keep up to date.
  useEffect(() => {
    let timer = 0;
    const begin = () => {
      if (actions.current) {
        void refreshRef.current();
        timer = window.setInterval(() => void refreshRef.current(), REFRESH_MS);
      } else {
        timer = window.setTimeout(begin, 500);
      }
    };
    begin();
    // A Wonder took or gave keys (the map hears of it first).
    const changed = () => void refreshRef.current();
    window.addEventListener("loota:hunt-changed", changed);
    // "Open the chest" on the map: search right there (it starts the Key Trial).
    const openChest = () => void searchRef.current();
    window.addEventListener("loota:hunt-search", openChest);
    // 🏆 on the map's right: the leaderboard, on the card.
    const showBoard = () => void boardRef.current();
    window.addEventListener("loota:board", showBoard);
    // The key found in a room of the hunt city's treasure building: as a Key Trial won.
    const roomKey = (e: Event) => settleRef.current((e as CustomEvent<AnswerResult | null>).detail);
    window.addEventListener("loota:room-key", roomKey);
    // The map may be waiting to open a chest: after this render's effects, once searchRef holds the search.
    const ready = window.setTimeout(() => window.dispatchEvent(new Event("loota:hunt-ready")), 0);
    return () => {
      window.clearTimeout(ready);
      window.clearTimeout(timer);
      window.clearInterval(timer);
      window.removeEventListener("loota:hunt-changed", changed);
      window.removeEventListener("loota:hunt-search", openChest);
      window.removeEventListener("loota:board", showBoard);
      window.removeEventListener("loota:room-key", roomKey);
    };
  }, [actions, huntId]);

  // A clock for the countdown and the rivals' arrows.
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  // The start: at the moment the hunt begins, everyone sees "GO!" (for 2 s) and gets the first riddle.
  const startsIn = state?.phase === "upcoming" ? Math.ceil((Date.parse(state.startsAt) - now) / 1000) : null;
  const sinceStart = state ? (now - Date.parse(state.startsAt)) / 1000 : null;
  const go = sinceStart !== null && sinceStart >= 0 && sinceStart < 2;
  const due = startsIn !== null && startsIn <= 0; // started by the clock; the server may need a second to agree
  // The last ten seconds beep; GO! with a drum.
  useEffect(() => {
    if (startsIn !== null && startsIn > 0 && startsIn <= 10) cue("countdown");
  }, [startsIn]);
  useEffect(() => {
    if (go) cue("go");
  }, [go]);
  useEffect(() => {
    if (!due) return;
    const retry = window.setInterval(() => void refreshRef.current(), 1500);
    return () => window.clearInterval(retry);
  }, [due]);

  // The race: news, rivals, rank, every few seconds while the hunt is on.
  const racing = state?.phase === "live" && state.joined && !state.finishedAt;
  // The keys, the hunters and your place go up to the map's header and the 🏆 icon (owner, 21 Dec 2026: "show the key
  // count … in the header, also, the number of players in the hunt … on both sides of the countdown timer"; "a badge
  // of the position on the leaderboard icon"), not on this card.
  const hudKeys = state?.joined ? `${state.keysHeld}/${state.keys}` : null;
  const hudHunters = feed?.hunters ?? null;
  const hudRank = racing ? (feed?.rank ?? null) : null;
  useEffect(() => {
    window.dispatchEvent(new CustomEvent("loota:hunt-hud", { detail: { keys: hudKeys, hunters: hudHunters, rank: hudRank } }));
  }, [hudKeys, hudHunters, hudRank]);
  useEffect(() => () => void window.dispatchEvent(new CustomEvent("loota:hunt-hud", { detail: null })), []);
  useEffect(() => {
    if (!racing) return;
    let stopped = false;
    const db = createClient();
    // One at a time, and none while the game is out of sight (the news waits for the player's return, up to 10 minutes
    // of it): a slow server is never sent a pile of them (owner, 21 Dec 2026)
    let asking = false;
    async function poll() {
      if (asking || document.visibilityState === "hidden") return;
      asking = true;
      const { data } = await db.rpc("hunt_feed", { p_hunt: huntId, p_since: feedSince.current }).then((r) => r, () => ({ data: null }));
      asking = false;
      const f = data as HuntFeed | null;
      if (stopped || !f) return;
      const first = feedSince.current === null;
      feedSince.current = f.now;
      skew.current = Date.parse(f.now) - Date.now();
      setFeed(f);
      for (const e of f.events) {
        if (e.kind === "trial" && !e.mine && e.key != null) {
          recentTrials.current = [...recentTrials.current.filter((x) => Date.now() - x.at < 90_000), { who: e.who, key: e.key, at: Date.parse(e.at) - skew.current }];
          setRival((r) => r ?? (trialKeyRef.current === e.key ? e.who : null)); // they started the trial I'm in
        }
      }
      if (!first) {
        let keys = false;
        for (const e of f.events) {
          if (e.mine) continue;
          toast(newsOf(e));
          cue(e.kind === "key" || e.kind === "first" || e.kind === "finished" ? "rival" : "news");
          const quip = storyRef.current ? null : taunt(e.kind, e.who); // the Masquerade has his say, now and then
          if (quip) window.setTimeout(() => toast(quip), 1800);
          if (e.kind === "key" || e.kind === "relay" || e.kind === "finished") keys = true;
        }
        if (keys) {
          void refreshRef.current();
          window.dispatchEvent(new Event("loota:key-news")); // the 🏆 on the map lights up
        }
      }
      if (f.tip) {
        setTip(f.tip);
        toast(`🧭 A tip for the chase: Key ${f.tip.key}'s area lies ${f.tip.direction} of you, ${f.tip.band}.`);
      }
      if (f.rank != null && lastRank.current != null && f.rank !== lastRank.current) {
        toast(f.rank < lastRank.current ? `📈 You moved up to ${ordinal(f.rank)}!` : `📉 You dropped to ${ordinal(f.rank)}.`);
      }
      lastRank.current = f.rank;
    }
    void poll();
    const timer = window.setInterval(() => void poll(), FEED_MS);
    const back = () => void poll(); // back on the game: the news at once
    document.addEventListener("visibilitychange", back);
    return () => {
      stopped = true;
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", back);
    };
  }, [racing, huntId]);

  // The riddle clock: it starts when the hunter can see the riddle (nothing in front of it); they stand still until
  // they've named a place; the last seconds tick; reaching a wrong place opens a new 15 seconds.
  const tick = clockNow(clock, now);
  const canStart = !!racing && !!state?.riddle && clock?.phase === "ready" && !trial && !ending && !story && !revealed && !go && !scene;
  useEffect(() => {
    if (!canStart) return;
    void (async () => {
      const { data } = await supabase.rpc("start_riddle", { p_hunt: huntId });
      clockFrom(data);
      setOpen(true);
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once each time it becomes startable
  }, [canStart]);
  const holding = !!racing && (tick?.phase === "answer" || tick?.phase === "wait");
  useEffect(() => {
    actions.current?.setHold(holding);
  }, [holding, actions]);
  useEffect(() => () => actions.current?.setHold(false), [actions]);
  const answerLeft = tick?.phase === "answer" ? tick.left : null;
  useEffect(() => {
    if (answerLeft !== null && answerLeft <= 5) cue("tick");
  }, [answerLeft]);
  useEffect(() => {
    const wrong = (e: Event) => {
      const name = (e as CustomEvent<string>).detail;
      cue("wrong");
      setOpen(true);
      setFeedback({
        text: storyRef.current
          ? `🚫 Nothing here: the key isn't at ${name}. Read the story again.`
          : `🚫 Nothing here: the key isn't at ${name}. Quick, 15 seconds to name another place!`,
        hot: false,
      });
      void loadClock();
    };
    window.addEventListener("loota:wrong-place", wrong);
    return () => window.removeEventListener("loota:wrong-place", wrong);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- loadClock reads the latest hunt
  }, [huntId]);

  // Nothing stays on the card for good (owner, 22 Dec 2026: "No notification should remain on the screen
  // permanently"; a wrong place's "Nothing here" stayed): a message fades after 10 s, a tip after 30 s.
  useEffect(() => {
    if (!feedback) return;
    const t = window.setTimeout(() => setFeedback((f) => (f === feedback ? null : f)), 10_000);
    return () => window.clearTimeout(t);
  }, [feedback]);
  useEffect(() => {
    if (!tip) return;
    const t = window.setTimeout(() => setTip((x) => (x === tip ? null : x)), 30_000);
    return () => window.clearTimeout(t);
  }, [tip]);

  const trialKeyRef = useRef<number | null>(null);
  useEffect(() => {
    trialKeyRef.current = trial?.key ?? null;
  });

  const searchRef = useRef<() => Promise<void>>(async () => {});
  useEffect(() => {
    searchRef.current = search;
  });
  /** A key won somewhere else than a trial (a room of the hunt city): settled as a trial's verdict. */
  const settleRef = useRef<(r: AnswerResult | null) => void>(() => {});
  useEffect(() => {
    settleRef.current = settle;
  });
  /** Open the card on its leaderboard (from 🏆 on the map's right). */
  const boardRef = useRef<() => Promise<void>>(async () => {});
  useEffect(() => {
    boardRef.current = async () => {
      setOpen(true);
      if (!board) await toggleBoard();
    };
  });

  async function search() {
    const map = actions.current;
    if (!map || searching) return;
    setSearching(true);
    setOpen(true); // its answer shows on the card
    try {
      const r = await map.search(huntId);
      if (!r) {
        setFeedback({ text: "Couldn't search right now. Check your connection and try again.", hot: false });
        return;
      }
      if (r.ok && r.result === "trial") {
        startTrial(r.trial);
        setFeedback(null);
      } else if (r.ok && r.result === "area") {
        void preloadWords().catch(() => undefined); // the key's puzzle may be a word game: its dictionary ready before the clock starts
        setState((s) => (s ? { ...s, clue: r.clue } : s));
        setFeedback({ text: `Warm! You're in the right area. The key is ${r.band} from here.`, hot: true });
      } else if (r.ok) {
        setFeedback({
          text: `Cold: the key isn't here. Its area is ${r.band} away. Work out the place the riddle names, travel there, then search again.`,
          hot: false,
        });
      } else if (r.reason === "house") {
        setFeedback({ text: "The key is buried somewhere in this place. Explore it (🧭) and dig where you think it is.", hot: true });
      } else if (r.reason === "answer_first") {
        setFeedback({ text: "Name the place first: type it in the box under the riddle.", hot: false });
        void loadClock();
      } else if (r.reason === "wait") {
        setFeedback({ text: "Give it a few seconds between searches.", hot: false });
      } else if (r.reason === "position") {
        setFeedback({ text: "Your position was corrected. Try searching again.", hot: false });
      } else if (r.reason === "thrown") {
        setFeedback({ text: "Your last Key Trial ran out, so you were thrown 2 km away. Travel back and search again.", hot: false });
        void refresh();
      } else {
        void refresh();
      }
    } finally {
      setSearching(false);
    }
  }

  /** The riddle clock from the server (riddle_state, start_riddle and lock_guess all answer with it). */
  function clockFrom(data: unknown) {
    const r = data as (RiddleClock & { ok?: boolean; now?: string }) | null;
    if (!r || !("phase" in r)) {
      setClock(null);
      return;
    }
    const at = Date.now();
    setClock({ ...r, skew: r.now ? Date.parse(r.now) - at : 0, at });
  }
  async function loadClock() {
    const { data } = await supabase.rpc("riddle_state", { p_hunt: huntId });
    clockFrom(data);
    return data as RiddleClock | null;
  }

  /** Lock in a place for the riddle; then the way there is planned. */
  async function lockPlace(place: Place) {
    if (locking) return;
    setLocking(true);
    try {
      const { data } = await supabase.rpc("lock_guess", { p_hunt: huntId, p_lng: place.lng, p_lat: place.lat, p_name: place.name });
      const r = data as { ok: boolean; reason?: string; arrested?: boolean } | null;
      clockFrom(data);
      if (r?.ok && r.arrested) {
        // Named the right place faster than the chapter can be read (owner, 4 Dec 2026): the police
        cue("wrong");
        setFeedback({ text: "🚔 You named the place without opening the chapter. The police are taking you in.", hot: false });
        actions.current?.lawNow();
      } else if (r?.ok) {
        cue("go");
        setFeedback({ text: `📍 Locked in: ${place.name}. Go! Nobody knows if it's right until they get there.`, hot: false });
        actions.current?.goTo(place);
      } else if (r?.reason === "too_late") {
        cue("wrong");
        setFeedback({ text: storyRef.current ? "⏳ Not yet: the trap still holds you." : "⏳ Too late! Wait for your next chance.", hot: false });
      }
    } finally {
      setLocking(false);
    }
  }

  async function answer(attempt: string, choice: number) {
    const { data } = await supabase.rpc("answer_trial", { p_attempt: attempt, p_choice: choice });
    settle(data as AnswerResult | null);
  }

  /** A trial's outcome (a quiz's answer, or a puzzle's verdict): the next question, the key, finished, or failed. */
  function settle(r: AnswerResult | null) {
    if (r?.ok && r.result === "wrong") return; // a puzzle with lives left: it carries on
    if (!r || !r.ok) {
      setTrial(null);
      trialEvent({ on: false, outcome: "error" });
      actions.current?.setFrozen(false);
      void refresh();
      return;
    }
    if (r.result === "next") {
      cue("right");
      window.dispatchEvent(new Event("loota:trial-step")); // right: on to the next question
      setTrial(r.trial);
      return;
    }
    setTrial(null);
    trialEvent({ on: false, outcome: r.result });
    if (r.result === "failed") {
      actions.current?.placeAt(r.lng, r.lat);
      setEnding({ kind: "failed", reason: r.reason, correct: r.correct, saved: !!r.saved });
      cue(r.saved ? "solved" : "failed");
    } else if (r.result === "relay") {
      // No key in this chest: a clue to the next place (the detector turns to it).
      setEnding({ kind: "relay", key: r.key, riddle: r.riddle });
      setRival(null);
      setTip(null);
      cue("relay");
    } else if (r.result === "key") {
      // On the map, a moment for the Keeper's cheer before the key's card.
      const won = { kind: "key" as const, keysHeld: r.keysHeld, keys: r.keys, riddle: r.riddle, bonuses: r.bonuses ?? [] };
      if (scene) window.setTimeout(() => setEnding(won), 1700);
      else setEnding(won);
      setRival(null);
      setTip(null);
      window.dispatchEvent(new Event("loota:key-earned"));
    } else {
      const won = { kind: "finished" as const, place: r.place ?? 0, winner: r.winner, bonuses: r.bonuses ?? [] };
      if (storyRef.current)
        void fetch(`/api/hunt/story?hunt=${huntId}`)
          .then((res) => (res.ok ? (res.json() as Promise<HuntStoryView>) : null))
          .then((s) => s?.outro && setOutro({ title: s.title, text: s.outro }))
          .catch(() => undefined);
      const finish = () => {
        setEnding(won);
        setAllKeys({ title: r.winner ? "You won! All the keys!" : "All the keys!", line: r.place ? `You finished ${ordinal(r.place)}` : NOT_IN_RACE });
      };
      if (scene) window.setTimeout(finish, 1700);
      else finish();
      setRival(null);
      window.dispatchEvent(new Event("loota:key-earned"));
    }
    window.dispatchEvent(new Event("loota:hunt-changed"));
    setFeedback(null);
    void refresh();
  }

  /** Tell a beat of the story, once per device: the hunt's own lines, or the default. */
  async function tellStory(beat: StoryBeat) {
    if (storyRef.current) return; // a story hunt's story is on the scroll
    const seen = `loota:story:${huntId}:${beat}`;
    try {
      if (localStorage.getItem(seen) === "1") return;
      localStorage.setItem(seen, "1");
    } catch {
      // Private browsing: it may be told again.
    }
    const { data } = await supabase.rpc("hunt_story_beat", { p_hunt: huntId, p_beat: beat });
    const r = data as { ok: boolean; lines: StoryLine[] | null; keys: number } | null;
    if (!r?.ok) return;
    const lines = r.lines?.length ? r.lines : defaultBeat(beat, huntId, r.keys);
    setStory({ lines, mood: beat === "finish" ? "beaten" : beat.startsWith("key:") ? "cross" : "sly" });
  }

  function closeEnding() {
    const was = ending;
    setEnding(null);
    actions.current?.setFrozen(false);
    if (was?.kind === "key") void tellStory(`key:${was.keysHeld}`);
    else if (was?.kind === "relay") void tellStory(`relay:${was.key}`);
    else if (was?.kind === "finished") void tellStory("finish");
    if (was?.kind === "failed" && !was.saved) {
      actions.current?.say("You were thrown 2 km away. Travel back to the key and search again: you'll get new questions.", true);
    }
  }

  async function openRecap() {
    const { data } = await supabase.rpc("hunt_recap", { p_hunt: huntId });
    if (data) setRecap(data as HuntRecap);
  }

  async function toggleBoard() {
    if (board) {
      setBoard(null);
      return;
    }
    const [{ data }, { data: times }] = await Promise.all([
      supabase.rpc("hunt_board", { p_hunt: huntId }),
      supabase.rpc("hunt_key_times", { p_hunt: huntId }),
    ]);
    setBoardTimes(new Map(((times ?? []) as KeyTimes).map((t) => [t.name, t])));
    setBoard((data ?? []) as BoardRow[]);
  }

  if (!state) return null;
  const next = state.keysHeld + 1;
  const done = !!state.finishedAt;
  const canSearch = state.phase === "live" && !done && inArea && (!clock || clock.phase === "locked" || clock.phase === "ready");
  /**
   * In the race the card holds only what needs doing now (owner, 21 Dec 2026: the keys, the riddle summary and the
   * players count on it are "not necessary"; they are in the header, the story and the 🏆 icon): Search here, the answer
   * box, the trap's wait, the warm or cold answer, rivals closing in, a tip. With none of those it's off the map.
   */
  const slim = racing;
  /**
   * The final approach line: only while you're in the key's area, and closable (owner, 22 Dec 2026: it stayed on the
   * map after they'd left, "cannot be removed"). Closed, it stays closed for that key on this device.
   */
  const clueShutKey = `loota:clue-shut:${huntId}:${next}`;
  let clueClosed = false;
  try {
    clueClosed = typeof window !== "undefined" && localStorage.getItem(clueShutKey) === "1";
  } catch {
    clueClosed = false;
  }
  const showClue = !!state.clue && inArea && !done && !clueClosed;
  const closeClue = () => {
    try {
      localStorage.setItem(clueShutKey, "1");
    } catch {
      /* private mode: closed for now only */
    }
    setClueShut((n) => n + 1);
  };
  const slimShows =
    canSearch ||
    (!storyHunt && !!state.riddle) ||
    tick?.phase === "answer" ||
    tick?.phase === "wait" ||
    clock?.phase === "locked" ||
    showClue ||
    (!!feed && (areaHint > 0 || feed.rivals.length > 0)) ||
    (!!tip && tip.key === state.keysHeld + 1) ||
    (!!feedback && (inArea || !feedback.hot));
  const searchButton = canSearch && (
    <button
      type="button"
      disabled={searching}
      onClick={() => void search()}
      className={`h-10 shrink-0 rounded-xl bg-gold px-3 text-sm font-extrabold text-ink disabled:opacity-60 ${slim ? "w-full" : ""}`}
    >
      {searching ? "Searching…" : "Search here"}
    </button>
  );

  return (
    <>
      <section className={`pointer-events-auto flex w-full max-w-md flex-col gap-2 rounded-2xl bg-ink p-3 ${scene || (slim && !slimShows) ? "hidden" : ""}`} aria-label="Hunt">
        {slim ? searchButton : (
        <div className="flex items-center gap-2">
          <button type="button" onClick={() => setOpen((o) => !o)} className="flex min-w-0 flex-1 items-center gap-2 text-left" aria-expanded={open}>
            <span className="flex shrink-0 gap-0.5" aria-label={`${state.keysHeld} of ${state.keys} keys`}>
              {Array.from({ length: state.keys }, (_, i) => (
                <svg key={i} width="16" height="16" viewBox="0 0 24 24" fill={i < state.keysHeld ? "#F4B41A" : "none"} stroke="#F4B41A" strokeWidth="2" aria-hidden="true">
                  <circle cx="8" cy="8" r="5" />
                  <path d="M11.5 11.5L20 20M16 16l2.5-2.5M18 18l2-2" />
                </svg>
              ))}
            </span>
            {/* "Key n of N": on a phone the key icons already say it, and the row also holds 👥, 🏆 and Search here */}
            <span className={`truncate text-sm font-bold ${state.phase === "live" && !done ? "hidden sm:inline" : ""}`}>
              {state.phase === "upcoming"
                ? `${state.title} · starts soon`
                : state.phase === "paused" && !done
                  ? `${state.title} · back at 9 am`
                  : state.phase === "ended" && !done
                  ? `${state.title} · ended`
                  : done
                    ? (state.place ? `Finished ${ordinal(state.place)}` : "All keys found")
                    : `Key ${next} of ${state.keys}${state.trail ? " · the trail" : ""}`}
            </span>
            <span className="ml-auto text-muted" aria-hidden="true">{open ? "▴" : "▾"}</span>
          </button>
          {searchButton}
          {/* Everyone in the hunt (owner, 3 Nov 2026: "we should see a count of all the hunters who joined the hunt") */}
          {feed && (
            <span
              className="shrink-0 text-xs font-extrabold text-paper/80"
              title="Hunters in this hunt"
              aria-label={`${feed.hunters} hunter${feed.hunters === 1 ? "" : "s"} in this hunt`}
              data-hunters={feed.hunters}
            >
              👥 {feed.hunters}
            </span>
          )}
          <button
            type="button"
            onClick={() => void toggleBoard()}
            aria-label="Leaderboard"
            aria-pressed={!!board}
            title="Leaderboard"
            className={`flex h-8 shrink-0 items-center gap-1 rounded-lg px-1.5 text-xs font-extrabold ${board ? "bg-gold text-ink" : "text-gold hover:bg-ink-2"}`}
          >
            <span aria-hidden="true">🏆</span>
            {racing && feed?.rank != null && <span>{ordinal(feed.rank)}</span>}
          </button>
          <button
            type="button"
            onClick={onHide}
            aria-label="Hide the hunt (continue it from the lobby)"
            title="Hide the hunt (continue it from the lobby)"
            className="-mr-1 flex size-8 shrink-0 items-center justify-center rounded-lg text-paper/70 hover:bg-ink-2"
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true">
              <path d="M6 6l12 12M18 6L6 18" />
            </svg>
          </button>
        </div>
        )}

        {/* 🏆: only the leaderboard (owner, 25 Oct 2026: "Clicking on the leaderboard. I am still getting the quiz question and all") */}
        {!slim && open && board && (
          <div className="flex flex-col gap-1 text-sm">
            <p className="px-2 text-xs font-extrabold uppercase tracking-wider text-gold">
              Leaderboard{feed ? ` · ${feed.hunters} hunter${feed.hunters === 1 ? "" : "s"}` : ""}
            </p>
            <ol className="flex flex-col gap-1" aria-label="The leaderboard">
              {board.length === 0 && <li className="px-2 text-muted">No hunters yet.</li>}
              {board.map((row) => (
                <li key={row.rank} className={`flex items-center gap-2 rounded-lg px-2 py-1.5 ${row.me ? "bg-ink-2 font-bold" : ""}`}>
                  <span className="min-w-0 flex-1 truncate">{row.username}</span>
                  <KeyTimer t={boardTimes.get(row.username)} />
                  <span className="shrink-0 font-bold text-gold" aria-label={`${row.keysHeld} key${row.keysHeld === 1 ? "" : "s"}`}>
                    🗝 {row.keysHeld}
                  </span>
                </li>
              ))}
            </ol>
            <button type="button" onClick={() => setBoard(null)} className="mt-1 h-9 rounded-xl bg-ink-2 text-xs font-bold text-paper">
              Back to the riddle
            </button>
          </div>
        )}
        {(slim || (open && !board)) && (
          <div className="flex flex-col gap-2 text-sm empty:hidden">
            {state.phase === "paused" && !done && (() => {
              const s = Math.max(0, Math.round((huntResumesAt(now) - now) / 1000));
              const two = (n: number) => String(n).padStart(2, "0");
              return (
                <div className="flex flex-col gap-1 rounded-xl bg-[#0B1630] p-3 text-[#C9D6FF]" role="status" aria-label="The hunt is resting">
                  <span className="font-bold">🌙 The hunt rests from 9 pm to 9 am (Lagos time).</span>
                  <span className="text-xs">Roam freely meanwhile: your keys and your place are kept.</span>
                  <span className="font-display text-xl font-extrabold tabular-nums text-paper">
                    Back in {two(Math.floor(s / 3600))}:{two(Math.floor((s % 3600) / 60))}:{two(s % 60)}
                  </span>
                </div>
              );
            })()}
            {state.phase === "upcoming" && (
              <>
                {startsIn !== null && startsIn > 0 && startsIn < 24 * 3600 && (
                  <p className="font-display text-2xl font-extrabold text-gold" aria-label="Starts in">
                    Starts in {Math.floor(startsIn / 3600) > 0 ? `${Math.floor(startsIn / 3600)}:` : ""}
                    {String(Math.floor((startsIn % 3600) / 60)).padStart(Math.floor(startsIn / 3600) > 0 ? 2 : 1, "0")}:{String(startsIn % 60).padStart(2, "0")}
                  </p>
                )}
                <p className="text-muted">
                  Everyone gets the first riddle at the same moment. Until then, roam to collect coins, relics and intel.
                </p>
              </>
            )}
            {state.phase === "live" && !done && state.riddle && (
              <>
                {!(slim && storyHunt) && (
                <>
                {state.trail && (
                  <p className="text-xs font-bold text-[#7FD1FF]">🗺️ The last chest held a clue, not the key. Follow it:</p>
                )}
                <p className="font-display text-base leading-snug">&ldquo;{state.riddle}&rdquo;</p>
                </>
                )}
                {tick?.phase === "answer" && (
                  <div className="flex flex-col gap-2 rounded-xl bg-ink-2 p-2.5 ring-1 ring-gold" aria-label="Name the place">
                    <div className="flex items-center justify-between text-xs font-extrabold">
                      <span className="text-gold">Where is it? Name the place</span>
                      <span className={`tabular-nums ${tick.left <= 5 ? "loota-pulse text-danger-text" : "text-paper"}`}>⏱ {tick.left}s</span>
                    </div>
                    <div className="h-1.5 overflow-hidden rounded-full bg-ink" aria-hidden="true">
                      <div
                        className={`h-full rounded-full transition-[width] duration-1000 ease-linear ${tick.left <= 5 ? "bg-danger" : "bg-gold"}`}
                        style={{ width: `${(tick.left / 15) * 100}%` }}
                      />
                    </div>
                    <PlaceSearch
                      inline
                      autoFocus
                      placeholder="Type the place…"
                      near={() => actions.current?.where() ?? { lng: 0, lat: 0 }}
                      onPick={(place) => void lockPlace(place)}
                    />
                  </div>
                )}
                {/* A story hunt: no box to name the place (owner, 1 Nov 2026: "We have a search icon, user can use that"). */}
                {tick?.phase === "open" && !slim && (
                  <p className="text-xs text-muted">The story (📜) says where. Find the place with Directions and go: the wrong place springs a trap.</p>
                )}
                {tick?.phase === "wait" && (
                  <div className="flex flex-col gap-1.5 rounded-xl bg-[#3A1A1A] p-2.5 ring-1 ring-danger" role="status" aria-label="Waiting">
                    <span className="text-xs font-extrabold text-danger-text">{clock?.story ? "⏳ A trap holds you: that was a wrong place." : "⏳ Too slow! Others are already on their way."}</span>
                    <span className="text-xs text-paper">
                      {clock?.story ? "You can move again in " : "Your next chance to answer in "}
                      <b className="tabular-nums" data-trap-left={tick.left}>{tick.left >= 60 ? `${Math.floor(tick.left / 60)}:${String(tick.left % 60).padStart(2, "0")}` : `${tick.left}s`}</b>. {clock?.story ? "Read the chapter again meanwhile." : "Think it through…"}
                    </span>
                  </div>
                )}
                {clock?.phase === "locked" && (
                  <div className="flex items-center gap-2 rounded-xl bg-ink-2 p-2 text-xs" aria-label="Your answer">
                    <span aria-hidden="true">📍</span>
                    <span className="min-w-0 flex-1">
                      Your answer: <b className="text-paper">{clock.guess.name}</b>
                    </span>
                    <button
                      type="button"
                      onClick={() => actions.current?.goTo({ name: clock.guess.name, detail: "", lng: clock.guess.lng, lat: clock.guess.lat })}
                      className="shrink-0 rounded-lg border border-gold px-2 py-1 font-bold text-gold"
                    >
                      Show the way
                    </button>
                  </div>
                )}
                {showClue && (
                  <div className="flex items-start gap-2 rounded-xl bg-ink-2 p-2" data-final-approach="">
                    <p className="min-w-0 flex-1">
                      <b className="text-gold">Final approach: </b>
                      {state.clue}
                    </p>
                    <button
                      type="button"
                      onClick={closeClue}
                      aria-label="Close the final approach tip"
                      title="Close"
                      className="-m-1 flex size-8 shrink-0 items-center justify-center rounded-lg text-paper/70 hover:bg-ink"
                    >
                      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true">
                        <path d="M6 6l12 12M18 6L6 18" />
                      </svg>
                    </button>
                  </div>
                )}
              </>
            )}
            {racing && feed && (areaHint > 0 || feed.rivals.length > 0) && (
              <div className="flex flex-col gap-1 rounded-xl bg-ink-2 p-2 text-xs" aria-label="Your rivals">
                {areaHint > 0 && (
                  <span data-area-hint className="font-bold text-[#FF9A5C]">
                    🔥 {areaHint} hunter{areaHint > 1 ? "s are" : " is"} already in your key&apos;s area
                  </span>
                )}
                {feed.rivals.slice(0, 3).map((r) => {
                  const p = actions.current?.pointer(r.lng, r.lat);
                  return (
                    <span key={r.name} className="flex items-center gap-1.5">
                      <svg width="12" height="12" viewBox="0 0 24 24" fill="#FF9A5C" aria-hidden="true" style={{ transform: `rotate(${p?.bearing ?? 0}deg)` }}>
                        <path d="M12 2l6 18-6-4-6 4z" />
                      </svg>
                      <b className="truncate">{r.name}</b>
                      <span className="text-muted">chasing the same key · {far(p?.metres ?? r.metres)}</span>
                    </span>
                  );
                })}
              </div>
            )}
            {done && (
              <p>
                You collected every key{state.place ? ` and finished ${ordinal(state.place)}` : ""}.{state.place ? "" : ` ${NOT_IN_RACE}`}
                {state.place != null && state.place <= state.winners ? ` You're a winner! ${prizeLine}` : ""}
              </p>
            )}
            {racing && tip && tip.key === state.keysHeld + 1 && (
              <div className="flex items-start gap-2 rounded-xl bg-[#14324A] p-2 text-xs font-bold text-paper" aria-label="A tip">
                <p className="min-w-0 flex-1">
                  🧭 A tip: Key {tip.key}&apos;s area lies {tip.direction} of where you were, {tip.band}.
                </p>
                <CloseX label="Close the tip" onClose={() => setTip(null)} />
              </div>
            )}
            {done && (
              <button type="button" onClick={() => void openRecap()} className="h-10 rounded-xl bg-gold font-bold text-ink">
                📜 Your hunt, in one card
              </button>
            )}
            {state.phase === "ended" && !done && <p className="text-muted">This hunt is over. {state.winnersFound} hunters finished.</p>}
            {feedback && (inArea || !feedback.hot) && (
              <div role="status" data-feedback="" className={`flex items-start gap-2 rounded-xl p-2 font-bold ${feedback.hot ? "bg-[#7a2e12] text-paper" : "bg-[#173b5c] text-paper"}`}>
                <p className="min-w-0 flex-1">{feedback.text}</p>
                <CloseX label="Close this message" onClose={() => setFeedback(null)} />
              </div>
            )}
          </div>
        )}
      </section>

      {/* The last ten seconds before the start, then GO! */}
      {((startsIn !== null && startsIn > 0 && startsIn <= 10) || go) && (
        <div className="pointer-events-none fixed inset-0 z-30 flex flex-col items-center justify-center bg-ink/60" aria-live="assertive">
          <LootaLogo height={96} tone="gold" priority className="mb-3 drop-shadow-[0_0_24px_rgba(244,180,26,0.45)]" />
          <p className="text-sm font-bold uppercase tracking-widest text-paper/80">{go ? state.title : "The hunt starts in"}</p>
          <p key={go ? "go" : startsIn} className="loota-count font-display text-[9rem] font-extrabold leading-none text-gold">
            {go ? "GO!" : startsIn}
          </p>
        </div>
      )}

      {/* The first riddle, revealed with a flourish. */}
      {story && <StoryScene key={story.lines[0]?.text} lines={story.lines} mood={story.mood} onDone={() => setStory(null)} />}
      {revealed && !go && !story && (
        <div className="pointer-events-auto fixed inset-0 z-30 flex items-center justify-center bg-ink/85 p-5">
          <div role="dialog" aria-label="The first riddle" className="loota-wonder-banner flex w-full max-w-md flex-col gap-4 rounded-3xl bg-[#F5ECD8] p-6 text-center text-[#3A2410]">
            <LootaLogo height={64} tone="dark" className="mx-auto" />
            <p className="text-xs font-extrabold uppercase tracking-widest text-[#8A5A00]">The hunt is on · Key 1 of {state.keys}</p>
            <p className="font-display text-2xl font-extrabold leading-snug">The first riddle is sealed.</p>
            <p className="text-sm text-[#5A4020]">
              When you open it, you have <b>15 seconds</b> to name the place it points to. Miss it and you wait a minute while the
              others set off. Nobody knows if they&apos;re right until they get there.
            </p>
            <button type="button" onClick={() => setRevealed(null)} className="h-12 rounded-2xl bg-[#3A2410] font-bold text-[#F5ECD8]">
              Open the riddle
            </button>
          </div>
        </div>
      )}

      {trial &&
        (trial.kind === "puzzle" ? (
          <PuzzleTrial key={trial.attempt} huntId={huntId} trial={trial} rival={rival} world={scene} keeper={keeper} onResult={settle} />
        ) : (
          <KeyTrial key={`${trial.attempt}:${trial.index}`} trial={trial} rival={rival} world={scene} keeper={keeper} onAnswer={(choice) => answer(trial.attempt, choice)} />
        ))}
      {recap && <RecapCard recap={recap} huntId={huntId} username={username} onClose={() => setRecap(null)} />}
      {allKeys && <Celebration title={allKeys.title} line={allKeys.line} onDone={() => setAllKeys(null)} />}

      {outro && ending?.kind === "finished" && (
        <div className="pointer-events-auto fixed inset-0 z-[25] flex items-center justify-center bg-black/70 p-4" data-outro="">
          <div role="dialog" aria-label="The story's end" className="flex max-h-full w-full max-w-md flex-col gap-3 overflow-y-auto rounded-3xl bg-[radial-gradient(ellipse_at_50%_20%,#F7EBCF_0%,#EBD6A8_70%,#DDC290_100%)] p-6 text-[#3B2A16] shadow-2xl">
            <p className="text-center text-xs font-bold uppercase tracking-[0.2em] text-[#7A4E1F]">📜 {outro.title}</p>
            <div className="flex flex-col gap-[0.8em] font-serif text-[17px] leading-relaxed">
              {outro.text.split(/\n\s*\n/).map((p, i) => (
                <p key={i}>{p.trim()}</p>
              ))}
            </div>
            <button type="button" onClick={() => setOutro(null)} className="mt-1 h-12 rounded-2xl bg-[#3B2A16] font-bold text-[#F7EBCF]">
              🎁 See your reward
            </button>
          </div>
        </div>
      )}
      {ending && (
        <div className="pointer-events-auto fixed inset-0 z-20 flex items-center justify-center bg-ink/80 p-4">
          <div role="dialog" aria-label="Key Trial result" className="flex w-full max-w-md flex-col gap-4 rounded-3xl bg-ink-2 p-6 text-center">
            {ending.kind === "failed" && (
              <>
                <h2 className="font-display text-3xl font-extrabold text-danger">{ending.reason === "timeout" ? "Time's up!" : "Wrong answer!"}</h2>
                {ending.correct ? (
                  <p>
                    The answer was <b>{ending.correct}</b>.
                  </p>
                ) : (
                  <p>{ending.reason === "timeout" ? "The chest slammed shut before you finished." : "The lock jammed: that wasn't it."}</p>
                )}
                {ending.saved ? (
                  <p className="text-[#C3A6FF]">
                    🪙 Your Djinn&apos;s Coin glowed and crumbled to dust: you stand your ground. Search again for a new set of questions.
                  </p>
                ) : (
                  <p className="text-muted">
                    You&apos;ve been thrown 2 km away. Travel back to the key and search again for a new trial.
                  </p>
                )}
              </>
            )}
            {ending.kind === "relay" && (
              <>
                <p className="text-5xl" aria-hidden="true">🗺️</p>
                <h2 className="font-display text-3xl font-extrabold text-[#7FD1FF]">No key… only a clue!</h2>
                <p className="text-muted">
                  The chest held a torn map, not Key {ending.key}. Someone moved it. A new riddle points to where it is now:
                  you&apos;ll have 15 seconds to name the place.
                </p>
              </>
            )}
            {ending.kind === "key" && (
              <>
                <Confetti />
                <p className="loota-key-spin text-6xl" aria-hidden="true">🗝️</p>
                <h2 className="font-display text-3xl font-extrabold text-gold">Key {ending.keysHeld} earned!</h2>
                <p className="text-muted">
                  {ending.keysHeld} of {ending.keys} keys.{" "}
                  {storyRef.current ? "Read on: the story says where the next one is." : "Your next riddle is ready: you'll have 15 seconds to name the place."}
                </p>
                {storyHunt && (
                  <p className="rounded-xl bg-[#F7EBCF] px-3 py-2 text-sm font-bold text-[#3B2A16]" data-story-unlock>
                    📜 The next chapter has opened on your scroll.
                  </p>
                )}
                <Bonuses bonuses={ending.bonuses} />
              </>
            )}
            {ending.kind === "finished" && (
              <>
                <Confetti big />
                <h2 className="font-display text-3xl font-extrabold text-gold">
                  {ending.winner ? "You won!" : "Hunt complete!"}
                </h2>
                <p>
                  {ending.place ? (
                    <>
                      You collected every key and finished <b>{ordinal(ending.place)}</b>.
                    </>
                  ) : (
                    `You collected every key. ${NOT_IN_RACE}`
                  )}
                </p>
                {ending.winner && <p className="text-muted" data-prize-line>{prizeLine}</p>}
                {storyHunt && (
                  <p className="rounded-xl bg-[#F7EBCF] px-3 py-2 text-sm font-bold text-[#3B2A16]" data-story-unlock>
                    📜 The story&apos;s ending has opened on your scroll.
                  </p>
                )}
                <Bonuses bonuses={ending.bonuses} />
                <button
                  type="button"
                  onClick={() => {
                    setEnding(null);
                    actions.current?.setFrozen(false);
                    void openRecap();
                  }}
                  className="h-12 rounded-2xl border-[1.5px] border-gold font-bold text-paper"
                >
                  📜 Your hunt, in one card
                </button>
              </>
            )}
            <button type="button" onClick={closeEnding} className="h-12 rounded-2xl bg-gold font-bold text-ink">
              Continue
            </button>
          </div>
        </div>
      )}
    </>
  );
}

/**
 * One question of a Key Trial, with its countdown. Running out of time counts as a miss. Some kinds show something
 * first to memorise (then hide it), some show it alongside (a row to count), and jumbled words come as letter tiles.
 */
function KeyTrial({
  trial,
  rival,
  world = false,
  keeper = "The Keeper",
  onAnswer,
}: {
  trial: TrialView;
  rival: string | null;
  /** Who asks, on the map. */
  keeper?: string;
  /** On the map (the Keeper of the Key by the chest): a strip at the bottom, the scene in view above. */
  world?: boolean;
  onAnswer: (choice: number) => Promise<void> | void;
}) {
  const [left, setLeft] = useState(trial.secondsLeft);
  const memorise = (trial.showSeconds ?? 0) > 0;
  const memorising = memorise && left > trial.seconds; // the first seconds: look, then it's hidden
  const scramble = /^Unscramble: /.test(trial.prompt) ? trial.prompt.replace(/^Unscramble: /, "").split(" ") : null;
  const [sent, setSent] = useState<number | null>(null);
  const deadline = useRef(0);
  const sentRef = useRef(false);
  const answerRef = useRef(onAnswer);
  useEffect(() => {
    answerRef.current = onAnswer;
  });

  const lastTick = useRef(0);
  useEffect(() => {
    deadline.current = performance.now() + trial.secondsLeft * 1000;
    const timer = window.setInterval(() => {
      const remaining = Math.max(0, (deadline.current - performance.now()) / 1000);
      setLeft(remaining);
      // The last five seconds tick.
      const whole = Math.ceil(remaining);
      if (whole > 0 && whole <= 5 && whole !== lastTick.current && !sentRef.current) {
        lastTick.current = whole;
        cue("tick");
      }
      if (remaining <= 0 && !sentRef.current) {
        sentRef.current = true;
        setSent(-1);
        void answerRef.current(-1);
      }
    }, 100);
    return () => window.clearInterval(timer);
  }, [trial.secondsLeft]);

  const choose = (i: number) => {
    if (sentRef.current) return;
    sentRef.current = true;
    setSent(i);
    void answerRef.current(i);
  };

  const answerLeft = Math.min(left, trial.seconds);
  const share = answerLeft / trial.seconds;
  if (world) {
    // The Keeper asks; you answer in the strip.
    return (
      <div
        data-scene-strip=""
        role="dialog"
        aria-label="Key Trial"
        className="pointer-events-auto fixed inset-x-0 bottom-0 z-20 flex flex-col gap-2 rounded-t-3xl bg-ink/92 p-3 backdrop-blur-sm sm:inset-x-auto sm:left-1/2 sm:w-[28rem] sm:-translate-x-1/2"
        style={{ paddingBottom: "max(0.75rem, env(safe-area-inset-bottom))" }}
      >
        <div className="flex items-baseline justify-between gap-3">
          <span className="font-display text-sm font-extrabold text-gold">Key Trial · Key {trial.key}</span>
          <span className="text-xs text-muted">
            Question {trial.index + 1} of {trial.count}
          </span>
        </div>
        {rival && (
          <p className="loota-wonder-banner rounded-lg bg-danger/20 px-2 py-1 text-center text-xs font-extrabold text-paper ring-1 ring-danger" aria-label="Showdown">
            ⚔️ Showdown! {rival} is in this trial too: finish first for +50
          </p>
        )}
        {memorising ? (
          <div className="flex flex-col items-center gap-1 py-1" aria-label="Memorise">
            <p className="text-xs font-extrabold uppercase tracking-widest text-gold">{keeper}: memorise!</p>
            <p className="loota-count text-center font-display text-3xl font-extrabold leading-snug tracking-wide">{trial.show}</p>
            <p className="text-xs text-muted">Hidden in {Math.ceil(left - trial.seconds)}…</p>
          </div>
        ) : (
          <>
            {trial.show && !memorise && <p className="text-center text-2xl leading-relaxed tracking-wide" aria-label="Count these">{trial.show}</p>}
            {scramble ? (
              <div className="flex flex-wrap items-center justify-center gap-1">
                <span className="mr-1 text-xs font-bold text-muted">Unscramble:</span>
                <span className="flex flex-wrap justify-center gap-1" aria-label={`Letters: ${scramble.join(" ")}`}>
                  {scramble.map((ch, i) => (
                    <span key={i} className="flex size-8 items-center justify-center rounded-md bg-[#F5ECD8] font-display text-lg font-extrabold text-[#3A2410] shadow">
                      {ch}
                    </span>
                  ))}
                </span>
              </div>
            ) : (
              <p className="rounded-xl bg-ink-2 px-3 py-2 text-sm leading-snug">
                <span className="mr-1.5 font-bold text-gold">{keeper}:</span>
                {trial.prompt}
              </p>
            )}
            <div className="h-2 overflow-hidden rounded bg-line" role="timer" aria-label={`${Math.ceil(answerLeft)} seconds left`}>
              <div className={`h-full ${share < 0.3 ? "bg-danger" : "bg-gold"}`} style={{ width: `${share * 100}%` }} />
            </div>
          </>
        )}
        <div className={`grid grid-cols-2 gap-2 ${memorising ? "invisible" : ""}`}>
          {trial.choices.map((choice, i) => (
            <button
              key={i}
              type="button"
              disabled={sent !== null || memorising}
              onClick={() => choose(i)}
              className={`min-h-11 rounded-xl border-2 px-2 py-1 font-bold ${/^\p{Extended_Pictographic}/u.test(choice) ? "text-3xl" : "text-sm"} ${
                sent === i ? "border-gold bg-gold text-ink" : "border-line bg-ink text-paper"
              } disabled:cursor-default`}
            >
              {choice}
            </button>
          ))}
        </div>
        <p className="text-center text-[11px] text-muted">{memorising ? "Look closely…" : `${Math.ceil(answerLeft)} s left · a wrong answer or the time running out throws you 2 km away`}</p>
      </div>
    );
  }
  return (
    <div className="pointer-events-auto fixed inset-0 z-20 flex items-center justify-center bg-ink/80 p-4">
      <div role="dialog" aria-label="Key Trial" className="flex w-full max-w-lg flex-col gap-4 rounded-3xl bg-ink-2 p-6">
        <div className="flex items-baseline justify-between gap-3">
          <h2 className="font-display text-xl font-extrabold text-gold">Key Trial · Key {trial.key}</h2>
          <span className="text-sm text-muted">
            Question {trial.index + 1} of {trial.count}
          </span>
        </div>
        {rival && (
          <p className="loota-wonder-banner rounded-xl bg-danger/20 px-3 py-2 text-center text-sm font-extrabold text-paper ring-1 ring-danger" aria-label="Showdown">
            ⚔️ Showdown! {rival} is in this trial too: finish first for +50
          </p>
        )}
        {memorising ? (
          <div className="flex flex-col items-center gap-3 py-2" aria-label="Memorise">
            <p className="text-sm font-extrabold uppercase tracking-widest text-gold">Memorise!</p>
            <p className="loota-count text-center font-display text-4xl font-extrabold leading-snug tracking-wide">{trial.show}</p>
            <p className="text-sm text-muted">Hidden in {Math.ceil(left - trial.seconds)}…</p>
          </div>
        ) : (
          <>
            <div className="h-2 overflow-hidden rounded bg-line" role="timer" aria-label={`${Math.ceil(answerLeft)} seconds left`}>
              <div className={`h-full ${share < 0.3 ? "bg-danger" : "bg-gold"}`} style={{ width: `${share * 100}%` }} />
            </div>
            {trial.show && !memorise && <p className="text-center text-3xl leading-relaxed tracking-wide" aria-label="Count these">{trial.show}</p>}
            {scramble ? (
              <div className="flex flex-col items-center gap-2">
                <p className="text-sm font-bold text-muted">Unscramble:</p>
                <div className="flex flex-wrap justify-center gap-1.5" aria-label={`Letters: ${scramble.join(" ")}`}>
                  {scramble.map((ch, i) => (
                    <span key={i} className="flex size-10 items-center justify-center rounded-lg bg-[#F5ECD8] font-display text-xl font-extrabold text-[#3A2410] shadow">
                      {ch}
                    </span>
                  ))}
                </div>
              </div>
            ) : (
              <p className="text-center font-display text-2xl font-extrabold leading-snug">{trial.prompt}</p>
            )}
          </>
        )}
        <div className={`grid grid-cols-2 gap-3 ${memorising ? "invisible" : ""}`}>
          {trial.choices.map((choice, i) => (
            <button
              key={i}
              type="button"
              disabled={sent !== null || memorising}
              onClick={() => choose(i)}
              className={`min-h-14 rounded-2xl border-2 px-3 py-2 font-bold ${/^\p{Extended_Pictographic}/u.test(choice) ? "text-4xl" : "text-base"} ${
                sent === i ? "border-gold bg-gold text-ink" : "border-line bg-ink text-paper hover:border-gold"
              } disabled:cursor-default`}
            >
              {choice}
            </button>
          ))}
        </div>
        <p className="text-center text-xs text-muted">
          {memorising ? "Look closely…" : `${Math.ceil(answerLeft)} s left · one wrong answer or running out of time throws you 2 km away`}
        </p>
      </div>
    </div>
  );
}

/** What a key earned on top: first to it, golden minutes, a showdown won. */
function Bonuses({ bonuses }: { bonuses: Bonus[] }) {
  if (!bonuses.length) return null;
  return (
    <ul className="flex flex-col gap-1 rounded-2xl bg-[#3B2F0A] p-3 text-sm font-bold text-gold" aria-label="Bonuses">
      {bonuses.map((b) => (
        <li key={b.kind} className="loota-wonder-banner">
          {BONUS_TEXT[b.kind]}
          {b.kind === "showdown" && b.rival ? ` against ${b.rival}` : ""}: +{b.coins} coins
        </li>
      ))}
    </ul>
  );
}

/**
 * The player's hunt in one card: place, each key's time, medals, bonus coins (owner, 4 Dec 2026: "I like the other
 * card… I just want to show the prize on the card and be able to share it"). A winner's card says what they won.
 * Share sends the same card as a picture (drawn by the server, /card/<hunt>/<hunter>/image) through the phone's share
 * sheet (WhatsApp, Instagram, Facebook…) with a link to the card's page, whose preview is the card; WhatsApp, Facebook
 * and X buttons share the link; Save keeps the picture.
 */
function RecapCard({ recap, huntId, username, onClose }: { recap: HuntRecap; huntId: string; username: string; onClose: () => void }) {
  const total = recap.finishedAt ? Math.round((Date.parse(recap.finishedAt) - Date.parse(recap.joinedAt)) / 60000) : null;
  const medalIcon = { first: "🥇", golden: "✨", showdown: "⚔️" } as const;
  const winner = recap.place != null && recap.place <= recap.winners && !/no prize/i.test(recap.prize);
  const won = winner ? prizeAmount(recap.prize) : null;
  const page = username ? cardPath(huntId, username) : null;
  const image = page ? `${page}/image` : null;
  const [note, setNote] = useState<string | null>(null);
  const url = page && typeof window !== "undefined" ? `${window.location.origin}${page}` : "";
  const text = shareText({ won, winner, place: recap.place, hunters: recap.hunters, keys: recap.keys, title: recap.title });

  async function share() {
    setNote(null);
    try {
      if (image && navigator.canShare) {
        const blob = await fetch(image).then((r) => (r.ok ? r.blob() : Promise.reject(new Error("no card"))));
        const file = new File([blob], "loota-card.png", { type: "image/png" });
        if (navigator.canShare({ files: [file] })) {
          await navigator.share({ files: [file], text: `${text} ${url}` });
          return;
        }
      }
      if (navigator.share) await navigator.share({ text, url });
      else {
        await navigator.clipboard.writeText(`${text} ${url}`);
        setNote("Link copied: paste it anywhere.");
      }
    } catch (e) {
      if ((e as Error)?.name !== "AbortError") setNote("Couldn't open sharing here. Try the buttons below.");
    }
  }

  // One round icon in the column beside the card
  const icon = "flex size-11 shrink-0 items-center justify-center rounded-full shadow-lg ring-1 ring-white/15 transition active:scale-95";
  const linkIcon = (href: string, label: string, bg: string, svg: ReactNode) => (
    <a href={href} target="_blank" rel="noopener noreferrer" aria-label={label} title={label} className={`${icon} ${bg}`}>
      {svg}
    </a>
  );
  async function toInstagram() {
    // Instagram has no web link to post to: on a phone, its share sheet with the picture (Instagram is in it); on a
    // computer (no share sheet worth the name), save the picture to post from the phone
    const phone = window.matchMedia("(pointer: coarse)").matches;
    if (phone && typeof navigator.canShare === "function") return share();
    if (image) {
      const a = document.createElement("a");
      a.href = image;
      a.download = "loota-card.png";
      a.click();
      setNote("Picture saved: post it on Instagram from your phone.");
    }
  }

  return (
    <div className="pointer-events-auto fixed inset-0 z-[60] flex items-center justify-center bg-ink/95 p-3 backdrop-blur-sm" onClick={onClose}>
      <div role="dialog" aria-label="Your hunt" className="flex max-h-full w-full max-w-md items-start gap-2" onClick={(e) => e.stopPropagation()}>
        <div className="loota-wonder-banner flex max-h-[calc(100dvh-1.5rem)] min-w-0 flex-1 flex-col gap-2.5 overflow-y-auto rounded-3xl bg-[#F5ECD8] p-5 text-[#3A2410]">
          <LootaLogo height={44} tone="dark" />
          <p className="text-xs font-extrabold uppercase tracking-widest text-[#8A5A00]">{recap.title}</p>
          <p className="font-display text-5xl font-extrabold leading-none">{recap.place ? ordinal(recap.place) : `${recap.keysHeld}/${recap.keys}`}</p>
          <p className="text-sm">
            {recap.place ? `of ${recap.hunters} hunters` : "keys so far"}
            {total != null ? ` · ${total} minutes` : ""}
            {winner && !won ? " · a winner!" : ""}
          </p>
          {winner && (
            <p className="flex items-center gap-1.5 self-start whitespace-nowrap rounded-2xl bg-[#3A2410] px-3 py-1.5 font-display text-lg font-extrabold leading-tight text-gold" data-won>
              <span aria-hidden="true">🏆</span>
              {won ? `You won ${won}` : "A winner!"}
            </p>
          )}
          <ol className="flex flex-col gap-1 border-t border-[#3A2410]/20 pt-2 text-sm">
            {recap.perKey.map((k) => (
              <li key={k.key} className="flex justify-between">
                <span>🗝 Key {k.key}</span>
                <span className="font-bold">
                  {k.minutes} min{k.tries > 1 ? ` · ${k.tries} tries` : ""}
                </span>
              </li>
            ))}
          </ol>
          {recap.medals.length > 0 && (
            <p className="text-sm" aria-label="Medals">
              {recap.medals.map((m, i) => (
                <span key={i} className="mr-2">
                  {medalIcon[m.kind]} Key {m.key}
                </span>
              ))}
              <b>+{recap.bonusCoins} coins</b>
            </p>
          )}
          {recap.roadEvents > 0 && <p className="text-xs text-[#5A4020]">{recap.roadEvents} adventures on the road</p>}
          {note && (
            <p role="status" className="rounded-xl bg-[#3A2410]/10 px-3 py-1.5 text-xs font-bold">
              {note}
            </p>
          )}
        </div>
        <div className="flex shrink-0 flex-col items-center gap-2" aria-label="Share to">
          <button type="button" onClick={onClose} aria-label="Close" title="Close" className={`${icon} mb-2 bg-ink-2 text-paper`}>
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" aria-hidden="true">
              <path d="M6 6l12 12M18 6L6 18" />
            </svg>
          </button>
          {url &&
            linkIcon(
              `https://wa.me/?text=${encodeURIComponent(`${text} ${url}`)}`,
              "Share on WhatsApp",
              "bg-[#25D366] text-white",
              <svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                <path d="M12 2.2a9.8 9.8 0 00-8.4 14.8L2.3 21.7l4.8-1.3A9.8 9.8 0 1012 2.2zm0 1.8a8 8 0 11-4.1 14.9l-.3-.2-2.8.8.8-2.7-.2-.3A8 8 0 0112 4z" />
                <path d="M8.9 7.4c.2 0 .4 0 .6.4l.8 1.9c.1.2 0 .4-.1.6l-.5.6c-.1.1-.2.3 0 .5.5.9 1.3 1.7 2.2 2.2.2.1.4.1.5 0l.7-.8c.2-.2.4-.2.6-.1l1.8.9c.2.1.4.2.4.4 0 .5-.2 1.2-.7 1.6-.6.4-1.4.6-2.3.3a9 9 0 01-5.2-4.6c-.5-1-.4-2.1.2-2.7.3-.3.6-.4.9-.4z" />
              </svg>,
            )}
          <button type="button" onClick={() => void toInstagram()} aria-label="Share on Instagram" title="Instagram" className={`${icon} bg-[radial-gradient(circle_at_30%_110%,#FFD86B_0%,#FA7E1E_25%,#D62976_55%,#962FBF_75%,#4F5BD5_100%)] text-white`}>
            <svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
              <rect x="3.5" y="3.5" width="17" height="17" rx="5" />
              <circle cx="12" cy="12" r="4" />
              <circle cx="17.3" cy="6.7" r="1.1" fill="currentColor" stroke="none" />
            </svg>
          </button>
          {url &&
            linkIcon(
              `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(url)}`,
              "Share on Facebook",
              "bg-[#1877F2] text-white",
              <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                <path d="M13.6 21v-7.6h2.6l.4-3h-3V8.5c0-.9.3-1.5 1.5-1.5h1.6V4.3c-.3 0-1.2-.1-2.3-.1-2.3 0-3.9 1.4-3.9 4v2.2H7.9v3h2.6V21h3.1z" />
              </svg>,
            )}
          {url &&
            linkIcon(
              `https://x.com/intent/post?text=${encodeURIComponent(text)}&url=${encodeURIComponent(url)}`,
              "Share on X",
              "bg-black text-white",
              <svg width="17" height="17" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                <path d="M17.8 3h3.1l-6.8 7.7L22 21h-6.2l-4.9-6.4L5.3 21H2.2l7.3-8.3L2 3h6.4l4.4 5.8L17.8 3zm-1.1 16.2h1.7L7.4 4.7H5.6l11.1 14.5z" />
              </svg>,
            )}
          {image && (
            <a href={image} download="loota-card.png" aria-label="Save the card as a picture" title="Save picture" className={`${icon} bg-paper text-ink`}>
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M12 4v11M7 10l5 5 5-5M5 20h14" />
              </svg>
            </a>
          )}
        </div>
      </div>
    </div>
  );
}

/** A small ✕ for a message on the card: nothing stays there for good (owner, 22 Dec 2026). */
function CloseX({ label, onClose }: { label: string; onClose: () => void }) {
  return (
    <button
      type="button"
      onClick={onClose}
      aria-label={label}
      title="Close"
      className="-m-1 flex size-8 shrink-0 items-center justify-center rounded-lg text-paper/70 hover:bg-ink"
    >
      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true">
        <path d="M6 6l12 12M18 6L6 18" />
      </svg>
    </button>
  );
}
