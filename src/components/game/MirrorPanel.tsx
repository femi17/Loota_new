"use client";

// The Mirror of Many on screen (owner, 22 Dec 2026): "2 copies plus yourself making 3… only you can give them direction";
// send a copy anywhere (a tap on the map, then how it travels), become one, and when the Mirror breaks with the bodies
// apart, pick the one you stay as.
import { MIRROR_MODE_ICON, MIRROR_MODE_NAME, MIRROR_VEHICLE_WHY, sendCost, type MirrorMode, type MirrorVehicle } from "@/game/mirror";

export type MirrorView = {
  secondsLeft: number;
  copies: { n: 1 | 2; mode: MirrorMode; metres: number; moving: boolean; etaS: number; shattered: boolean }[];
  /** Waiting for a tap on the map: where this copy goes. */
  picking: 1 | 2 | null;
  /** A spot picked: how far it is by road, and what it can travel by. */
  pending: { n: 1 | 2; metres: number; vehicles: MirrorVehicle[]; energy: number } | null;
  /** The Mirror broke with the bodies apart: which stays. */
  ending: { copies: { n: 1 | 2; metres: number }[] } | null;
  busy: boolean;
};

export type MirrorApi = {
  pick: (n: 1 | 2) => void;
  cancel: () => void;
  send: (mode: MirrorMode) => void;
  become: (n: 1 | 2) => void;
  keep: (n: 0 | 1 | 2) => void;
};

const mmss = (s: number) => `${Math.floor(Math.max(0, s) / 60)}:${String(Math.floor(Math.max(0, s) % 60)).padStart(2, "0")}`;
const far = (m: number) => (m < 1000 ? `${Math.round(m)} m` : `${(m / 1000).toFixed(m < 10000 ? 1 : 0)} km`);

/** The Mirror's card among the Wonder chips: its clock, and each copy with Send and Become. */
export function MirrorPanel({ view, api }: { view: MirrorView; api: MirrorApi }) {
  return (
    <div className="pointer-events-auto flex w-full max-w-xs flex-col gap-1 rounded-lg bg-[#2A1747] px-2.5 py-2 text-xs font-bold text-paper ring-1 ring-[#9B5DE5]" aria-label="The Mirror of Many" data-mirror-panel>
      <span className="flex items-center gap-1.5 text-[#C3A6FF]">
        <span aria-hidden="true">🪞</span> You + 2 copies · {mmss(view.secondsLeft)}
      </span>
      {view.copies.map((c) => (
        <div key={c.n} className="flex items-center gap-1.5" data-mirror-copy={c.n}>
          <span className="min-w-0 flex-1 truncate">
            Copy {c.n}{" "}
            {c.shattered ? (
              <span className="font-semibold text-paper/60">· shattered</span>
            ) : (
              <span className="font-semibold text-paper/75">
                · {MIRROR_MODE_ICON[c.mode]} {far(c.metres)}
                {c.moving ? ` · there in ${mmss(c.etaS)}` : ""}
              </span>
            )}
          </span>
          {!c.shattered && (
            <>
              <button type="button" disabled={view.busy} onClick={() => api.pick(c.n)} className="h-7 rounded-md bg-[#9B5DE5] px-2 text-[11px] font-extrabold text-white active:scale-95 disabled:opacity-50" data-mirror-send={c.n}>
                Send
              </button>
              <button type="button" disabled={view.busy} onClick={() => api.become(c.n)} className="h-7 rounded-md bg-paper/15 px-2 text-[11px] font-extrabold text-paper ring-1 ring-[#C3A6FF]/60 active:scale-95 disabled:opacity-50" data-mirror-become={c.n}>
                Become
              </button>
            </>
          )}
        </div>
      ))}
    </div>
  );
}

/** Over the map while a spot is picked for a copy, then how it travels there, then the end of the Mirror. */
export function MirrorOverlays({ view, api }: { view: MirrorView; api: MirrorApi }) {
  if (view.ending) {
    return (
      <div className="absolute inset-0 z-40 flex items-center justify-center bg-ink/60 px-4" data-mirror-ending>
        <div className="w-full max-w-sm rounded-2xl bg-[#2A1747] p-4 text-paper shadow-2xl ring-2 ring-[#9B5DE5] short:p-3">
          <p className="text-base font-extrabold text-[#C3A6FF]">🪞 The Mirror breaks</p>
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
      </div>
    );
  }
  if (view.pending) {
    const p = view.pending;
    const modes: { mode: MirrorMode; why: string | null; fuel: number | null }[] = [
      { mode: "walk", why: null, fuel: null },
      ...p.vehicles.map((v) => ({ mode: v.kind as MirrorMode, why: v.why ? (MIRROR_VEHICLE_WHY[v.why] ?? "can't go now") : null, fuel: v.kind === "bicycle" ? null : v.fuel })),
    ];
    return (
      <div className="absolute inset-x-0 bottom-0 z-40 flex justify-center px-3 pb-3" data-mirror-sheet>
        <div className="w-full max-w-sm rounded-2xl bg-[#2A1747] p-3 text-paper shadow-2xl ring-2 ring-[#9B5DE5]">
          <p className="text-sm font-extrabold text-[#C3A6FF]">🪞 Send Copy {p.n} · {far(p.metres)} by road</p>
          <p className="text-[11px] font-semibold text-paper/70">Its energy and fuel come out of yours. You have ⚡{Math.floor(p.energy)}.</p>
          <div className="mt-2 flex flex-col gap-1.5 short:gap-1">
            {modes.map((m) => {
              const cost = sendCost(m.mode, p.metres, view.secondsLeft);
              const short = !m.why && (cost.energy > p.energy || (m.fuel !== null && cost.fuel > m.fuel));
              return (
                <button
                  key={m.mode}
                  type="button"
                  disabled={view.busy || !!m.why || short}
                  onClick={() => api.send(m.mode)}
                  className="flex h-10 items-center gap-2 rounded-xl bg-paper/10 px-3 text-left text-xs font-bold ring-1 ring-[#C3A6FF]/50 active:scale-95 disabled:opacity-45 short:h-9"
                  data-mirror-mode={m.mode}
                >
                  <span className="text-base" aria-hidden="true">{MIRROR_MODE_ICON[m.mode]}</span>
                  <span className="flex-1">
                    {MIRROR_MODE_NAME[m.mode]}
                    {m.why ? (
                      <span className="font-semibold text-paper/60"> · {m.why}</span>
                    ) : (
                      <span className="font-semibold text-paper/75">
                        {" "}· {mmss(cost.seconds)} · ⚡{cost.energy}
                        {cost.fuel ? ` · ⛽${cost.fuel}` : ""}
                        {!cost.reaches ? " · won't get all the way" : ""}
                        {short ? " · not enough" : ""}
                      </span>
                    )}
                  </span>
                </button>
              );
            })}
          </div>
          <button type="button" onClick={api.cancel} className="mt-2 h-9 w-full rounded-xl bg-paper/10 text-xs font-extrabold text-paper/80 active:scale-95">
            Cancel
          </button>
        </div>
      </div>
    );
  }
  if (view.picking) {
    return (
      <div className="pointer-events-none absolute inset-x-0 top-16 z-40 flex justify-center px-3 short:top-2" data-mirror-picking>
        <div className="pointer-events-auto flex items-center gap-2 rounded-full bg-[#2A1747] py-1.5 pl-4 pr-1.5 text-sm font-extrabold text-paper shadow-xl ring-2 ring-[#9B5DE5]">
          🪞 Tap the map where Copy {view.picking} should go
          <button type="button" onClick={api.cancel} className="h-8 rounded-full bg-paper/15 px-3 text-xs font-extrabold active:scale-95">
            Cancel
          </button>
        </div>
      </div>
    );
  }
  return null;
}
