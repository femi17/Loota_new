"use client";

import { SideDrawer } from "./SideDrawer";
import { ADDONS, ADDON_AT, SHOP, CALL_OUT_PRICE, FLAT_FIX_PRICE, KEG_CAPACITY, PAPER_ICON, RECOVERY_MIN_M, REPAIR, STRAND_FAR_M, VEHICLE_KINDS, VEHICLES, WHEEL_FIX_PRICE, recoveryQuote, type AddonId, type ShopKind, type VehicleKind } from "@/game/economy";
import { formatDistance } from "@/game/geo";
import { CloseIcon, VehicleIcon } from "./HudIcons";

/**
 * A vehicle the player owns: ridden, or in their pocket (it goes everywhere with them), or parked at the roadside
 * where it ran out of fuel (`stranded`, `away` metres from the player); its gear and papers.
 */
export type OwnedVehicle = {
  kind: VehicleKind;
  fuel: number;
  inUse: boolean;
  /** `flat`: a motorbike or car with a flat tyre, parked at the roadside until it's changed. */
  state: "ready" | "empty" | "broken" | "repairing" | "stranded" | "flat" | "parked" | "recovering";
  /** `recovering`: on a recovery truck, back in the pocket at this time. */
  readyAt?: string | null;
  away?: number | null;
  /** Dry at the roadside: the fuel the player already carries for it (a jerry can with fuel in it, or the relic). */
  carrying?: "can" | "relic" | null;
  /** A flat: its wheel rolled to a vulcanizer ('off', then 'fixed'), the vulcanizer walking back with the player, a jack. */
  flat?: { wheel: "off" | "fixed" | null; helper: string | null; jack: boolean } | null;
  papers: { id: AddonId; name: string; price: number; have: boolean }[];
};
export type Riding = { kind: VehicleKind; source: "owned" | "rented" } | null;

/** The licensing office and the shop the player stands at, by name (null: not at one). */
export type AtShops = Record<ShopKind, string | null>;

/** Whether this piece can be bought where the player stands (a mechanic sells the jack too). */
export const buyableAt = (id: AddonId, at: AtShops, atMechanic = false) => !!at[ADDON_AT[id]] || (id === "jack" && atMechanic);

/**
 * A vehicle's gear and papers as tiles: ✓ Got it; missing, got in person (owner, 22 Dec 2026): where it's sold,
 * "+ Buy here · price"; anywhere else, the way to the nearest licensing office or shop (police checkpoints fine
 * what's missing).
 */
export function GearTiles({
  kind,
  papers,
  coins,
  busy,
  at,
  onAddon,
  onFind,
}: {
  kind: VehicleKind;
  papers: OwnedVehicle["papers"];
  coins: number;
  busy: boolean;
  at: AtShops & { mechanic?: boolean };
  onAddon: (kind: VehicleKind, id: AddonId) => void;
  /** The way to the nearest licensing office or shop. */
  onFind: (where: ShopKind) => void;
}) {
  return (
    <div className="grid grid-cols-2 gap-1.5" aria-label={`${VEHICLES[kind].name}: gear and papers`}>
      {papers.map((p) =>
        p.have ? (
          <span key={p.id} className="flex h-12 items-center gap-2 rounded-xl bg-[#1E9E62]/15 px-2.5 text-[#3DD68C]">
            <span className="text-lg" aria-hidden="true">{PAPER_ICON[p.id]}</span>
            <span className="flex min-w-0 flex-1 flex-col leading-tight">
              <span className="truncate text-xs font-bold">{p.name}</span>
              <span className="text-[10px] font-semibold">✓ Got it</span>
            </span>
          </span>
        ) : buyableAt(p.id, at, at.mechanic) ? (
          <button
            key={p.id}
            type="button"
            disabled={busy || coins < p.price}
            onClick={() => onAddon(kind, p.id)}
            data-addon={p.id}
            className="flex h-12 items-center gap-2 rounded-xl bg-gold/15 px-2.5 text-left text-paper ring-[1.5px] ring-gold disabled:opacity-40"
          >
            <span className="text-lg" aria-hidden="true">{PAPER_ICON[p.id]}</span>
            <span className="flex min-w-0 flex-1 flex-col leading-tight">
              <span className="truncate text-xs font-bold">{p.name}</span>
              <span className="text-[10px] font-bold text-gold">+ Buy here · {p.price} coins</span>
            </span>
          </button>
        ) : (
          <button
            key={p.id}
            type="button"
            disabled={busy}
            onClick={() => onFind(ADDON_AT[p.id])}
            data-find={ADDON_AT[p.id]}
            aria-label={`${p.name}: get it at a ${SHOP[ADDON_AT[p.id]].name} (${p.price} coins). Show the way`}
            className="flex h-12 items-center gap-2 rounded-xl border-[1.5px] border-dashed border-gold/70 px-2.5 text-left text-paper disabled:opacity-40"
          >
            <span className="text-lg grayscale" aria-hidden="true">{PAPER_ICON[p.id]}</span>
            <span className="flex min-w-0 flex-1 flex-col leading-tight">
              <span className="truncate text-xs font-bold">{p.name}</span>
              <span className="truncate text-[10px] font-bold text-gold">
                {SHOP[ADDON_AT[p.id]].icon} {SHOP[ADDON_AT[p.id]].short} · {p.price}
              </span>
            </span>
          </button>
        ),
      )}
    </div>
  );
}

const SPEED: Record<VehicleKind, string> = { bicycle: "16 km/h", motorbike: "35 km/h", car: "45 km/h" };

/** A flat, and what to do next: nobody fixes tyres by the road (owner, 3 Nov 2026), a vulcanizer has to be found. */
function flatText(v: OwnedVehicle) {
  const f = v.flat;
  const name = VEHICLES[v.kind].name.toLowerCase();
  if (f?.helper) return `🧰 ${f.helper} is walking back with you: at your ${name}, they change the tyre (${FLAT_FIX_PRICE} coins).`;
  if (f?.wheel === "fixed") return `🛞 The wheel is patched: roll it back to your ${name} and put it on.`;
  if (f?.wheel === "off") return `🛞 The wheel is off: roll it to a vulcanizer (or a petrol station's tyre man) to be patched for ${WHEEL_FIX_PRICE} coins, then back.`;
  return `🛞 No vulcanizer by the road: find one. Roll the wheel there (${WHEEL_FIX_PRICE} coins), or bring the vulcanizer back with you (${FLAT_FIX_PRICE} coins).${
    f?.jack ? " Or change it yourself with your jack and spare, free." : ""
  }`;
}

/** Beside it (within 25 m): see to it now; dry with no fuel in hand: a petrol station first; otherwise the way to it. */
/** Far enough away to send a recovery truck for (a motorbike or car at the roadside). */
const far = (v: OwnedVehicle) => v.kind !== "bicycle" && (v.state === "stranded" || v.state === "flat" || v.state === "parked") && v.away != null && v.away >= RECOVERY_MIN_M;
/** Too far to carry fuel or a wheel to (the map says so too): the truck is the main way. */
const veryFar = (v: OwnedVehicle) => far(v) && v.away! > STRAND_FAR_M;
const RECOVERY_FUEL_TEXT = "a little fuel to reach a petrol station";
const hoursText = (minutes: number) => (minutes < 90 ? `${minutes} minutes` : `about ${Math.round(minutes / 60)} hours`);

function parkedButton(v: OwnedVehicle) {
  const here = v.away != null && v.away <= 25;
  if (v.state === "flat") {
    const f = v.flat;
    if (f?.helper) return here ? "🛞 Fix the flat now" : "🧭 The way to it";
    if (f?.wheel === "fixed") return here ? "🛞 Put the wheel on" : "🧭 The way to it";
    if (f?.wheel === "off") return "🛞 The way to a vulcanizer";
    if (here) return f?.jack ? "🔧 Change it with your jack" : "🛞 Take the wheel off";
    return "🛞 The way to a vulcanizer";
  }
  if (v.state === "parked") return here ? "🅿️ Get back on" : "🧭 The way to it";
  if (v.carrying) return here ? (v.carrying === "can" ? "🛢 Pour the jerry can in" : "⛽ Use the Jerry Can relic") : "🧭 The way to it";
  return "⛽ The way to a petrol station";
}

/** Choose how to travel: take your own vehicle out of your pocket, rent one, or buy one. */
export function VehiclePanel({
  owned,
  riding,
  coins,
  busy,
  onRide,
  onAddon,
  onFind,
  at,
  onGetOff,
  onMechanic,
  onRepairShop,
  onWayTo,
  onRecover,
  onTaxi,
  onClose,
}: {
  owned: OwnedVehicle[];
  riding: Riding;
  coins: number;
  busy: boolean;
  onRide: (kind: VehicleKind, how: "own" | "rent" | "buy") => void;
  /** Buy a missing piece of gear or a licence for a vehicle you own (at a licensing office or a shop). */
  onAddon: (kind: VehicleKind, id: AddonId) => void;
  /** The way to the nearest licensing office or shop. */
  onFind: (where: ShopKind) => void;
  at: AtShops & { mechanic?: boolean };
  onGetOff: () => void;
  /** Call out a mechanic to a broken-down vehicle: they come to the player, wherever they are. */
  onMechanic: () => void;
  /** Take a broken-down vehicle to a repair shop nearby (cheaper; the way there is drawn). */
  onRepairShop: (kind: VehicleKind) => void;
  /** The way (by road) to a vehicle parked at the roadside. */
  onWayTo: (kind: VehicleKind) => void;
  /** Send a recovery truck for a vehicle left at the roadside far away (owner, 7 Nov 2026). */
  onRecover: (kind: VehicleKind) => void;
  /** Cars aren't rented: a taxi is called instead. */
  onTaxi: () => void;
  onClose: () => void;
}) {
  const primary = "h-11 flex-1 whitespace-nowrap rounded-xl bg-gold px-2 text-sm font-bold text-ink disabled:cursor-not-allowed disabled:opacity-40";
  const secondary = "h-11 flex-1 whitespace-nowrap rounded-xl border-[1.5px] border-line px-2 text-sm font-bold text-paper disabled:cursor-not-allowed disabled:opacity-40";
  const parked = owned.find((v) => v.state === "stranded" || v.state === "flat" || v.state === "parked") ?? null;

  return (
    <SideDrawer id="vehicles" label="Vehicles" onClose={onClose} bare>
      <div className="flex min-h-0 flex-1 flex-col">
        {/* Header */}
        <div className="flex items-center gap-3 px-5 pb-3 pt-5">
          <span className="flex size-11 items-center justify-center rounded-2xl bg-gold/15 text-gold" aria-hidden="true">
            <VehicleIcon kind={riding?.kind ?? null} />
          </span>
          <div className="min-w-0 flex-1">
            <h2 className="font-display text-2xl font-extrabold leading-tight">How will you travel?</h2>
            <p className="text-xs text-muted">Walking is always free · {coins.toLocaleString("en-NG")} coins</p>
          </div>
          <button type="button" onClick={onClose} aria-label="Close" className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-ink-2">
            <CloseIcon size={18} />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-5 pb-6">
          {riding && (
            <div className="mb-3 flex items-center gap-3 rounded-2xl bg-[#1E9E62]/15 p-3 ring-1 ring-[#1E9E62]/50">
              <span className="flex size-10 items-center justify-center rounded-xl bg-[#1E9E62]/25 text-[#3DD68C]" aria-hidden="true">
                <VehicleIcon kind={riding.kind} />
              </span>
              <span className="min-w-0 flex-1 text-sm">
                On {riding.source === "rented" ? "a rented" : "your"} <b>{VEHICLES[riding.kind].name.toLowerCase()}</b>
              </span>
              <button type="button" disabled={busy} onClick={onGetOff} className="h-10 shrink-0 rounded-xl bg-paper px-3 text-sm font-bold text-ink disabled:opacity-40">
                Get off
              </button>
            </div>
          )}

          {/* Out of fuel at the roadside (first, the way back with a jerry can), or a flat there */}
          {parked && (
            <div className="mb-3 flex flex-col gap-3 rounded-2xl bg-danger/15 p-4 ring-1 ring-danger/50" aria-label="Parked at the roadside">
              <div className="flex items-center gap-3">
                <span className="flex size-11 items-center justify-center rounded-xl bg-danger/25 text-2xl" aria-hidden="true">{parked.state === "flat" ? "🛞" : parked.state === "parked" ? "🅿️" : "⛽"}</span>
                <div className="min-w-0 flex-1">
                  <p className="font-bold leading-tight">
                    Your {VEHICLES[parked.kind].name.toLowerCase()} {parked.state === "flat" ? "has a flat tyre" : parked.state === "parked" ? "is parked where you left it" : "ran dry"}
                  </p>
                  <p className="text-xs text-paper/75">
                    Parked at the roadside{parked.away != null ? `, ${formatDistance(parked.away)} from you` : ""}
                  </p>
                </div>
              </div>
              <p className="text-xs leading-relaxed text-paper/80">
                {veryFar(parked)
                  ? "Too far away to carry fuel or a wheel to. Send a recovery truck for it, or travel back to it."
                  : parked.state === "parked"
                  ? "Left at the roadside when the police took you away. Walk back to it and get on."
                  : parked.state === "flat"
                  ? flatText(parked)
                  : parked.carrying
                    ? `🛢 You already carry fuel for it (${parked.carrying === "can" ? "your jerry can" : "a Jerry Can relic"}): no petrol station needed. Take it there and pour it in: the tank goes to ${KEG_CAPACITY}%.`
                    : `🛢 Fill a jerry can at a petrol station, carry it back and pour it in: it takes the tank to ${KEG_CAPACITY}%.`}
              </p>
              {!veryFar(parked) && (
                <button type="button" disabled={busy} onClick={() => onWayTo(parked.kind)} className="h-11 rounded-xl bg-gold text-sm font-bold text-ink disabled:opacity-40">
                  {parkedButton(parked)}
                </button>
              )}
              {far(parked) && (() => {
                const q = recoveryQuote(parked.kind, parked.away! / 1000);
                return (
                  <>
                    <button type="button" disabled={busy || coins < q.fee} onClick={() => onRecover(parked.kind)} className={`h-11 rounded-xl text-sm font-bold disabled:opacity-40 ${veryFar(parked) ? "bg-gold text-ink" : "border-[1.5px] border-gold text-paper"}`} data-recover={parked.kind}>
                      🚚 Send a recovery truck · {q.fee} coins
                    </button>
                    <p className="text-xs text-paper/70">
                      A recovery truck finds it and brings it back to your pocket in {hoursText(q.minutes)}, tyre fixed and {RECOVERY_FUEL_TEXT}.
                      {coins < q.fee ? ` You need ${q.fee - coins} more coins.` : ""}
                    </p>
                  </>
                );
              })()}
            </div>
          )}

          <ul className="flex flex-col gap-3">
            {VEHICLE_KINDS.map((kind) => {
              const info = VEHICLES[kind];
              const mine = owned.find((v) => v.kind === kind);
              const onIt = riding?.kind === kind;
              const chip = onIt
                ? { text: "Riding", style: "bg-[#1E9E62]/25 text-[#3DD68C]" }
                : !mine
                  ? { text: `${info.price.toLocaleString("en-NG")} coins`, style: "bg-gold/15 text-gold" }
                  : mine.state === "recovering"
                    ? { text: "On a recovery truck", style: "bg-gold/15 text-gold" }
                  : mine.state === "stranded"
                    ? { text: "Parked · no fuel", style: "bg-danger/20 text-[#FF8A8A]" }
                    : mine.state === "parked"
                      ? { text: "Parked at the roadside", style: "bg-gold/15 text-gold" }
                    : mine.state === "flat"
                      ? { text: "Parked · flat tyre", style: "bg-danger/20 text-[#FF8A8A]" }
                    : mine.state === "broken"
                      ? { text: "Broken down", style: "bg-danger/20 text-[#FF8A8A]" }
                      : mine.state === "repairing"
                        ? { text: "Being repaired", style: "bg-gold/15 text-gold" }
                        : mine.state === "empty"
                          ? { text: "Empty tank", style: "bg-danger/20 text-[#FF8A8A]" }
                          : { text: "Yours · in your pocket", style: "bg-paper/10 text-paper/80" };
              return (
                <li key={kind} className={`flex flex-col gap-3 rounded-2xl bg-ink-2 p-3 ${onIt ? "ring-2 ring-[#1E9E62]/70" : ""}`}>
                  <div className="flex items-center gap-3">
                    <span className="flex size-12 shrink-0 items-center justify-center rounded-2xl bg-gold/15 text-gold" aria-hidden="true">
                      <VehicleIcon kind={kind} />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="text-lg font-bold leading-tight">{info.name}</p>
                      <p className="text-xs text-muted">
                        {SPEED[kind]} · {kind === "bicycle" ? "uses your energy" : "uses fuel, tires you slowly"}
                      </p>
                      {mine && kind !== "bicycle" && (
                        <div className="mt-1 flex items-center gap-2" aria-label={`Fuel ${Math.round(mine.fuel)}%`}>
                          <div className="h-1.5 w-20 overflow-hidden rounded-full bg-ink">
                            <div className={`h-full rounded-full ${mine.fuel < 20 ? "bg-danger" : "bg-gold"}`} style={{ width: `${Math.max(0, Math.min(100, mine.fuel))}%` }} />
                          </div>
                          <span className="text-[11px] text-muted">⛽ {Math.round(mine.fuel)}%</span>
                        </div>
                      )}
                    </div>
                    <span className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] font-bold ${chip.style}`}>{chip.text}</span>
                  </div>

                  {mine ? (
                    <GearTiles kind={kind} papers={mine.papers} coins={coins} busy={busy} at={at} onAddon={onAddon} onFind={onFind} />
                  ) : (
                    // Sold alone (owner, 22 Dec 2026): what it needs after, got in person.
                    <div className="flex flex-col gap-1.5" aria-label={`${info.name}: sold alone`}>
                      <p className="text-xs text-muted">
                        Sold alone. {kind === "bicycle" ? "After dark it needs a light" : "On the road it needs its papers and gear"}: get {kind === "bicycle" ? "one" : "them"} in person, or the police fine you at checkpoints.
                      </p>
                      <div className="flex flex-wrap gap-1.5">
                        {ADDONS[kind].map((a) => (
                          <span key={a.id} title={a.why} className="flex items-center gap-1 rounded-full bg-ink px-2 py-1 text-[11px] text-paper/80 ring-1 ring-line">
                            <span aria-hidden="true">{PAPER_ICON[a.id]}</span>
                            {a.name} · {SHOP[ADDON_AT[a.id]].icon} {SHOP[ADDON_AT[a.id]].name}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}

                  {mine && !onIt && (mine.state === "broken" || mine.state === "repairing" || mine.state === "empty" || mine.state === "flat" || mine.state === "recovering") && (
                    <p className="text-xs text-gold">
                      {mine.state === "recovering"
                        ? `🚚 On a recovery truck: back in your pocket at ${mine.readyAt ? new Date(mine.readyAt).toLocaleString([], { weekday: "short", hour: "numeric", minute: "2-digit" }) : "soon"}.`
                        : mine.state === "flat"
                        ? `A flat tyre, at the roadside${mine.away ? ` ${mine.away} m away` : ""}. ${flatText(mine)}`
                        : mine.state === "empty"
                        ? "Empty tank: any petrol station fills it in your pocket, or pour in a jerry can."
                        : mine.state === "broken"
                          ? "Broken down. Take it to a repair shop nearby, or call a mechanic to come to you (dearer, but quick)."
                          : "Being repaired. Take it out once it's ready."}
                    </p>
                  )}

                  {!onIt && (
                    <div className="flex flex-wrap gap-2">
                      {mine ? (
                        mine.state === "stranded" || mine.state === "flat" || mine.state === "parked" ? (
                          <>
                            <button type="button" disabled={busy} onClick={() => onWayTo(kind)} className={primary}>
                              {parkedButton(mine)}
                            </button>
                            {far(mine) && (
                              <button type="button" disabled={busy || coins < recoveryQuote(kind, mine.away! / 1000).fee} onClick={() => onRecover(kind)} className={secondary} data-recover-row={kind}>
                                🚚 Recovery · {recoveryQuote(kind, mine.away! / 1000).fee}
                              </button>
                            )}
                          </>
                        ) : mine.state === "broken" ? (
                          <>
                            <button type="button" disabled={busy} onClick={() => onRepairShop(kind)} className={primary}>
                              🔧 Repair shop · {REPAIR[kind].price}
                            </button>
                            <button type="button" disabled={busy} onClick={onMechanic} className={secondary}>
                              Mechanic to you · {CALL_OUT_PRICE[kind]}
                            </button>
                          </>
                        ) : (
                          <button type="button" disabled={busy || mine.state === "empty" || mine.state === "repairing" || mine.state === "recovering"} onClick={() => onRide(kind, "own")} className={primary}>
                            {mine.inUse ? "Ride it" : "Take it out"}
                          </button>
                        )
                      ) : (
                        <button
                          type="button"
                          disabled={busy || coins < info.price}
                          onClick={() => onRide(kind, "buy")}
                          className={primary}
                        >
                          Buy · {info.price.toLocaleString("en-NG")} coins
                        </button>
                      )}
                      {kind === "car" ? (
                        <button type="button" disabled={busy} onClick={onTaxi} className={secondary}>
                          🚕 Call a taxi
                        </button>
                      ) : (
                        // Yours already: no renting one beside it.
                        !mine && (
                          <button type="button" disabled={busy || coins < info.ratePerMinute} onClick={() => onRide(kind, "rent")} className={secondary}>
                            Rent · {info.ratePerMinute}/min
                          </button>
                        )
                      )}
                    </div>
                  )}
                  {/* Why Buy is greyed out: how far short the coins are. */}
                  {!onIt && !mine && coins < info.price && (
                    <p className="text-xs text-muted">
                      {`${(info.price - coins).toLocaleString("en-NG")} coins short to buy one.${kind === "car" ? " A taxi takes you meanwhile." : " Rent one meanwhile."}`}
                    </p>
                  )}
                </li>
              );
            })}
          </ul>
          <p className="mt-4 px-1 text-[11px] leading-relaxed text-muted">
            🛵 Rent a bicycle or motorbike from the renter at a nearby bus stop; the meter runs per started minute until you get off. Cars come as taxis.
            Your own vehicles go everywhere with you, in your pocket, until a tank runs dry: then the vehicle waits at the roadside for a jerry can.
            Licences, registration and insurance are issued at a licensing office 🏛; helmets, bicycle lights and jacks are sold at shops 🏪.
          </p>
        </div>
      </div>
    </SideDrawer>
  );
}
