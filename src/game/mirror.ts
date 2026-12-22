// The Mirror of Many (owner, 22 Dec 2026): the hunter and two copies for 30 minutes. Each copy is a body the server walks
// along the route the hunter sent it on (mirror_send), at the full pace of how it travels; this works out where it is
// now exactly as the server does (mirror_point / mirror_gone_m in 20261222150000_mirror_bodies.sql), so the copy drawn
// here and the one others are told of stand on the same spot.
import { distanceM, headingOf } from "./geo";

export type MirrorMode = "walk" | "bicycle" | "motorbike" | "car";

export type MirrorCopy = {
  n: 1 | 2;
  /** [[lng, lat], ...]: where it set off, then the way; one point when standing. */
  path: [number, number][];
  pathM: number;
  mode: MirrorMode;
  departedAt: string;
  /** Metres a second (the game's own pace for the mode). */
  speed: number;
  shattered: boolean;
  lng: number;
  lat: number;
  arrived: boolean;
};

export type MirrorVehicle = { kind: Exclude<MirrorMode, "walk">; fuel: number; why: string | null };

export type MirrorState = {
  ok: boolean;
  active: boolean;
  until?: string;
  now?: string;
  copies?: MirrorCopy[];
  vehicles?: MirrorVehicle[];
  energy?: number;
};

/** The point `d` metres along a path (its end if the path is shorter). */
export function pointAlong(path: [number, number][], d: number): { lng: number; lat: number; heading: number } {
  let left = Math.max(0, d);
  let [lng, lat] = path[0];
  let heading = 0;
  for (let i = 1; i < path.length; i++) {
    const [bLng, bLat] = path[i];
    const seg = distanceM([lng, lat], [bLng, bLat]);
    if (seg > 0) heading = headingOf([lng, lat], [bLng, bLat]); // (the map's own way of turning a model)
    if (seg >= left) {
      if (seg > 0) return { lng: lng + ((bLng - lng) * left) / seg, lat: lat + ((bLat - lat) * left) / seg, heading };
      return { lng, lat, heading };
    }
    left -= seg;
    lng = bLng;
    lat = bLat;
  }
  return { lng, lat, heading };
}

/** Where a copy is at `serverMs` (the server's clock): it stops when the Mirror ends. */
export function copyAt(c: MirrorCopy, untilMs: number, serverMs: number) {
  const gone = Math.min(c.pathM, c.speed * Math.max(0, (Math.min(serverMs, untilMs) - Date.parse(c.departedAt)) / 1000));
  return { ...pointAlong(c.path, gone), gone, arrived: gone >= c.pathM - 0.5, moving: gone < c.pathM - 0.5 && serverMs < untilMs };
}

/** A route thinned to at most `max` points for sending (keeps the ends; the length stays about the same on roads). */
export function thinMirrorPath(coords: [number, number][], max = 1500): [number, number][] {
  const round = (p: [number, number]): [number, number] => [Math.round(p[0] * 1e6) / 1e6, Math.round(p[1] * 1e6) / 1e6];
  if (coords.length <= max) return coords.map(round);
  const out: [number, number][] = [];
  const step = (coords.length - 1) / (max - 1);
  for (let i = 0; i < max; i++) out.push(round(coords[Math.round(i * step)]));
  return out;
}

/** The game's pace and costs for a copy, the same as the server's (base_speed, energy_per_m, fuel_per_km). */
const KMH: Record<MirrorMode, number> = { walk: 5, bicycle: 16, motorbike: 35, car: 45 };
const DRAIN: Record<MirrorMode, number> = { walk: 0.35, bicycle: 0.5, motorbike: 0.12, car: 0.08 };
const FUEL_PER_KM: Partial<Record<MirrorMode, number>> = { motorbike: 0.8, car: 1.2 };
export const mirrorSpeed = (mode: MirrorMode) => (KMH[mode] / 3.6) * 12;

/** What sending a copy `metres` costs, for as far as it gets in `secondsLeft`. */
export function sendCost(mode: MirrorMode, metres: number, secondsLeft: number) {
  const speed = mirrorSpeed(mode);
  const covered = Math.min(metres, speed * Math.max(0, secondsLeft));
  return {
    seconds: Math.ceil(metres / speed),
    reaches: metres <= covered + 0.5,
    energy: Math.ceil(covered * (DRAIN[mode] / speed)),
    fuel: FUEL_PER_KM[mode] ? Math.ceil((covered / 1000) * FUEL_PER_KM[mode]!) : 0,
  };
}

export const MIRROR_MODE_NAME: Record<MirrorMode, string> = { walk: "Walk", bicycle: "Bicycle", motorbike: "Motorbike", car: "Car" };
export const MIRROR_MODE_ICON: Record<MirrorMode, string> = { walk: "🚶", bicycle: "🚲", motorbike: "🏍️", car: "🚗" };

/** Why one of the hunter's vehicles can't go with a copy. */
export const MIRROR_VEHICLE_WHY: Record<string, string> = {
  with_you: "you're on it",
  with_copy: "with your other copy",
  impounded: "in the pound",
  recovering: "on the recovery truck",
  broken: "broken down",
  flat: "flat tyre",
  stranded: "parked at a roadside",
  fuel: "empty tank",
};

export const MIRROR_REFUSED: Record<string, string> = {
  no_mirror: "The Mirror has broken.",
  shattered: "That copy was shattered.",
  path: "Couldn't find a way there. Try another spot.",
  start: "That copy has moved on. Try again.",
  no_vehicle: "You don't have that vehicle.",
  with_you: "You're riding that one. Get off it first, or send the copy another way.",
  with_copy: "Your other copy has that one.",
  vehicle_out: "That vehicle can't go out right now.",
  hospital: "Not from the hospital.",
  fainted: "You've fainted: rest first.",
  trip: "Not while you're on a bus, train, taxi or plane.",
  jailed: "Not from a cell.",
  rental: "Return your rented vehicle first.",
  not_over: "The Mirror hasn't broken yet.",
};
