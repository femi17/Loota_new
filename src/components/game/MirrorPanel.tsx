"use client";

// The Mirror of Many on screen (owner, 22 Dec 2026): nothing over the map but a small chip with its clock. Entering a
// place to go (a tap on the map, or a search) asks who goes: "a modal shows, 2 avatar inside, click on one to go, pick
// means by choosing an Icon, walk bicycle, motobike or car". The chip opens the copies (to become one). When the Mirror
// breaks with the bodies apart, the hunter picks the one that stays. A copy pays as it goes from the hunter's energy and
// its vehicle's fuel, rests when tired and buys fuel from the hunter's coins: nothing is paid up front. A far place (another
// state or country) offers a flight, and a place across town a bus or a train: to the stop, wait and pay, ride, walk on.
import { HunterFigure } from "@/components/HunterFigure";
import type { AvatarLook } from "@/lib/avatar";
import { COPY_MODE_ICON, MIRROR_MODE_ICON, MIRROR_MODE_NAME, MIRROR_VEHICLE_WHY, RIDE_ICON, sendCost, type CopyMode, type MirrorMode, type MirrorVehicle, type RideKind } from "@/game/mirror";

export type MirrorView = {
  secondsLeft: number;
  copies: { n: 1 | 2; mode: CopyMode; metres: number; moving: boolean; etaS: number; shattered: boolean; status: keyof typeof STATUS | null; travelled: string }[];
  /** A place entered: who goes there (the copy picked, and how far it is by road from that copy). */
  ask: {
    name: string;
    picked: 1 | 2 | null;
    metres: number | null;
    finding: boolean;
    /** The rides the picked copy could take there: a bus, a train, a flight (stops, about how long in all, the fare). */
    trips: { kind: RideKind; from: string; to: string; line: string | null; fare: number; seconds: number; reaches: boolean; via: MirrorMode }[];
  } | null;
  vehicles: MirrorVehicle[];
  energy: number;
  coins: number;
  /** The copies' window (from the chip). */
  list: boolean;
  /** The Mirror broke with the bodies apart: which stays. */
  ending: { copies: { n: 1 | 2; metres: number }[] } | null;
  busy: boolean;
};

export type MirrorApi = {
  choose: (n: 1 | 2) => void;
  send: (mode: MirrorMode) => void;
  trip: (kind: RideKind) => void;
  myself: () => void;
  cancel: () => void;
  openList: () => void;
  become: (n: 1 | 2) => void;
  keep: (n: 0 | 1 | 2) => void;
};

const mmss = (s: number) => `${Math.floor(Math.max(0, s) / 60)}:${String(Math.floor(Math.max(0, s) % 60)).padStart(2, "0")}`;
const far = (m: number) => (m < 1000 ? `${Math.round(m)} m` : `${(m / 1000).toFixed(m < 10000 ? 1 : 0)} km`);
const MODES: MirrorMode[] = ["walk", "bicycle", "motorbike", "car"];
const STATUS = {
  rest: "😴 resting",
  fuel: "⛽ buying fuel",
  stuck: "⛽ empty: no coins",
  checkin: "🛫 checking in",
  wait_bus: "🚏 waiting for the bus",
  wait_train: "🚉 waiting for the train",
  fly: "✈️ flying",
  bus: "🚌 on the bus",
  train: "🚆 on the train",
  fare: "🎫 short of the fare",
} as const;
/** On a ride (can't be sent or become till it gets off) */
const RIDING = new Set<string>(["fly", "bus", "train"]);
const BOARDING = new Set<string>(["fly", "bus", "train", "checkin", "wait_bus", "wait_train"]);
const RIDE_WHERE: Record<RideKind, string> = { bus: "to the stop", train: "to the station", plane: "to the airport" };
/** A copy's line: how it goes, how far, and what it's doing. */
const copyLine = (c: MirrorView["copies"][number], there: string) =>
  c.shattered ? "shattered" : `${COPY_MODE_ICON[c.mode]} ${far(c.metres)}${c.status ? ` · ${STATUS[c.status]}` : c.moving ? ` · ${there}${mmss(c.etaS)}` : ""}`;

/** The Mirror's chip among the Wonder chips: its clock; a tap shows the copies. */
export function MirrorChip({ view, api, className }: { view: MirrorView; api: MirrorApi; className: string }) {
  return (
    <button type="button" onClick={api.openList} className={`${className} pointer-events-auto bg-[#2A1747] text-[#C3A6FF] ring-1 ring-[#9B5DE5]`} aria-label="The Mirror of Many: your copies" data-mirror-chip>
      <span aria-hidden="true">🪞</span>
      {mmss(view.secondsLeft)}
    </button>
  );
}

function Shell({ title, onClose, children }: { title: string; onClose?: () => void; children: React.ReactNode }) {
  return (
    <div className="pointer-events-auto fixed inset-0 z-40 flex items-center justify-center bg-ink/55 px-3 py-2" onClick={onClose}>
      <div className="max-h-[94%] w-full max-w-sm overflow-y-auto rounded-2xl bg-[#2A1747] p-4 text-paper shadow-2xl ring-2 ring-[#9B5DE5] short:p-2.5" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-start gap-2">
          <p className="flex-1 text-base font-extrabold text-[#C3A6FF] short:text-sm">{title}</p>
          {onClose && (
            <button type="button" onClick={onClose} className="-mr-1 -mt-1 grid h-8 w-8 place-items-center rounded-full bg-paper/15 text-lg font-bold leading-none active:scale-95" aria-label="Close" data-mirror-close>
              ×
            </button>
          )}
        </div>
        {children}
      </div>
    </div>
  );
}

/** A copy as a little figure to tap. */
function CopyButton({ look, copy, chosen, disabled, onClick, data }: { look: AvatarLook; copy: MirrorView["copies"][number]; chosen: boolean; disabled: boolean; onClick: () => void; data: Record<string, string> }) {
  return (
    <button
      type="button"
      disabled={disabled || copy.shattered}
      onClick={onClick}
      className={`flex flex-1 flex-col items-center gap-1 rounded-xl px-2 py-2 active:scale-95 disabled:opacity-45 short:flex-row short:justify-center short:gap-2 short:py-1.5 ${chosen ? "bg-[#9B5DE5] ring-2 ring-gold" : "bg-paper/10 ring-1 ring-[#C3A6FF]/50"}`}
      {...data}
    >
      <span className={copy.shattered ? "opacity-40 grayscale" : ""}>
        <HunterFigure look={look} width={34} />
      </span>
      <span className="flex flex-col items-center text-xs font-extrabold short:items-start">
        Copy {copy.n}
        <span className="text-[11px] font-semibold text-paper/75">{copyLine(copy, "")}</span>
        {!copy.shattered && (
          <span className="text-[10px] font-semibold text-[#C3A6FF]" data-mirror-travelled={copy.n}>
            🛣 {copy.travelled} travelled
          </span>
        )}
      </span>
    </button>
  );
}

export function MirrorOverlays({ view, api, look }: { view: MirrorView; api: MirrorApi; look: AvatarLook }) {
  if (view.ending) {
    return (
      <Shell title="🪞 The Mirror breaks">
        <div data-mirror-ending>
        <p className="mt-1 text-sm font-semibold text-paper/85">Your copies stand in different places. Which of you stays?</p>
        <div className="mt-3 flex flex-col gap-2 short:mt-2 short:gap-1.5">
          <button type="button" disabled={view.busy} onClick={() => api.keep(0)} className="h-11 rounded-xl bg-[#9B5DE5] px-3 text-sm font-extrabold text-white active:scale-95 disabled:opacity-50 short:h-9" data-mirror-keep="0">
            Stay as you are (here)
          </button>
          {view.ending.copies.map((c) => (
            <button key={c.n} type="button" disabled={view.busy} onClick={() => api.keep(c.n)} className="h-11 rounded-xl bg-paper/15 px-3 text-sm font-extrabold text-paper ring-1 ring-[#C3A6FF]/60 active:scale-95 disabled:opacity-50 short:h-9" data-mirror-keep={c.n}>
              Become Copy {c.n} · {far(c.metres)} away
            </button>
          ))}
        </div>
        </div>
      </Shell>
    );
  }

  if (view.ask) {
    const a = view.ask;
    const owned = new Map(view.vehicles.map((v) => [v.kind as MirrorMode, v]));
    return (
      <Shell title={`🪞 Who goes to ${a.name}?`} onClose={api.cancel}>
        <div data-mirror-ask>
          <div className="mt-2 flex gap-2 short:mt-1.5">
            {view.copies.map((c) => (
              <CopyButton key={c.n} look={look} copy={c} chosen={a.picked === c.n} disabled={view.busy || BOARDING.has(c.status ?? "")} onClick={() => api.choose(c.n)} data={{ "data-mirror-copy": String(c.n) }} />
            ))}
          </div>
          {a.picked && (
            <div className="mt-3 short:mt-2">
              <p className="text-xs font-bold text-paper/80">
                {a.finding
                  ? "Finding the way…"
                  : a.metres !== null
                    ? `Copy ${a.picked}: ${far(a.metres)} by road. How does it go?`
                    : a.trips.length
                      ? `No road there for Copy ${a.picked}: it can ride.`
                      : "Finding the way…"}
              </p>
              {!a.finding && a.metres !== null && (
                <div className="mt-1.5 grid grid-cols-4 gap-1.5" data-mirror-modes>
                  {MODES.map((mode) => {
                    const v = owned.get(mode);
                    const why = mode === "walk" ? null : !v ? "not yours" : v.why ? (MIRROR_VEHICLE_WHY[v.why] ?? "can't go") : null;
                    const cost = sendCost(mode, a.metres!, view.secondsLeft);
                    return (
                      <button
                        key={mode}
                        type="button"
                        disabled={view.busy || !!why}
                        onClick={() => api.send(mode)}
                        className="flex flex-col items-center gap-0.5 rounded-xl bg-paper/10 px-1 py-2 ring-1 ring-[#C3A6FF]/50 active:scale-95 disabled:opacity-40 short:py-1"
                        aria-label={`${MIRROR_MODE_NAME[mode]}${why ? `: ${why}` : ""}`}
                        data-mirror-mode={mode}
                      >
                        <span className="text-2xl leading-none short:text-xl" aria-hidden="true">{MIRROR_MODE_ICON[mode]}</span>
                        <span className="text-[10px] font-bold leading-tight text-paper/80">
                          {why ?? `${mmss(cost.seconds)}${cost.reaches ? "" : " ⌛"}`}
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}
              {!a.finding &&
                a.trips.map((t) => (
                  <button
                    key={t.kind}
                    type="button"
                    disabled={view.busy}
                    onClick={() => api.trip(t.kind)}
                    className="mt-1.5 flex w-full items-center gap-2 rounded-xl bg-[#9B5DE5]/35 px-2.5 py-2 text-left ring-1 ring-[#C3A6FF] active:scale-95 disabled:opacity-40 short:py-1"
                    data-mirror-trip={t.kind}
                    {...(t.kind === "plane" ? { "data-mirror-fly": "" } : {})}
                  >
                    <span className="text-2xl leading-none short:text-xl" aria-hidden="true">{RIDE_ICON[t.kind]}</span>
                    <span className="flex min-w-0 flex-col">
                      <span className="truncate text-xs font-extrabold">
                        {t.kind === "plane" ? "Fly" : t.kind === "bus" ? "Bus:" : "Train:"} {t.from} → {t.to}
                      </span>
                      <span className="text-[10px] font-semibold text-paper/75">
                        {t.line ? `${t.line} · ` : ""}
                        {MIRROR_MODE_ICON[t.via]} {RIDE_WHERE[t.kind]} · about {mmss(t.seconds)}
                        {t.reaches ? "" : " ⌛"} · 🎫 {t.fare} coins
                      </span>
                    </span>
                  </button>
                ))}
              <p className="mt-1.5 text-[10px] font-semibold text-paper/60">
                It spends your energy (⚡{Math.round(view.energy)}) as it goes, rests when tired, and buys fuel from your coins (🪙{view.coins}).
              </p>
            </div>
          )}
          <button type="button" onClick={api.myself} className="mt-3 h-9 w-full rounded-xl bg-paper/10 text-xs font-extrabold text-paper/85 active:scale-95 short:mt-2 short:h-8" data-mirror-myself>
            Go myself
          </button>
        </div>
      </Shell>
    );
  }

  if (view.list) {
    return (
      <Shell title={`🪞 Your copies · ${mmss(view.secondsLeft)}`} onClose={api.cancel}>
        <p className="mt-1 text-xs font-semibold text-paper/75">To send one, enter a place: tap the map or search. Tap Become to swap into a copy.</p>
        <div className="mt-2 flex flex-col gap-2" data-mirror-list>
          {view.copies.map((c) => (
            <div key={c.n} className="flex items-center gap-2 rounded-xl bg-paper/10 px-2 py-1.5">
              <span className={c.shattered ? "opacity-40 grayscale" : ""}>
                <HunterFigure look={look} width={26} />
              </span>
              <span className="min-w-0 flex-1 text-xs font-extrabold">
                Copy {c.n}{" "}
                <span className="font-semibold text-paper/75">· {copyLine(c, "there in ")}</span>
                {!c.shattered && <span className="block text-[10px] font-semibold text-[#C3A6FF]">🛣 {c.travelled} travelled</span>}
              </span>
              {!c.shattered && !RIDING.has(c.status ?? "") && (
                <button type="button" disabled={view.busy} onClick={() => api.become(c.n)} className="h-8 rounded-lg bg-[#9B5DE5] px-3 text-xs font-extrabold text-white active:scale-95 disabled:opacity-50" data-mirror-become={c.n}>
                  Become
                </button>
              )}
            </div>
          ))}
        </div>
      </Shell>
    );
  }
  return null;
}
