/** Prices in coins. Must match vehicle_price(), rental_rate() and fuel_per_km() in the database. */

export type VehicleKind = "bicycle" | "motorbike" | "car";

export const VEHICLES: Record<VehicleKind, { name: string; price: number; ratePerMinute: number; fuelPerKm: number; note: string }> = {
  bicycle: { name: "Bicycle", price: 600, ratePerMinute: 4, fuelPerKm: 0, note: "16 km/h. Footpaths and roads. Uses your energy." },
  motorbike: { name: "Motorbike", price: 2500, ratePerMinute: 10, fuelPerKm: 0.8, note: "35 km/h. Roads only. Uses fuel." },
  car: { name: "Car", price: 8000, ratePerMinute: 20, fuelPerKm: 1.2, note: "45 km/h. Roads only. Uses fuel." },
};

export const VEHICLE_KINDS = Object.keys(VEHICLES) as VehicleKind[];

/** Coins per % of a tank. */
export const FUEL_PRICE = 2;
/** A jerry can (the keg) holds this much of a tank, and pouring one takes a tank to this at most. Must match keg_capacity(). */
export const KEG_CAPACITY = 65;
/** A jerry can, at a petrol station. Must match buy_keg(). */
export const KEG_PRICE = 25;
export const MEAL_PRICE = 30;
export const MEAL_ENERGY = 40;

/** Within this distance of a petrol station or a place to eat, its button appears. */
export const SERVICE_RADIUS_M = 40;
/** A mechanic called out to the player (they come to you; ready in 45 s). Must match call_out_price() in the database. */
export const CALL_OUT_PRICE: Record<VehicleKind, number> = { bicycle: 60, motorbike: 150, car: 150 };
/** Walking a broken-down vehicle into a repair shop: price and wait. Must match repair_price() and repair_wait_s(). */
export const REPAIR: Record<VehicleKind, { price: number; waitS: number }> = {
  bicycle: { price: 40, waitS: 120 },
  motorbike: { price: 120, waitS: 180 },
  car: { price: 200, waitS: 240 },
};

/**
 * A vehicle's gear and papers (owner, 19 Oct 2026). Bought once: the light, helmet, registration and insurance for
 * the vehicle, the licences for the player. Must match addon_price() in the database. Police checkpoints fine
 * whatever papers are missing (20 coins each; not the jack); a bicycle without a light crawls after dark. Rentals and
 * taxis have their own.
 *
 * Never with the vehicle (owner, 22 Dec 2026: "We sell the vehicle alone… then need to get to a location on the map, to
 * get it. Like go to the license office to register their car, and get driver's license, go to store to buy helmet or
 * flashlight… Getting these should not be automatic"): each is got in person, where ADDON_AT says. Must match
 * addon_place() in the database.
 */
export type AddonId = "light" | "helmet" | "rider_licence" | "driver_licence" | "registration" | "insurance" | "jack";
/** Gear the police don't ask for: the jack (owner, 22 Oct 2026: a flat changed by the roadside). */
export const NOT_PAPERS: AddonId[] = ["jack"];
export const ADDONS: Record<VehicleKind, { id: AddonId; name: string; price: number; why: string }[]> = {
  bicycle: [{ id: "light", name: "Bicycle light", price: 40, why: "Ride at full speed after dark (without one you crawl, and the police may stop you)." }],
  motorbike: [
    { id: "helmet", name: "Helmet", price: 80, why: "The law on a motorbike." },
    { id: "rider_licence", name: "Rider's licence", price: 150, why: "Yours, for any motorbike." },
    { id: "registration", name: "Registration (plate number)", price: 200, why: "Papers for this motorbike." },
    { id: "jack", name: "Jack & spare tyre", price: 120, why: "Change a flat yourself by the roadside, free (otherwise a vulcanizer has to be found)." },
  ],
  car: [
    { id: "driver_licence", name: "Driver's licence", price: 300, why: "Yours, for any car." },
    { id: "registration", name: "Registration (plate number)", price: 400, why: "Papers for this car." },
    { id: "insurance", name: "Insurance", price: 250, why: "The law for every car." },
    { id: "jack", name: "Jack & spare tyre", price: 120, why: "Change a flat yourself by the roadside, free (otherwise a vulcanizer has to be found)." },
  ],
};
/** Where each is got: a licensing office (papers) or a shop (gear; a mechanic sells the jack too). */
export type ShopKind = "office" | "store";
export const ADDON_AT: Record<AddonId, ShopKind> = {
  light: "store",
  helmet: "store",
  jack: "store",
  rider_licence: "office",
  driver_licence: "office",
  registration: "office",
  insurance: "office",
};
export const SHOP: Record<ShopKind, { name: string; short: string; icon: string; sells: string }> = {
  office: { name: "licensing office", short: "Office", icon: "🏛", sells: "licences, registration and insurance" },
  store: { name: "shop", short: "Shop", icon: "🏪", sells: "helmets, bicycle lights, jacks and spare tyres" },
};
/** Within this of one (by its own place, as the server checks: 80 m), its counter opens. */
export const SHOP_HERE_M = 70;
/** Each piece of gear and papers' picture (the inventory). */
export const PAPER_ICON: Record<AddonId, string> = {
  light: "🔦",
  helmet: "⛑️",
  rider_licence: "🪪",
  driver_licence: "🪪",
  registration: "🔢",
  insurance: "🛡️",
  jack: "🛞",
};
/** How a checkpoint officer names what's missing. */
export const PAPER_NAME: Record<AddonId, string> = {
  light: "light",
  helmet: "helmet",
  rider_licence: "rider's licence",
  driver_licence: "driver's licence",
  registration: "registration papers",
  insurance: "insurance",
  jack: "jack",
};
/** A fine at a checkpoint, per thing missing. */
export const PAPER_FINE = 20;

/**
 * A flat on a motorbike or car: free with your own jack and spare, there and then; otherwise a vulcanizer, who isn't by
 * the roadside (owner, 3 Nov 2026): bring one back with you to change it for this, or roll the wheel to one and back
 * (WHEEL_FIX_PRICE). Must match flat_fix_price().
 */
export const FLAT_FIX_PRICE = 40;
/** How long changing a flat takes. Must match flat_fix_seconds(). */
export const FLAT_FIX_SECONDS = { jack: 30, mechanic: 25 } as const;
/** A vulcanizer patching the wheel you rolled to them. Must match wheel_fix_price(). */
export const WHEEL_FIX_PRICE = 20;
export const WHEEL_FIX_SECONDS = 20;

/**
 * A recovery truck for a motorbike or car left at the roadside far away (owner, 7 Nov 2026: "If you leave your vehicle
 * in a far country… charge them for someone to help them locate it and it takes 24hrs depending on the location"): more
 * than RECOVERY_MIN_M from the player, it can be sent for. The fee and the wait grow with the distance (about 2 hours
 * nearby, at most 24); it comes back to the pocket with its tyre fixed and RECOVERY_FUEL% in the tank. Must match
 * recovery_min_m(), recovery_fuel() and recovery_quote().
 */
export const RECOVERY_MIN_M = 2000;
export const RECOVERY_FUEL = 15;
export function recoveryQuote(kind: VehicleKind, km: number) {
  const d = Math.max(km, 0);
  return {
    fee: kind === "car" ? Math.min(1500, Math.round(100 + 0.12 * d)) : Math.min(900, Math.round(60 + 0.08 * d)),
    minutes: Math.min(1440, Math.round(120 + 0.5 * d)),
  };
}
/** Further than this, a stranded vehicle is too far to carry fuel or a wheel to: the recovery truck is the way. */
export const STRAND_FAR_M = 50_000;
