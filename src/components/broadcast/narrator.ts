/**
 * The broadcast's narrator (owner, 6 Dec 2026: "AI as a narrator on the OBS when streaming", option 1: pre-recorded
 * lines). Clips in a Nigerian commentator's voice (ElevenLabs, recorded by the owner; the lines are in
 * docs/marketing/narrator/lines.md) live in /narrator/<group>-<n>.mp3 (the clock's: /narrator/left-<minutes>.mp3). The broadcast page plays them, and OBS takes them in
 * through the Browser Source's "Control audio via OBS".
 *  - A game event (from broadcast_state), a new leader, the clock (60, 30, 10 and 1 minutes left, the end) and quiet
 *    spells (nothing said for a while) each have a group of lines; one version is picked at random, never the one just
 *    played.
 *  - One line at a time, a short gap between. When several are waiting, the biggest moment goes first, and lines too old
 *    to be news are dropped.
 *  - Never a hunter's name and never where a key is: the banner on screen says who.
 *  - Clips are evened out in loudness as they're decoded.
 */

/** Each group: how many versions were recorded, and how big a moment it is (higher goes first). */
const GROUPS = {
  open: [2, 10], over: [2, 10], first: [2, 10], winner: [2, 9], "left-1": [1, 9],
  key: [3, 8], "left-10": [1, 8], finished: [2, 7], leader: [3, 7], siege: [2, 7], "left-30": [1, 7],
  trial: [3, 6], failed: [3, 6], chase: [3, 6], caught: [2, 6], escaped: [2, 6], cheat: [2, 6], dome: [2, 6],
  chest: [2, 6], "left-60": [1, 6],
  lamp: [2, 5], djinn: [2, 5], trap: [2, 5], decoy: [2, 5], faint: [2, 5], idle: [2, 5],
  flight: [2, 4], landed: [2, 4], bail: [2, 3], tyre: [1, 2], joined: [2, 1], quiet: [6, 0],
} as const satisfies Record<string, readonly [number, number]>;
export type LineGroup = keyof typeof GROUPS;

type Event = { at: string; kind: string; text: string };
type Hunter = { id: string; keysHeld: number; place: number | null };
type Show = { hunt: { startsAt: string; endsAt: string }; hunters: Hunter[] };

/** A game event's lines, or none (a hunter caught after a chase is told by the chase's end, not again by the cell). */
export function groupFor(e: Event): LineGroup | null {
  switch (e.kind) {
    case "trial": return "trial";
    case "key": return "key";
    case "failed": return "failed";
    case "finished": return /\b1st\b/.test(e.text) && /WINS/.test(e.text) ? "first" : /WINS/.test(e.text) ? "winner" : "finished";
    case "joined": return "joined";
    case "dome": return "dome";
    case "siege": return "siege";
    case "chest": return "chest";
    case "decoy": return "decoy";
    case "trap": return "trap";
    case "road_fixed": return "tyre";
    case "faint": return "faint";
    case "jail": return /idling/.test(e.text) ? "idle" : null;
    case "cheat": return "cheat";
    case "bail": return "bail";
    case "chase": return "chase";
    case "chase_end": return e.text.startsWith("🚔") ? "caught" : "escaped";
    case "lamp": return "lamp";
    case "wonder": return "djinn";
    case "flight": return "flight";
    case "landed": return "landed";
    default: return null;
  }
}

const GAP_MS = 1200; // between two lines
const STALE_MS = 25_000; // a line waiting longer than this is old news
const QUIET_MS = 150_000; // nothing said for this long: a quiet-spell line
const JOINED_EVERY_MS = 180_000; // "a new hunter joined", now and then, not for every one
const TARGET_RMS = 0.13;

export class Narrator {
  private ctx: AudioContext | null = null;
  private out: GainNode | null = null;
  private clips = new Map<string, Promise<{ buffer: AudioBuffer; gain: number } | null>>();
  private queue: { group: LineGroup; at: number }[] = [];
  private playing = false;
  private last = new Map<LineGroup, number>(); // the version played last, per group
  private lastSaid = Date.now();
  private lastJoined = 0;
  private leader: string | null | undefined = undefined; // undefined: not seen yet
  private clock: number | null = null; // minutes left at the last look
  private opened = false;
  private ended = false;
  enabled = false;
  /** For tests and the page: what's been said, newest last. */
  said: string[] = [];

  /** Sound on (a tap on the page lets the browser play it; OBS plays it as it is). Resolves once it's running, or held. */
  enable(): Promise<void> {
    this.enabled = true;
    if (!this.ctx) {
      this.ctx = new AudioContext();
      this.out = this.ctx.createGain();
      this.out.connect(this.ctx.destination);
    }
    this.lastSaid = Date.now();
    return this.ctx.resume().catch(() => undefined);
  }
  disable() {
    this.enabled = false;
    this.queue = [];
    void this.ctx?.suspend().catch(() => undefined);
  }
  /** Whether the browser is holding the sound back until the page is tapped. */
  get waiting() {
    return this.enabled && this.ctx?.state === "suspended";
  }
  resume() {
    if (this.enabled) void this.ctx?.resume().catch(() => undefined);
  }

  /**
   * Each poll of the show: its new events (none on the first, which only sets where things stand), the leader and the
   * clock. `first`: the first poll since the page opened.
   */
  observe(show: Show, fresh: Event[], first: boolean, nowMs = Date.now()) {
    const ends = Date.parse(show.hunt.endsAt), starts = Date.parse(show.hunt.startsAt);
    const live = nowMs >= starts && nowMs < ends;
    // Leader: the top of the board with a key (or finished)
    const top = show.hunters.find((h) => h.place != null || h.keysHeld > 0) ?? null;
    const leader = top?.id ?? null;
    const minutes = (ends - nowMs) / 60_000;
    if (first) {
      this.leader = leader;
      this.clock = minutes;
      this.ended = !live && nowMs >= ends;
      if (live && !this.opened) {
        this.opened = true;
        this.say("open", nowMs);
      }
      return;
    }
    for (const e of [...fresh].reverse()) {
      const g = groupFor(e);
      if (!g) continue;
      if (g === "joined") {
        if (nowMs - this.lastJoined < JOINED_EVERY_MS) continue;
        this.lastJoined = nowMs;
      }
      this.say(g, nowMs);
    }
    // A new leader (not when it's their win: the finish says it)
    if (this.leader !== undefined && leader && leader !== this.leader && top?.place == null) this.say("leader", nowMs);
    this.leader = leader;
    // The clock
    if (this.clock !== null) {
      for (const [m, g] of [[60, "left-60"], [30, "left-30"], [10, "left-10"], [1, "left-1"]] as const) {
        if (this.clock > m && minutes <= m && minutes > 0) this.say(g, nowMs);
      }
      if (this.clock > 0 && minutes <= 0 && !this.ended) {
        this.ended = true;
        this.say("over", nowMs);
      }
    }
    this.clock = minutes;
    // A quiet spell
    if (live && !this.playing && !this.queue.length && nowMs - this.lastSaid > QUIET_MS) this.say("quiet", nowMs);
  }

  /** Queue a line from a group (the biggest moment first; old news dropped). */
  say(group: LineGroup, nowMs = Date.now()) {
    if (!this.enabled) return;
    if (this.queue.some((q) => q.group === group)) return; // the same kind of moment is already waiting
    this.queue.push({ group, at: nowMs });
    this.lastSaid = nowMs;
    void this.next();
  }

  private async next() {
    if (this.playing || !this.ctx || !this.out) return;
    const now = Date.now();
    this.queue = this.queue.filter((q) => now - q.at < STALE_MS);
    if (!this.queue.length) return;
    this.queue.sort((a, b) => GROUPS[b.group][1] - GROUPS[a.group][1] || a.at - b.at);
    const { group } = this.queue.shift()!;
    this.playing = true;
    try {
      const n = this.pick(group);
      const file = group.startsWith("left-") ? group : `${group}-${n}`; // (the clock's lines have one version, unnumbered)
      const clip = await this.load(file);
      if (clip && this.enabled && this.ctx.state === "running") {
        const src = this.ctx.createBufferSource();
        src.buffer = clip.buffer;
        const level = this.ctx.createGain();
        level.gain.value = clip.gain;
        src.connect(level).connect(this.out);
        this.said.push(file);
        if (this.said.length > 50) this.said.shift();
        this.lastSaid = Date.now();
        await new Promise<void>((done) => {
          src.onended = () => done();
          src.start();
        });
        this.lastSaid = Date.now();
      }
    } finally {
      await new Promise((r) => setTimeout(r, GAP_MS));
      this.playing = false;
      void this.next();
    }
  }

  /** A version of the group's line, not the one played last. */
  private pick(group: LineGroup) {
    const count = GROUPS[group][0];
    const was = this.last.get(group);
    let n = 1 + Math.floor(Math.random() * count);
    if (count > 1 && n === was) n = (n % count) + 1;
    this.last.set(group, n);
    return n;
  }

  private load(id: string) {
    let clip = this.clips.get(id);
    if (!clip) {
      const ctx = this.ctx!;
      clip = fetch(`/narrator/${id}.mp3`)
        .then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(String(r.status)))))
        .then((b) => ctx.decodeAudioData(b))
        .then((buffer) => {
          // Evened out: to one loudness, never clipping
          let peak = 0, sum = 0;
          const ch = buffer.getChannelData(0);
          for (let i = 0; i < ch.length; i++) {
            const x = Math.abs(ch[i]);
            if (x > peak) peak = x;
            sum += x * x;
          }
          const rms = Math.sqrt(sum / Math.max(1, ch.length));
          const gain = Math.min(rms > 0 ? TARGET_RMS / rms : 1, peak > 0 ? 0.98 / peak : 1, 2);
          return { buffer, gain };
        })
        .catch(() => null);
      this.clips.set(id, clip);
    }
    return clip;
  }
}
