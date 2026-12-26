"use client";

import "maplibre-gl/dist/maplibre-gl.css";
import { useCallback, useContext, useEffect, useMemo, useRef, useState, useSyncExternalStore, type MouseEvent as ReactMouseEvent, type PointerEvent as ReactPointerEvent, type ReactNode } from "react";
import Link from "next/link";
import { LootaLogo } from "@/components/Logo";
import { HuntInvite, MoveDemo, WelcomeTour, type OpenHunt } from "./WelcomeTour";
import { useHandheld } from "./Joystick";
import { keeperLook, lookForId, normalizeLook, type AvatarLook } from "@/lib/avatar";
import { ClanChat } from "@/components/ClanChat";
import type { LngLat } from "@/game/geo";
import { MODES, canSprint, type Mode } from "@/game/movement";
import { PICKUP_RADIUS_M, RELIC_ICON, RELICS, RELIC_KEEPS, type Lead, type RelicId, type WorldItem } from "@/game/items";
import { ADDONS, ADDON_AT, CALL_OUT_PRICE, FLAT_FIX_PRICE, KEG_CAPACITY, KEG_PRICE, MEAL_ENERGY, MEAL_PRICE, NOT_PAPERS, SHOP, STRAND_FAR_M, VEHICLES, WHEEL_FIX_PRICE, WHEEL_FIX_SECONDS, type AddonId, type ShopKind, type VehicleKind } from "@/game/economy";
import { cue, setSound, soundOn } from "@/game/sound";
import { SideDrawer } from "./SideDrawer";
import { GetHelp } from "./GetHelp";
import { ItemGuide } from "@/components/ItemGuide";
import { BoardDrawer } from "./BoardDrawer";
import { RepairScene, type RepairActions, type RepairJob } from "./RepairScene";
import { RentalScene, type RentalActions, type RentalOffer } from "./RentalScene";
import { FuelScene, type FuelActions, type FuelOffer } from "./FuelScene";
import { MealScene, todaysMenu, type MealActions, type MealOffer } from "./MealScene";
import type { SceneLine, SceneMoment } from "./EventScene";
import { NurseScene, TreatmentScene, type Discharge, type Treatment } from "./NurseScene";
import { TicketScene, type TicketActions, type TicketOffer } from "./TicketScene";
import { QuizScene, type QuizActions, type QuizOffer } from "./QuizScene";
import { CoinShop, confirmPayment } from "./CoinShop";
import { COINS_FREE } from "@/game/coinPacks";
import { PumpScene, type PumpActions, type PumpOffer } from "./PumpScene";
import { FlatScene, type FlatActions, type FlatOffer } from "./FlatScene";
import { SessionContext } from "./OneDevice";
import { PourScene, type PourActions, type PourOffer } from "./PourScene";
import { LoungeScene, type LoungeView } from "./LoungeScene";
import { ServiceScene, type ServiceActions, type ServiceOffer } from "./ServiceScene";
import { KEY_SCENE_INFO, isKeyScene, type KeyScene } from "@/game/keyScenes";
import { loadSignals, signalAhead, signalState, signalsNear, signalsOnPath, waitForGreen, type Signal } from "@/game/signals";
import { jamsAlongPath, planRide, rideAt, type Hold, type RideSchedule } from "@/game/rideSchedule";
import { OFFICER, RoadEventScene, type RoadEvent, type RoadEventActions, type RoadEventResult } from "./RoadEventScene";
import type { RoadGameResult } from "./RoadGames";
import { BagPanel } from "./BagPanel";
import { VehiclePanel, type OwnedVehicle } from "./VehiclePanel";
import { HuntPanel, type HuntActions } from "./HuntPanel";
import { HuntClock } from "./HuntClock";
import { StoryScene } from "./StoryScene";
import { trapBeat, type StoryLine } from "@/game/story";
import { ordinal, type SearchResult } from "@/game/hunt";
import type { Place } from "@/game/places";
import { ROAD_CELL_DEG, ROAD_DATA_VERSION, decodeRoadCell, roadCellKey, type RoadCellData, type RoadCellFile } from "@/game/roadData";
import { PlaceSearch } from "./PlaceSearch";
import { BackIcon, BagIcon, BusIcon, CloseIcon, DirectionsIcon, LampIcon, RadioIcon, TrophyIcon, VehicleIcon } from "./HudIcons";
import { JourneyPanel, legText } from "./JourneyPanel";
import type { ChamberResult, DjinnActions, DjinnChamber, DjinnStage, DjinnState, GateVerdict } from "./DjinnPanel";
import { wonderOf, type DjinnPrize } from "@/game/wonders";
import { LOCAL_M, coachPossible, flyingMakesSense, goLeg, inNigeria, journeyOf, rideLeg, type Journey } from "@/game/journey";
import { NewsToasts } from "./NewsToasts";
import { local, peopleOf, setCountry, words, type Role } from "@/game/locale";
import { RadioPanel, useRadio } from "./RadioPanel";
import { HuntChatPanel, useHuntChat } from "./HuntChat";
import { PenaltyCard, type Penalty } from "./PenaltyCard";
import { DjinnPanel, QuarterScene, preloadGameExtras } from "./lazy";
import { JailCard } from "./JailCard";
import { ChallengeBar, ShowdownPanel, TrackerCard, type ShowdownApi, type ShowdownTarget, type ShowdownView, type TrackedHolder } from "./ShowdownPanel";
import { SupplyDrop, type DropApi, type DropNews } from "./SupplyDrop";
import { JournalBlock, addToJournal, JOURNAL_PRICE } from "./Journal";
import { MirrorChip, MirrorOverlays, type MirrorApi, type MirrorView } from "./MirrorPanel";
import { FLY_FROM_M, MIRROR_REFUSED, TRIP_FROM_M, copyAt, copyTravelled, groundFor, isRide, mirrorSpeed, thinMirrorPath, travelledText, type MirrorMode, type MirrorState, type MirrorTrip, type RideKind } from "@/game/mirror";
import { UpdateBanner } from "./UpdateBanner";
import { ScrollIcon, StoryScroll, useHuntStory } from "./StoryScroll";
import { DETOUR_REACH_M, LampPanel, type LampActions, type LampDetour, type LampItem, type LampQuestion, type LampResult, type LampState } from "./LampPanel";
import { highwayRoute, loadHighways } from "@/game/highways";
import { NIGHT_BUS_WAIT, NIGHT_TAXI_FARE, clockText, daylight, isNight, jamOn, jamSpeed, trafficFactor, trafficLevel, type Jam } from "@/game/clock";
import { jamLines } from "@/game/traffic";
import { TransitPanel, type BoatQuote, type TaxiQuote, type TransitActions, type TransitNear, type TransitQuote } from "./TransitPanel";
import { boatRoute, crossing, waterAlong } from "@/game/water";
import { foldAttribution } from "@/game/attribution";
import { WEATHER_CREDIT, weatherCell, weatherDim, weatherIcon, weatherWords, type Weather } from "@/game/weather";
import {
  BOAT_DETOUR,
  BOAT_MIN_M,
  BOAT_RANGE_M,
  BOAT_SHORE_M,
  BUS_RANGE_M,
  COACH_RANGE_M,
  DRIVER_SPEED,
  TRANSIT,
  TRAIN_CARS,
  alongPath,
  clock,
  cumulativeOf,
  flightPath,
  sliceLine,
  thinPath,
  transitFare,
  transitSpeed,
  transitSpeedFor,
  transitWaitS,
  type TransitStop,
  type Trip as TransitTrip, trainAlong, trainZoom, busZoom, reachOf as stopReach, hasOffice, ticketed } from "@/game/transit";

type Hud = {
  energy: number;
  speedKmh: number;
  mode: Mode;
  hint: string;
  alert: boolean;
  coins: number;
  relics: number;
  /** Wonders in the bag, not yet used (with the relics on the bag button's badge: owner, 23 Dec 2026). */
  wondersHeld: number;
  leads: number;
  /** Turn waiting for the next junction: −1 left, +1 right. */
  turn: -1 | 0 | 1;
  /** What you're riding: fuel and engine (motor vehicles you own), tyres (any vehicle you own), and the rental meter. */
  vehicle: { kind: VehicleKind; source: "owned" | "rented"; fuel: number | null; tyre: number | null; engine: number | null; meter: string | null } | null;
  /** Names of the petrol station and place to eat within reach, if any. */
  services: { fuel: string | null; food: string | null };
  /** Name of the street the hunter is on, if it has one. */
  street: string | null;
  /** A purchase or vehicle change is on its way to the server. */
  busy: boolean;
  /** Turn-by-turn directions, while the player has a destination. */
  guide: Guide | null;
  /** Other hunters seen nearby (live): all of them, and how many are drawn (the nearest ten). */
  hunters: number;
  huntersShown: number;
  /** Radar (while active): seconds left, and which way to the nearest relic and, on a Final Approach, the key. */
  radar: { secondsLeft: number; relic: Pointer | null; key: Pointer | null } | null;
  /** It's raining where the hunter is (a Rain Charm, or the real weather); `slowed` if it slows them; `storm` 30%. */
  rain: { slowed: boolean; storm: boolean } | null;
  /** The real weather where the hunter is (MET Norway, owner, 9 Nov 2026). */
  weather: Weather | null;
  /**
   * The Lockdown dome nearest the hunter, if any: minutes left, whether they're
   * inside (free to move), and, when they're at its edge outside, the siege.
   */
  dome: { minutesLeft: number; key: number; inside: boolean; mine: boolean; siege: { attackers: number; needed: number } | null } | null;
  /**
   * The rush for a crowded bus (at night and rush hour): the question now (6 s each), the marks so far, and
   * then how it went. Shown over the map, not in a panel.
   */
  rush: {
    q: string;
    choices: number[];
    index: number;
    total: number;
    left: number;
    per: number;
    marks: ("right" | "wrong" | "late" | "done")[];
    outcome: { boarded: boolean; score: number; of: number; next: number | null } | null;
  } | null;
  /** On a bus, train or plane (or waiting for one). */
  /** `toGo`: the distance still to travel once moving ("312 km"), for the trip's icon on a phone. */
  ride: { icon: string; title: string; status: string; canCancel: boolean; pass: boolean; toGo: string | null; to: string } | null;
  /** At a bus stop, station or airport: what the transport button offers. */
  stopHere: { icon: string; label: string } | null;
  /** At a station's ticket office or an airport's check-in desk: the button to go in. */
  /** At a train station or airport: its ticket office or check-in (`away`: metres to its door; 0 at it). */
  ticketHere: { kind: "train" | "plane" | "bus"; name: string; away: number } | null;
  /** What can be done where the player stands: eat, rest, refuel, kegs, tyres, repairs. */
  actions: { id: LimitAction; icon: string; short: string; label: string }[];
  /** The licensing office and shop the player stands at (by name), and whether at a mechanic (who sells jacks too). */
  atShops: { office: string | null; store: string | null; mechanic: boolean };
  /** A warning that needs acting on (tired, fuel low, soft tyres, a worn engine), with the nearest place that helps. */
  advice: { key: string; title: string; text: string; where: string | null; place: { name: string; lng: number; lat: number } | null } | null;
  /** A relic in the bag that would help right here (owner, 22 Dec 2026: "Some user collects relics and forget"), with one tap to use it. */
  relicTip: { relic: RelicId; title: string; text: string } | null;
  /** Going nowhere (dead end after dead end, round in circles, shut in): the offer to be put on a road that leads out. */
  stuck: boolean;
  /** Being looked after: the ambulance, the hospital, a mechanic on the way. */
  care: { icon: string; title: string; status: string } | null;
  /** The fuel keg the player carries, if any. */
  keg: { fuel: number; usesLeft: number } | null;
  /** Tyre kits (pump and patches) the player has. */
  tyreKits: number;
  /** The Djinn's Wager, while one is on (design doc 7.6): where the player is in it, and whether they've seen the summons. */
  djinn: {
    stage: DjinnStage;
    wonder: string;
    endsAt: number;
    fresh: boolean;
    place: string | null;
    /** Other hunters who broke the same seal, and how close the nearest is to the place. */
    rivals: { count: number; nearest: number } | null;
  } | null;
  /** At the chosen seal's place: the "Enter the chamber" button. */
  djinnHere: { place: string } | null;
  /** Locked in a cell (the idling law, owner, 12 Nov 2026): until when (this device's clock), the bail, what was impounded. */
  jail: { until: number; bail: number; vehicle: string | null; rentalEnded: boolean; minutes: number | null; station: string | null; taking?: boolean; reason?: "idle" | "chase" | "cheat"; stars?: number | null; parked?: string | null } | null;
  /** Vehicles in the pound: released for the fee (gone after 7 days). */
  impounded: { id: string; kind: VehicleKind; fee: number; goneAt: number }[];
  /** A journey under way (design doc 7.8): where to, which step, and the Board button at a stop. */
  /** lost: this step's way isn't drawn (ended, or a tap on the map replaced it): "Show the way" draws it again. */
  journey: { place: string; step: number; total: number; text: string; board: string | null; lost: boolean } | null;
  /** The lamp: whether it holds something (one thing at a time), and whether the player has looked at it yet (it glows).
   * `off`: racing in a live hunt, the lamp isn't there (owner, 8 Nov 2026: "the lamps only shows in the free roam").
   * `point`: which way (degrees on screen, 0 = up) and how far what it holds is (the same: "it points to stuff user can
   * do, both the jinee and the other lamps"). */
  lamp: { has: boolean; unseen: boolean; off?: boolean; point?: { deg: number; metres: number } | null };
  /** At a Detour's place, not yet tried: the Claim button. */
  detourHere: LampDetour | null;
  /** The local time where the player is, whether it's night, and whether it's rush hour. */
  clock: { text: string; night: boolean; rush: boolean } | null;
  /** On a motorbike or in a car in a traffic jam: 1 slow, 2 at a standstill. */
  jam: Jam;
  /** Stopped at a red light: seconds until green. */
  redLight: number | null;
  /** A rental waiting at a bus stop, or a taxi on its way: where, how far, and the button once there. */
  pickup: { icon: string; title: string; status: string; action: string | null } | null;
  /** At a repair shop the player's vehicle is booked into: the "Enter" button. */
  repairHere: RepairJob | null;
  /** The metal detector in a hunt (key_pulse): in the key's area, how hot (0–1), warmer or colder; the chest within reach. */
  /** In a key's area: its heat, or (exact: a story key) simply "this is the place", with no hot and cold. */
  heat: { level: number; trend: "warmer" | "colder" | "steady"; chest: boolean; trap: boolean; exact?: boolean; house?: boolean } | null;
  /** The police on your tail (owner, 25 Oct 2026): how far behind, and seconds left until you've lost them. */
  /** A police chase: the wanted stars, whether they can see you, how near they are, the search, where to hide. */
  chase: {
    stars: number;
    status: "seen" | "unseen" | "hiding";
    gap: number;
    search: number | null;
    hideAt: string | null;
    hideNear: { name: string; metres: number } | null;
    hiding: string | null;
    chaser: "officer" | "patrol";
    left: number;
  } | null;
  /** Waiting for a flight in the departure lounge (owner, 26 Oct 2026), until it leaves. */
  lounge: LoungeView | null;
  /** Driving itself along the drawn way (owner, 8 Nov 2026: movement is automatic): a way drawn, and going or stopped. */
  drive: { has: boolean; on: boolean };
  /**
   * The Djinn's Wonders at work (design doc 7.7): seconds left frozen by an Hourglass, in someone's sandstorm,
   * and with your Eye open (the hunters it sees: bearing relative to the view); under your Cloak; mirrored.
   */
  wonders: {
    frozen: number | null;
    sand: { seconds: number; by: string | null } | null;
    /** Seconds left of someone's Drought Orb: no fuel for sale (25 Dec 2026). */
    drought: number | null;
    /** The Eye of the Djinn: one hunter at a time, leaders first (`index` of `total`, `dwell` s each, since `since`). */
    eye: {
      seconds: number;
      total: number;
      index: number;
      dwell: number;
      since: number;
      hunter: { name: string; keysHeld: number; coins: number | null; metres: number; bearing: number; where: string | null } | null;
    } | null;
    cloaked: boolean;
    mirrored: boolean;
  };
};

/** Things a player can do at a place or by their vehicle (see computeActions in GameMap). */
type LimitAction = "counter" | "get_back_on" | "eat" | "rest" | "rest_here" | "refuel" | "buy_keg" | "fill_keg" | "pour_keg" | "pump" | "service" | "mechanic" | "jerry_relic" | "tyre_kit" | "flat" | "wheel_off" | "fix_wheel" | "wheel_on" | "bring_vulcanizer";

/** A direction and rough distance (bearing: compass degrees). */
/** Where the Radar points: the bearing and distance, and the spot itself (for "Take me there", 25 Dec 2026). */
type Pointer = { bearing: number; metres: number; lng?: number; lat?: number };

/** What a hunter announces to others in the same area, about once a second while moving. */
type HunterUpdate = {
  id: string;
  name: string;
  look: AvatarLook;
  lng: number;
  lat: number;
  heading: number;
  mode: Mode;
  moving: boolean;
  /** The device it came from (OneDevice): the broadcast ignores a player's other ones. */
  sid?: string;
  /** When it was sent, by the sender's clock (the broadcast measures speed between two). */
  t?: number;
};

/** The Lamp's messenger (in purple, like the lamp's glow). */
const MESSENGER: AvatarLook = { skin: "#8D5524", hair: "bun", hairColour: "#1B120C", top: "hoodie", topColour: "#7C4DCC", bottomsColour: "#2A1747", extra: "none" };
/**
 * The renter, pump attendant, cook, vulcanizer, mechanic, nurse, paramedic and clerk in the scenes: the same one for
 * the same place or visit, with a name from the country the hunter is in (src/game/locale.ts).
 */
function nameFor(role: Role, seed: string) {
  const list = peopleOf(role);
  let n = 0;
  for (let i = 0; i < seed.length; i++) n = (n * 31 + seed.charCodeAt(i)) % 9973;
  return list[n % list.length];
}
function renterName(requestedAt: string) {
  return nameFor("renter", requestedAt);
}

/** Areas for live positions (~2.2 km); each hunter listens to theirs and the 8 around it. */
const LIVE_AREA_DEG = 0.02;
const liveArea = (lng: number, lat: number) => ({ ax: Math.floor(lng / LIVE_AREA_DEG), ay: Math.floor(lat / LIVE_AREA_DEG) });

/** What the directions banner shows: the next turn, and the trip as a whole. */
type Guide = {
  /** Arrow rotation in degrees (0 = straight on, negative = left). */
  arrow: number;
  /** "In 40 m, turn left onto Ricca Street" */
  step: string;
  /** "To National Theatre · 1.2 km · about 12 minutes" */
  trip: string;
  /** A tap on the map replaced the way to this place: the way back to it (owner, 1 Nov 2026). */
  back?: string | null;
};

const MAP_STYLE = "https://tiles.openfreemap.org/styles/liberty";
/**
 * The connection to the map server opens as soon as this file runs, not when the map asks for its style a few seconds
 * later: on a slow phone that saves the connection's set-up time (owner, 11 Dec 2026: "Is loota built to be fast?").
 */
if (typeof window !== "undefined") {
  if (!document.querySelector('link[rel="preconnect"][href="https://tiles.openfreemap.org"]')) {
    const link = document.createElement("link");
    link.rel = "preconnect";
    link.href = "https://tiles.openfreemap.org";
    link.crossOrigin = "anonymous";
    document.head.appendChild(link);
  }
}
const SAVE_EVERY_MS = 4000;
/** On the dev server only: a held ↑ walks straight on, for the automated tests (players never steer: owner, 8 Nov 2026). */
const DEV_WALK = process.env.NODE_ENV !== "production";
/**
 * The one zoom level the game is played at (a few streets around the hunter); players can't change it. Closer on a
 * phone (owner, 27 Oct 2026: "on mobile … zoom to 18"), then 17.5 (28 Oct: at 18 the ground slid past twice as fast as on a laptop).
 */
const GAME_ZOOM = typeof window !== "undefined" && window.matchMedia("(max-width: 600px)").matches ? 17.5 : 17;
/** A "do it here" button (Refuel, Eat…) ignores taps for this long after it appears, and presses held longer than this. */
const HERE_ARM_MS = 900;
const HERE_TAP_MS = 600;

/** A status card folded to an icon on a phone: what it is, a short badge (a time, a distance), and whether it needs the player now. */
type StatusPill = { id: string; icon: ReactNode; badge: string | null; tone: string; call: boolean; label: string; place?: string };
/** How long a new status card shows in full on a phone before folding to its icon. */
const CARD_PEEK_MS = 4000;
/** Cards open at once down the left on a phone (owner, 23 Dec 2026): the rest wait as icons. */
const MAX_LEFT_CARDS = 3;
const PHONE_QUERY = "(max-width: 600px)";
const isPhone = () => window.matchMedia(PHONE_QUERY).matches;
/** A phone held sideways: short and touch. It keeps the laptop layout, but the cards down the left still stop at three. */
const SIDEWAYS_QUERY = "(max-height: 500px) and (pointer: coarse)";
const isSideways = () => window.matchMedia(SIDEWAYS_QUERY).matches;
function onSidewaysChange(fn: () => void) {
  const q = window.matchMedia(SIDEWAYS_QUERY);
  q.addEventListener("change", fn);
  return () => q.removeEventListener("change", fn);
}
function onPhoneChange(fn: () => void) {
  const q = window.matchMedia(PHONE_QUERY);
  q.addEventListener("change", fn);
  return () => q.removeEventListener("change", fn);
}
/** The first time in a status line, short: "2 min 30 s" → "2:30", "45 s" → "45s". */
function shortTime(text: string) {
  const m = text.match(/(\d+) min(?: (\d+) s)?|(\d+) s\b/);
  if (!m) return null;
  return m[3] ? `${m[3]}s` : `${m[1]}:${String(m[2] ?? 0).padStart(2, "0")}`;
}

/**
 * The live 3D map: the player's hunter steered along real roads, directions
 * to a chosen place, the chase camera, and saving position to the server.
 */
export function GameMap({
  playerId,
  username,
  look,
  start,
  startMode,
  initialCoins,
  huntId,
  huntHidden,
  huntAsked,
  openHunt = null,
  newcomer = false,
  huntClock = null,
  hasDetector = false,
  hasJournal = false,
}: {
  playerId: string;
  username: string;
  look: AvatarLook;
  start: LngLat;
  startMode: Mode;
  initialCoins: number;
  /** The hunt the player has joined, if any. */
  huntId: string | null;
  /** The player hid that hunt's panel (a cookie); it shows again when asked for from the lobby. */
  huntHidden: boolean;
  /** Opened from the lobby's "Continue the hunt" (?hunt=…): show it even if it was hidden. */
  huntAsked: boolean;
  /** A live hunt the player hasn't joined: an invitation on the map (and the welcome tour's last card). */
  openHunt?: OpenHunt | null;
  /** Welcomed with coins at onboarding: the welcome tour, the first time on the map (on this device). */
  newcomer?: boolean;
  /** The hunt's times, for its clock at the top (the joined hunt, or a live one to join). */
  huntClock?: { startsAt: string; endsAt: string; allDay?: boolean } | null;
  /** A metal detector bought: it beeps as a key gets closer (the server also lets it reach farther). */
  hasDetector?: boolean;
  /** A journal bought: the places gone to with Directions, kept on this phone (Journal.tsx). */
  hasJournal?: boolean;
}) {
  const container = useRef<HTMLDivElement>(null);
  const controls = useRef({ go: false, sprint: false });
  const device = useContext(SessionContext); // this device's session (OneDevice), sent with the live position
  const [sprinting, setSprinting] = useState(false);
  useEffect(() => {
    controls.current.sprint = sprinting;
  }, [sprinting]);
  const [sprintFor, setSprintFor] = useState(false);
  const handheld = useHandheld();
  // The message bar's height: what can be done here sits just above it while it shows, never over it (owner, 2 Nov
  // 2026: the message was "showing under the action button, user cannot fully read what it says").
  const [hintH, setHintH] = useState(0);
  const hintSeen = useRef<ResizeObserver | null>(null);
  const hintRef = useCallback((el: HTMLParagraphElement | null) => {
    hintSeen.current?.disconnect();
    hintSeen.current = null;
    if (!el) return;
    hintSeen.current = new ResizeObserver(() => setHintH(el.offsetHeight));
    hintSeen.current.observe(el);
  }, []);
  const actions = useRef<{
    vehicles: () => OwnedVehicle[];
    ride: (kind: VehicleKind, how: "own" | "rent" | "buy") => void;
    /** Buy a vehicle's gear or a licence, at a licensing office or a shop; resolves when done (the vehicles list is fresh). */
    buyAddon: (kind: VehicleKind, id: AddonId) => Promise<void>;
    /** The way to the nearest licensing office or shop. */
    findShop: (where: ShopKind) => void;
    /** The repair shop for a broken-down vehicle: found (or recalled), with the way there. */
    findRepairShop: (kind: VehicleKind) => void;
    /** The way by road to a vehicle parked at the roadside (out of fuel). */
    wayToParked: (kind: VehicleKind) => void;
    /** Send a recovery truck for a vehicle left at the roadside far away; resolves when done (the vehicles list is fresh). */
    recover: (kind: VehicleKind) => Promise<void>;
    /** Ask the key check again now, forgetting what it last said (the quarter wouldn't open here). */
    recheckKey: () => void;
    /** Go into a repair shop: the open-roof shop on the map, the camera looking in (an in-world scene). */
    enterShop: (job: RepairJob) => void;
    /** Go into the ticket office or check-in hall where the player stands. */
    enterTicket: () => void;
    /** The Djinn's chamber on the map, where the player stands. */
    openVault: (chamber: DjinnChamber) => void;
    /** A landmark's plaza or the Lamp's spot where the player stands, on the map; false if it can't be shown. */
    openQuizPlace: (kind: "landmark" | "detour", name: string, host: AvatarLook) => boolean;
    /** Walk out of the place: back to the street. */
    leaveShop: () => void;
    /** What's happening in the scene, for the place on the map to show it. */
    sceneMoment: (m: SceneMoment) => void;
    getOff: () => void;
    /** Stuck: put on the nearest road that leads somewhere (or told the way out), or the offer put away. */
    getOut: () => void;
    notStuck: () => void;
    refuel: () => void;
    eat: () => void;
    /** Use a relic from the bag; resolves to a message for the bag. */
    useRelic: (id: string) => Promise<string>;
    /** The relic tip's button: use that relic now. */
    takeRelicTip: () => void;
    /** The relic tip's ✕: not now (it stays quiet for a while). */
    skipRelicTip: () => void;
    /** Use a small item (the tyre kit). */
    useItem: (item: "tyre_kit") => Promise<string>;
    /** Use a Wonder from the bag (`to`: where the Carpet of Kings flies); resolves to whether it worked, and a message. */
    useWonder: (id: string, to?: LngLat) => Promise<{ ok: boolean; text: string }>;
    /** Count the relics and Wonders in the bag again (the bag button's badge). */
    recount: () => void;
    /** Attack the dome the hunter is standing at the edge of. */
    attackDome: () => void;
    /** Stop, or go on along the drawn way. */
    toggleDrive: () => void;
    /** Out of the cell at once, for the bail (the idling law). */
    payBail: () => void;
    /** The Eye of the Djinn: the next (1) or the last (-1) hunter. */
    eyeStep: (by: number) => void;
    /** A police chase: hide where they are (a market, a buka, a park), or the way to the nearest place to hide. */
    chaseHide: () => void;
    chaseToHide: () => void;
    /** A vehicle out of the pound, for the fee. */
    releaseVehicle: (id: string) => void;
    /** A scene that held the hunter (the pour) is over. */
    endHold: () => void;
    /** Open the chest where the hunter stands when it's the Masquerade's decoy. */
    springTrap: () => void;
    /** Dizzy from the trap (after the Masquerade's scene): held still for `seconds`. */
    dizzy: (seconds: number) => void;
    follow: () => void;
    turn: (dir: -1 | 1) => void;
    /** False when not allowed (a motor vehicle on a one-way street). */
    turnAround: () => boolean;
    endDirections: () => void;
    where: () => LngLat;
    goTo: (place: Place) => void;
    /** The journey planner: go the chosen way, just the road, board at a stop, or give up the journey. */
    chooseJourney: (journey: Journey) => void;
    roadOnly: (place: Place) => void;
    boardJourney: () => void;
    endJourney: () => void;
    /** Draw the journey's current step again (owner, 1 Nov 2026: "I should be able from the compass get the direction back"). */
    journeyWay: () => void;
    /** Back to the way a tap on the map replaced. */
    routeBack: () => void;
    /** Get off a bus, train or plane that hasn't left yet (fare refunded). */
    cancelTrip: () => void;
    /** Use a Fast Pass on the bus, train, taxi or flight being waited for. */
    fastPass: () => void;
    /** An answer in the bus rush (the choice's place, 0–2). */
    rushAnswer: (choice: number) => void;
    /** Do something where the player stands (eat, rest, refuel, kegs, tyres, repairs). */
    act: (id: LimitAction) => void;
    /** Directions to the place a warning points to, or dismiss the warning. */
    followAdvice: () => void;
    dismissAdvice: () => void;
    /** Get in the taxi, or ride off on the rented bike, once there. */
    pickupAction: () => void;
    cancelPickup: () => void;
  } | null>(null);
  const huntActions = useRef<HuntActions | null>(null);
  const [failed, setFailed] = useState(false);
  const [hud, setHud] = useState<Hud>({
    energy: 100,
    speedKmh: 0,
    mode: startMode,
    hint: "",
    alert: false,
    coins: initialCoins,
    relics: 0,
    wondersHeld: 0,
    leads: 0,
    turn: 0,
    vehicle: null,
    services: { fuel: null, food: null },
    atShops: { office: null, store: null, mechanic: false },
    street: null,
    busy: false,
    guide: null,
    hunters: 0,
    huntersShown: 0,
    radar: null,
    rain: null,
    weather: null,
    dome: null,
    ride: null,
    stopHere: null,
    ticketHere: null,
    actions: [],
    advice: null,
    relicTip: null,
    stuck: false,
    care: null,
    keg: null,
    tyreKits: 0,
    pickup: null,
    clock: null,
    jam: 0,
    redLight: null,
    lamp: { has: false, unseen: false, off: true },
    detourHere: null,
    journey: null,
    djinn: null,
    djinnHere: null,
    jail: null,
    impounded: [],
    wonders: { frozen: null, sand: null, drought: null, eye: null, cloaked: false, mirrored: false },
    repairHere: null,
    rush: null,
    heat: null,
    chase: null,
    drive: { has: false, on: false },
    lounge: null,
  });
  const [bagOpen, setBagOpen] = useState(false);
  const [detector, setDetector] = useState(hasDetector);
  const detectorRef = useRef(hasDetector); // for the map's own loop
  const [journal, setJournal] = useState(hasJournal);
  /** Buy the journal (from Directions or the bag). */
  const buyJournal = async (): Promise<string> => {
    const { createClient } = await import("@/lib/supabase/client");
    const { data } = await createClient().rpc("buy_journal");
    const r = data as { ok: boolean; reason?: string; balance?: number; price?: number } | null;
    if (r?.ok) {
      setJournal(true);
      if (r.balance != null) setHud((h) => ({ ...h, coins: Number(r.balance) }));
      cue("coin");
      return "📓 Your journal is ready: every place you go to with Directions is kept in it.";
    }
    if (r?.reason === "owned") {
      setJournal(true);
      return "You already have a journal.";
    }
    if (r?.reason === "coins") return `A journal costs ${r.price ?? JOURNAL_PRICE} coins.`;
    return "Couldn\x27t buy it right now. Try again.";
  };
  /** Buy the metal detector (from the inventory). */
  const buyDetector = async (): Promise<string> => {
    const { createClient } = await import("@/lib/supabase/client");
    const { data } = await createClient().rpc("buy_detector");
    const r = data as { ok: boolean; reason?: string; balance?: number; price?: number } | null;
    if (r?.ok) {
      setDetector(true);
      detectorRef.current = true;
      if (r.balance != null) setHud((h) => ({ ...h, coins: Number(r.balance) }));
      cue("coin");
      return "📡 Your metal detector is ready: it beeps as you close in on a key, and picks one up from farther away.";
    }
    if (r?.reason === "owned") return "You already have a metal detector.";
    if (r?.reason === "coins") return `A metal detector costs ${r.price ?? 300} coins.`;
    return "Couldn't buy it right now. Try again.";
  };
  // The first time on the map: the welcome tour (once per player on this device); a live hunt's invitation.
  const tourKey = `loota:welcome:${playerId}`;
  const tourSeen = useSyncExternalStore(
    () => () => {},
    () => {
      try {
        return localStorage.getItem(tourKey) === "1";
      } catch {
        return true; // private browsing: no tour rather than one every time
      }
    },
    () => true, // on the server: none
  );
  const [tourDone, setTourDone] = useState(false);
  const [tourAgain, setTourAgain] = useState(false); // asked for from the help panel
  const touring = (newcomer && !tourSeen && !tourDone) || tourAgain;
  const [inviteOff, setInviteOff] = useState(false);
  const endTour = () => {
    setTourDone(true);
    setTourAgain(false);
    try {
      localStorage.setItem(tourKey, "1");
    } catch {
      // Private browsing: it may show again next time.
    }
  };
  const [bagOwned, setBagOwned] = useState<OwnedVehicle[]>([]); // the inventory's vehicles, gear and papers
  const [helpOpen, setHelpOpen] = useState(false);
  const [radioOpen, setRadioOpen] = useState(false);
  // The player's clan (owner, 31 Oct 2026: a clan chat, and clanmates on the map), and its chat sheet.
  const [clan, setClan] = useState<{ crest: string; colour: string } | null>(null);
  const [clanOpen, setClanOpen] = useState(false);
  // The hunt's chat (owner, 25 Dec 2026): a mood and one short line, read by every hunter in the hunt in a side panel.
  const [chatOpen, setChatOpen] = useState(false);
  // A story hunt's story, on a scroll the hunter opens and closes at any time (owner, 31 Oct 2026).
  const [storyOpen, setStoryOpen] = useState(false);
  // A trap sprung at the wrong place (owner, 31 Oct 2026: a random penalty from the server's table).
  const [penalty, setPenalty] = useState<Penalty | null>(null);
  // Inside a story key's house (owner, 31 Oct 2026: "an open house, like sims").
  const [houseOpen, setHouseOpen] = useState(false);
  // While the key's world is open the map stands still: its keys are the world's (owner, 4 Nov 2026: "my viehicle
  // move away from the key location")
  const houseOpenRef = useRef(false);
  // The Djinn's world at the place chosen from the seals (owner, 12 Nov 2026: "we make it like the key location"): the
  // same 3D town, opened within 300 m of it
  const [djinnWorld, setDjinnWorld] = useState(false);
  useEffect(() => {
    houseOpenRef.current = houseOpen || djinnWorld;
    if (houseOpen || djinnWorld) controls.current = { go: false, sprint: false };
  }, [houseOpen, djinnWorld]);
  const huntStory = useHuntStory(huntId);
  const radio = useRadio();
  const huntChat = useHuntChat(huntId, chatOpen);
  const [sound, setSoundState] = useState(() => soundOn()); // sounds and buzzes (owner, 24 Oct 2026), kept on this device
  // (The help panel's full-screen switch is gone, 25 Dec 2026: every device plays full screen, FullscreenGuard.)
  const [searchOpen, setSearchOpen] = useState(false);
  const [huntShown, setHuntShown] = useState(!huntHidden);
  // Asked for from the lobby: it isn't hidden any more.
  useEffect(() => {
    if (huntAsked) document.cookie = "loota_hidden_hunt=; path=/; max-age=0";
  }, [huntAsked]);
  /** Hide the hunt's panel (the hunt goes on; the lobby's "Continue the hunt" brings it back). */
  const hideHunt = () => {
    if (huntId) document.cookie = `loota_hidden_hunt=${huntId}; path=/; max-age=${60 * 60 * 24 * 30}; samesite=lax`;
    setHuntShown(false);
  };
  /**
   * "Open the chest": the hunt card searches right there and starts the Key Trial. With the card put away (owner,
   * 20 Oct 2026: "I clicked open chest nothings happens") it comes back first and searches once it's ready.
   */
  const chestAsked = useRef(false);
  /** The leaderboard lights up when another hunter takes a key (owner, 26 Oct 2026), until it's opened. */
  const [boardLit, setBoardLit] = useState(false);
  useEffect(() => {
    const lit = () => setBoardLit(true);
    window.addEventListener("loota:key-news", lit);
    return () => window.removeEventListener("loota:key-news", lit);
  }, []);
  /**
   * The hunt's numbers, from the hunt card (owner, 21 Dec 2026): your keys left of the clock, the hunters in the hunt
   * right of it, and your place on the 🏆 icon.
   */
  const [huntHud, setHuntHud] = useState<{ keys: string | null; hunters: number | null; rank: number | null } | null>(null);
  useEffect(() => {
    const told = (e: Event) => setHuntHud((e as CustomEvent<{ keys: string | null; hunters: number | null; rank: number | null } | null>).detail);
    window.addEventListener("loota:hunt-hud", told);
    return () => window.removeEventListener("loota:hunt-hud", told);
  }, []);
  const huntHudRef = useRef(huntHud); // for the relic tip, in the map's effect
  useEffect(() => {
    huntHudRef.current = huntHud;
  }, [huntHud]);
  /** 🏆 on the right: the leaderboard, in the side drawer (owner, 21 Dec 2026: a left slide modal for every icon). */
  const [boardOpen, setBoardOpen] = useState(false);
  const openBoard = () => {
    setBoardLit(false);
    setBoardOpen(true);
  };
  /**
   * The side icons open one panel at a time (owner, 21 Dec 2026: "if it is clicked back it closes, or if another icon is
   * clicked, the first closes and the new opens"): every icon's panel closes, then the tapped one opens, unless it was
   * the one open.
   */
  const closeTools = () => {
    setHelpOpen(false);
    setSearchOpen(false);
    setGarage(null);
    setTransitOpen(false);
    setLampOpen(null);
    if (!inside) setDjinnOpen(null);
    setRadioOpen(false);
    setClanOpen(false);
    setChatOpen(false);
    setStoryOpen(false);
    setBoardOpen(false);
    setDropOpen(false);
  };
  const pickTool = (wasOpen: boolean, open: () => void) => {
    closeTools();
    if (!wasOpen) open();
  };
  const openChest = () => {
    if (huntShown) {
      window.dispatchEvent(new Event("loota:hunt-search"));
      return;
    }
    chestAsked.current = true;
    document.cookie = "loota_hidden_hunt=; path=/; max-age=0";
    setHuntShown(true);
  };
  useEffect(() => {
    const ready = () => {
      if (!chestAsked.current) return;
      chestAsked.current = false;
      window.dispatchEvent(new Event("loota:hunt-search"));
    };
    window.addEventListener("loota:hunt-ready", ready);
    return () => window.removeEventListener("loota:hunt-ready", ready);
  }, []);
  const [journeyPlan, setJourneyPlan] = useState<{ place: Place; options: Journey[] | null; message: string | null } | null>(null);
  const [garage, setGarage] = useState<OwnedVehicle[] | null>(null); // the vehicle panel, when open
  const [transitOpen, setTransitOpen] = useState(false);
  const [transitActions, setTransitActions] = useState<TransitActions | null>(null); // set once the map is ready
  const [checkingIn, setCheckingIn] = useState(false);
  const [lampActions, setLampActions] = useState<LampActions | null>(null);
  const [repairActions, setRepairActions] = useState<RepairActions | null>(null);
  const [repairOpen, setRepairOpen] = useState<RepairJob | null>(null);
  /** Inside a place on the map (an in-world scene), and which: the street's buttons step aside. */
  const [inside, setInside] = useState<"repair" | "meal" | "fuel" | "ward" | "roadside" | "hire" | "road" | "ticket" | "quiz" | "trial" | "vault" | "pump" | "service" | "flat" | null>(null);
  const [serviceOpen, setServiceOpen] = useState<ServiceOffer | null>(null);
  const [serviceActions, setServiceActions] = useState<ServiceActions | null>(null);
  const [pumpOpen, setPumpOpen] = useState<PumpOffer | null>(null);
  const [pumpActions, setPumpActions] = useState<PumpActions | null>(null);
  const [flatOpen, setFlatOpen] = useState<FlatOffer | null>(null); // a flat by the roadside
  const [pourOpen, setPourOpen] = useState<PourOffer | null>(null); // pouring the jerry can (a scene)
  const [pourActions, setPourActions] = useState<PourActions | null>(null);
  /** The lounge put away to look at the map (for that flight; a chip brings it back). */
  const [loungeHiddenFor, setLoungeHiddenFor] = useState<string | null>(null);
  const [flatActions, setFlatActions] = useState<FlatActions | null>(null);
  /** A landmark's guide or the Lamp's messenger, asking their question at the place on the map. */
  const [quizOpen, setQuizOpen] = useState<{ offer: QuizOffer; actions: QuizActions } | null>(null);
  // Showdowns (owner, 14 Nov 2026): the one under way, the Tracker's key holders, who's near enough to challenge
  const [showdown, setShowdown] = useState<{ view: ShowdownView; skew: number } | null>(null);
  const [tracker, setTracker] = useState<{ holders: TrackedHolder[]; until: number } | null>(null);
  const [chasing, setChasing] = useState<string | null>(null); // the key holder the Tracker's Chase is after
  const [challengeable, setChallengeable] = useState<ShowdownTarget[]>([]);
  const showdownApi = useRef<ShowdownApi | null>(null);
  // (what the showdown's screen calls: handed on to the map's own, at the time it's called)
  const sdApi = useMemo<ShowdownApi>(
    () => ({
      challenge: (id) => showdownApi.current?.challenge(id) ?? Promise.resolve(null),
      reply: (c) => showdownApi.current?.reply(c) ?? Promise.resolve(),
      puzzle: () => showdownApi.current?.puzzle() ?? Promise.resolve(null),
      solve: (a) => showdownApi.current?.solve(a) ?? Promise.resolve(null),
      progress: (p) => showdownApi.current?.progress(p),
      dismiss: () => showdownApi.current?.dismiss(),
      chase: (id) => showdownApi.current?.chase(id),
      stopChase: () => showdownApi.current?.stopChase(),
    }),
    [],
  );
  // Supply drops (owner, 20 Dec 2026): the drop in the hunt now (from the Wonder news), and what its card calls
  const [supplyDrop, setSupplyDrop] = useState<{ news: DropNews; skew: number } | null>(null);
  /**
   * The drop's 📦 icon among the side icons (owner, 21 Dec 2026: "an icon that flashes like the riddle icon … until it
   * either timeout or someone wins it and then the icon disappears until another supply drop"), and its details in the
   * left drawer. The clock ticks while a drop is about, so the icon goes when the drop burns out.
   */
  const [dropOpen, setDropOpen] = useState(false);
  /** Its puzzles open, and whether the player stands where it opens (owner, 21 Dec 2026: "when the user get to the location, we should have the open button on the screen too"). */
  const [dropPlaying, setDropPlaying] = useState(false);
  const [dropHere, setDropHere] = useState(false);
  const [dropClock, setDropClock] = useState(() => Date.now());
  useEffect(() => {
    if (!supplyDrop) return;
    const t = window.setInterval(() => setDropClock(Date.now()), 1000);
    return () => window.clearInterval(t);
  }, [supplyDrop]);
  const dropLive = !!supplyDrop && !supplyDrop.news.claimedBy && dropClock + supplyDrop.skew < Date.parse(supplyDrop.news.endsAt);
  const dropApiRef = useRef<DropApi | null>(null);
  const dropApi = useMemo<DropApi>(
    () => ({
      pointer: (lng, lat) => dropApiRef.current?.pointer(lng, lat) ?? null,
      puzzle: (id) => dropApiRef.current?.puzzle(id) ?? Promise.resolve(null),
      solve: (id, a) => dropApiRef.current?.solve(id, a) ?? Promise.resolve(null),
      goTo: (d) => dropApiRef.current?.goTo(d),
    }),
    [],
  );
  // The Mirror of Many (owner, 22 Dec 2026): you and two copies you send and become
  const [mirrorView, setMirrorView] = useState<MirrorView | null>(null);
  const mirrorApiRef = useRef<MirrorApi | null>(null);
  const mirrorApi = useMemo<MirrorApi>(
    () => ({
      choose: (n) => mirrorApiRef.current?.choose(n),
      send: (m) => mirrorApiRef.current?.send(m),
      trip: (k) => mirrorApiRef.current?.trip(k),
      myself: () => mirrorApiRef.current?.myself(),
      cancel: () => mirrorApiRef.current?.cancel(),
      openList: () => mirrorApiRef.current?.openList(),
      become: (n) => mirrorApiRef.current?.become(n),
      keep: (n) => mirrorApiRef.current?.keep(n),
    }),
    [],
  );
  const [mapBearing, setMapBearing] = useState(0);
  /** Buying coins (tap your coins); `notice`: how a payment on Paystack's own page went. */
  /** Who asks the Key Trial at the key's place on the map. */
  const [trialKeeper, setTrialKeeper] = useState("The Keeper");
  const [coinShop, setCoinShop] = useState<{ notice: { text: string; good: boolean } | null } | null>(null);
  // From the lobby's wallet (/play?coins=1): open the coin shop.
  useEffect(() => {
    if (new URLSearchParams(window.location.search).get("coins") !== "1") return;
    const url = new URL(window.location.href);
    url.searchParams.delete("coins");
    window.history.replaceState(null, "", url.toString());
    setCoinShop({ notice: null });
  }, []);
  // Back from Paystack's own page (/play?paid=…): check the payment with Paystack through our server, then show it.
  useEffect(() => {
    const reference = new URLSearchParams(window.location.search).get("paid");
    if (!reference) return;
    const url = new URL(window.location.href);
    for (const k of ["paid", "reference", "trxref"]) url.searchParams.delete(k);
    window.history.replaceState(null, "", url.toString());
    void confirmPayment(reference).then((r) => {
      if (r.ok) setHud((h) => ({ ...h, coins: r.balance }));
      setCoinShop({ notice: r.ok ? { text: `+${r.coins.toLocaleString("en-NG")} coins! Thank you.`, good: true } : { text: r.message, good: false } });
    });
  }, []);
  const [ticketOpen, setTicketOpen] = useState<TicketOffer | null>(null);
  const [ticketActions, setTicketActions] = useState<TicketActions | null>(null);
  /** The scenes tell the place on the map what's happening (one function for good: their timers depend on it). */
  const onMoment = useCallback((m: SceneMoment) => actions.current?.sceneMoment(m), []);
  const [rentalActions, setRentalActions] = useState<RentalActions | null>(null);
  const [rentOpen, setRentOpen] = useState<RentalOffer | null>(null);
  /** The scenes at a petrol station, a place to eat, and on leaving hospital. */
  const [fuelActions, setFuelActions] = useState<FuelActions | null>(null);
  const [fuelOpen, setFuelOpen] = useState<FuelOffer | null>(null);
  const [mealActions, setMealActions] = useState<MealActions | null>(null);
  const [mealOpen, setMealOpen] = useState<MealOffer | null>(null);
  const [discharge, setDischarge] = useState<Discharge | null>(null);
  const [treatment, setTreatment] = useState<Treatment | null>(null); // lying on the bed, being treated
  const [lampOpen, setLampOpen] = useState<{ quiz: LampQuestion | string | null } | null>(null);
  const [djinnActions, setDjinnActions] = useState<DjinnActions | null>(null);
  const [djinnOpen, setDjinnOpen] = useState<{ chamber: DjinnChamber | string | null } | null>(null);
  /** A whirlwind is carrying the player off (the chamber was failed). */
  const [whirlwind, setWhirlwind] = useState(false);
  /** A trap just sprang: a red flash. */
  const [trapFlash, setTrapFlash] = useState(false);
  /** The Masquerade's trap chest sprang: his lines, then dizzy a while (the time it ends). */
  const [trapStory, setTrapStory] = useState<{ lines: StoryLine[]; dizzyS: number } | null>(null);
  const [dizzyUntil, setDizzyUntil] = useState<number | null>(null);
  /** News of a Wonder (everyone hears of every use); `flash`: a Cataclysm hit you. */
  const [wonderBanner, setWonderBanner] = useState<{ n: number; icon: string; text: string; hit: boolean; flash: boolean } | null>(null);
  /** A strike on screen: the thunder flash, the bolt and the item spinning off (see strike() in the map's code). */
  const [strikeFx, setStrikeFx] = useState<{ n: number; icon: string } | null>(null);
  /** The Carpet of Kings is ready: asking where to fly. */
  const [carpetFor, setCarpetFor] = useState<string | null>(null);
  /** A key just won: it flies into the bag (the time it set off, so each one animates). */
  const [keyFly, setKeyFly] = useState<number | null>(null);
  /** Something on the road (a hunt): the officer, the traveller, the seller. */
  const [roadEvent, setRoadEvent] = useState<RoadEvent | null>(null);
  const [roadActions, setRoadActions] = useState<RoadEventActions | null>(null);
  /** The Claim button at a Detour's place: the Lamp's messenger on the map (the lamp's panel if it can't be shown). */
  const claimDetour = async (detour: LampDetour) => {
    if (!lampActions || checkingIn) return;
    if (actions.current?.openQuizPlace("detour", detour.place, MESSENGER)) {
      const prize = detour.relic ? `the ${RELICS[detour.relic].name}` : `${detour.coins} coins`;
      setQuizOpen({
        offer: {
          host: { name: "Zuri, the Lamp's messenger", look: MESSENGER },
          title: detour.title,
          sign: detour.place,
          intro: `So, you followed the lamp. ${detour.story} Answer me right and ${prize} is yours. Ready?`,
        },
        actions: {
          start: async () => {
            const q = await lampActions.start(detour);
            if (typeof q === "string") return q;
            return { question: q.question, options: q.options, seconds: q.seconds, endsAt: q.endsAt };
          },
          answer: async (choice) => {
            const r = await lampActions.answer(detour.id, choice);
            if (typeof r === "string") return r;
            if (r.outcome === "won") return { good: true, line: `You got it! ${r.relic ? `The ${RELICS[r.relic].name} is yours: it's in your bag.` : `${r.coins} coins are yours.`}` };
            if (r.outcome === "full") return { good: false, line: "Ah, others got here first: it's all been claimed." };
            if (r.outcome === "late") return { good: false, line: `Too slow! The answer was ${r.answer}. The lamp moves on.` };
            return { good: false, line: `${local("No o", "No")}. It was ${r.answer}. The lamp moves on.` };
          },
        },
      });
      return;
    }
    setCheckingIn(true);
    const q = await lampActions.start(detour);
    setCheckingIn(false);
    setLampOpen({ quiz: q });
  };
  const [adviceOpen, setAdviceOpen] = useState(false);
  const lookKey = JSON.stringify(look);
  const startAtLng = start.lng;
  const startAtLat = start.lat;
  const startAtMode = startMode;

  useEffect(() => {
    let disposed = false;
    let cleanup = () => {};

    (async () => {
      // Map and 3D code only ever run in the browser.
      const [{ Map: MapLibre, setWorkerUrl }, geo, movement, models, roads, { ThreeMapLayer }, { fetchRoute }, { createClient }, { styleMapForGame }, directions] =
        await Promise.all([
          import("maplibre-gl"),
          import("@/game/geo"),
          import("@/game/movement"),
          import("@/game/models3d"),
          import("@/game/roads"),
          import("@/game/ThreeMapLayer"),
          import("@/game/routing"),
          import("@/lib/supabase/client"),
          import("@/game/mapStyle"),
          import("@/game/directions"),
        ]);
      if (disposed || !container.current) return;
      // Served from public/ by scripts/copy-map-worker.mjs (the bundler doesn't serve MapLibre's worker).
      setWorkerUrl("/maplibre-gl-worker.mjs");

      const supabase = createClient();
      // Start where the server last saw the hunter, read fresh before anything is drawn (owner, 19 Dec 2026: "when I
      // leave and come back … it doesn't show me in the current position but another position, and later it
      // readjusts"). The page's own copy can be older: a page the browser kept from before (Back), or the save made on
      // leaving still on its way when the page was rendered.
      const { data: lastSeen } = await supabase.from("player_positions").select("lng, lat, mode").eq("user_id", playerId).maybeSingle();
      if (disposed || !container.current) return;
      const startLng = lastSeen ? Number(lastSeen.lng) : startAtLng;
      const startLat = lastSeen ? Number(lastSeen.lat) : startAtLat;
      const startMode: Mode = lastSeen && lastSeen.mode in MODES ? (lastSeen.mode as Mode) : startAtMode;
      const small = window.matchMedia("(max-width: 600px)").matches;
      /**
       * On a phone the hunter rides low on the screen, two-thirds of the way down, so more of the road ahead shows
       * (owner, 28 Oct 2026: "we are too close to the front"); a laptop's screen is big enough to keep them centred.
       */
      // Where the hunter stands on the screen (owner, 23 Dec 2026: "on mobile, can you move the avatar backward a little
      // more… when the notification icons for the slow traffic, weather etc extends, there is little room to see the
      // front"): lower on a phone, so more of the way ahead shows under the chips and cards at the top. 73% of the way
      // down held upright (was 67%), 62% held sideways (was the middle), the middle on a laptop. Asked each frame, so it
      // follows the phone as it turns.
      const coarse = window.matchMedia("(pointer: coarse)");
      const chasePad = () => {
        const w = window.innerWidth;
        const h = window.innerHeight;
        const phone = w <= 600 || (h <= 500 && coarse.matches);
        const at = !phone ? 0.5 : h > w ? 0.73 : 0.62;
        return { top: Math.round((2 * at - 1) * h), bottom: 0, left: 0, right: 0 };
      };
      // Mouse and keyboard, or touch: the hints describe the controls the player has.
      const traveller = movement.createTraveller({ lng: startLng, lat: startLat }, startMode);

      const map = new MapLibre({
        container: container.current,
        style: MAP_STYLE,
        center: [startLng, startLat],
        zoom: GAME_ZOOM,
        pitch: small ? 55 : 60,
        bearing: geo.compassFromHeading(traveller.heading),
        maxPitch: 70,
        dragPan: false, // dragging looks around the hunter instead (see "Look around" below)
        dragRotate: false,
        touchPitch: false,
        // Everyone plays at the same zoom: no wheel, double-click or pinch zooming.
        scrollZoom: false,
        doubleClickZoom: false,
        touchZoomRotate: false,
        minZoom: GAME_ZOOM,
        maxZoom: GAME_ZOOM,
        keyboard: false, // the keyboard drives the hunter instead
        attributionControl: { compact: true, customAttribution: WEATHER_CREDIT },
      });
      foldAttribution(map);
      // For the browser tests (development only): the map, to read what it draws.
      if (process.env.NODE_ENV !== "production") Object.assign(window, { __lootaMap: map });

      const layer = new ThreeMapLayer(() => traveller.pos, small ? 40 : 32);
      const avatar = models.buildAvatar(JSON.parse(lookKey) as AvatarLook);
      avatar.root.add(layer.billboard(models.makeNameplate("YOU", "#2F6FEB")));
      const me = layer.add({ object: avatar.root, lng: startLng, lat: startLat, heading: traveller.heading });
      const marker = models.makeDestinationMarker();
      const destination = layer.add({ object: marker.group, lng: startLng, lat: startLat });

      // Messages show for a few seconds, then get out of the way.
      let hintTimer = 0;
      const say = (hint: string, alert = false, stay = false) => {
        setHud((h) => ({ ...h, hint, alert }));
        window.clearTimeout(hintTimer);
        // "Finding a route…" waits for the route, but nothing stays for good (owner, 22 Dec 2026): 30 s at most.
        hintTimer = window.setTimeout(() => setHud((h) => (h.hint === hint ? { ...h, hint: "" } : h)), stay ? 30_000 : alert ? 9000 : 5000);
      };
      const showRoute = (coords: [number, number][] | null) => {
        const source = map.getSource("route") as import("maplibre-gl").GeoJSONSource | undefined;
        source?.setData(
          coords
            ? { type: "Feature", properties: {}, geometry: { type: "LineString", coordinates: coords } }
            : { type: "FeatureCollection", features: [] },
        );
      };

      let camBearing = geo.compassFromHeading(traveller.heading);
      let lookOffset = 0; // degrees the player has turned the view by dragging
      let dragging = false;

      // ---- Travel on roads (along the drawn way, by itself: owner, 8 Nov 2026) ----
      let network: import("@/game/roads").RoadNetwork | null = null;
      let onRoad: import("@/game/roads").RoadPosition | null = null;
      // Straight on by default, or a left/right turn waiting for the next junction.
      let pendingTurn: -1 | 0 | 1 = 0;
      let justPassed: import("@/game/roads").PassedJunction | null = null;
      let lastNetworkCheck = 0;
      let lastDeadEndCheck = 0;

      let builtFrom = ""; // what the current network was built from, to skip rebuilding the same thing

      // Our own road squares (exact junctions and street names), loaded around
      // the hunter. Where there are none (outside the areas we host), the
      // roads come from the map's drawing tiles instead.
      const roadSquares = new Map<string, RoadCellData | "loading" | "none">();
      const ROADS_URL = `${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/roads/${ROAD_DATA_VERSION}`;
      const ROAD_REACH_M = 1600; // the network covers 1.5 km around the hunter
      let snapReachM = 400; // how far the hunter may be put onto the nearest road (more just after landing)
      let landedUntil = 0; // while the server still allows the landing's long hop (save_position: 60 s)
      let roadless = 0; // since when no road has been near enough to stand on
      // For checking: whether the hunter's road is shut in (scripts/tests/airside-browser-test.mjs).
      if (process.env.NODE_ENV !== "production") {
        Object.assign(window, {
          __lootaRoad: () => (network && onRoad ? { pocket: roads.cutOffEdges(network)[onRoad.edge], ...traveller.pos } : null),
          // Where the hunter is on their own screen (scripts/tests/broadcast-sync-browser-test.mjs).
          __lootaPos: () => ({ ...traveller.pos, v: traveller.v, mode: traveller.mode }),
          // The way drawn, and how far each of its points is from a road the hunter can walk (scripts/tests/agra-landing-browser-test.mjs)
          __lootaTrip: () => {
            if (!trip) return null;
            const pockets = network ? roads.cutOffEdges(network) : null;
            const off = network
              ? trip.route.coords.map(([lng, lat]) => {
                  // (only within the roads loaded around the hunter: beyond them every point looks off-road)
                  if (geo.distanceM([network!.centre.lng, network!.centre.lat], [lng, lat]) > network!.radius - 150) return null;
                  const rp = roads.snapToNetwork(network!, { lng, lat }, 0, pockets ?? undefined);
                  const p = rp ? roads.positionOf(network!, rp) : null;
                  return p ? Math.round(geo.distanceM([lng, lat], [p.lng, p.lat])) : -1;
                })
              : [];
            return { coords: trip.route.coords, total: trip.route.total, straight: trip.straight, off, here: { ...traveller.pos } };
          },
          // The other hunters drawn, and their names (scripts/tests/security-attack-test.mjs)
          __lootaOthers: () => [...others.keys()],
          // Where each one is drawn this frame (scripts/tests/others-smooth-browser-test.mjs)
          __lootaOthersAt: () => [...others].map(([id, o]) => ({ id, lng: o.entity.lng, lat: o.entity.lat })),
          // A Radar on, and a warning card, without a relic or a long walk (scripts/tests/left-cards-browser-test.mjs)
          __lootaRadarFor: (s: number) => {
            radarUntil = Date.now() + s * 1000;
            lastRadarPing = Infinity; // the server isn't asked (it would say there's none)
          },
          __lootaAdvice: (title: string) => setHud((h) => ({ ...h, advice: { key: "test", title, text: title, where: null, place: null } })),
          __lootaShowdown: () => sdView,
          __lootaCrowd: () => ({ heard: heard.size, shown: others.size, aside: [...others.values()].filter((o) => o.aside.e || o.aside.n).length }),
          // A police chase: how it stands, and a test steering it: the police blind, their time seeing you (scripts/tests/police-chase-browser-test.mjs)
          __lootaChase: () => (chase ? { event: chase.event, level: chase.level, seen: chase.seen, seenS: chase.seenS, searchLeft: chase.searchLeft, hiding: chase.hiding?.name ?? null, roadblock: chase.roadblock ? { lng: chase.roadblock.lng, lat: chase.roadblock.lat } : null, cops: chase.cops.map((c) => ({ kind: c.kind, lng: c.lng, lat: c.lat })), over: chase.over } : null),
          __lootaChaseTest: (o: { blind?: boolean; seenS?: number }) => {
            if (o.blind !== undefined) chaseBlind = o.blind;
            if (chase && o.seenS !== undefined) chase.seenS = o.seenS;
          },
          // Ask the idling law now, and whether the hunter is on a main road (scripts/tests/idle-law-browser-test.mjs)
          __lootaLaw: () => checkLaw(),
          __lootaMainRoad: () => (network && onRoad ? roads.onMainRoad(network, onRoad) : null),
          __lootaRoadClass: () => (network && onRoad ? (roads.roadHere(network, onRoad)?.cls ?? (network.edges[onRoad.edge] as { main?: boolean })?.main ?? null) : null),
          // Ask for the weather now (scripts/tests/weather-browser-test.mjs)
          __lootaWeather: () => checkWeather(performance.now()),
          // Put the hunter somewhere (scripts/tests/stop-on-the-way-browser-test.mjs).
          __lootaJump: (lng: number, lat: number) => placeAt(lng, lat),
          // A ride under way: the vehicle's parts (a train's carriages), how far along, the zoom (scripts/tests/train-ride-browser-test.mjs).
          __lootaRide: () =>
            ride
              ? { mode: ride.trip.mode, s: ride.s, total: ride.cum[ride.cum.length - 1], zoom: map.getZoom(), spacing: models.TRAIN_CAR_SPACING * layer.enlargement() * TRAIN_SCALE, parts: ride.parts.map((p) => ({ lng: p.lng, lat: p.lat, heading: p.heading ?? 0 })) }
              : null,
        });
      }

      /** The squares within reach of the hunter, loading any not yet asked for. */
      function squaresAround(): string[] {
        const { lng, lat } = traveller.pos;
        const dLat = ROAD_REACH_M / 110574;
        const dLng = ROAD_REACH_M / (111320 * Math.cos((lat * Math.PI) / 180));
        const keys: string[] = [];
        for (let ix = Math.floor((lng - dLng) / ROAD_CELL_DEG); ix <= Math.floor((lng + dLng) / ROAD_CELL_DEG); ix++) {
          for (let iy = Math.floor((lat - dLat) / ROAD_CELL_DEG); iy <= Math.floor((lat + dLat) / ROAD_CELL_DEG); iy++) {
            const key = roadCellKey(ix, iy);
            keys.push(key);
            void ensureSquare(key);
          }
        }
        return keys;
      }

      const squareLoads = new Map<string, Promise<void>>();
      function ensureSquare(key: string) {
        let load = squareLoads.get(key);
        if (!load) {
          load = loadSquare(key);
          squareLoads.set(key, load);
        }
        return load;
      }

      async function loadSquare(key: string) {
        roadSquares.set(key, "loading");
        try {
          const res = await fetch(`${ROADS_URL}/${key}.json.gz`);
          if (!res.ok || !res.body) throw new Error(String(res.status));
          const file = (await new Response(res.body.pipeThrough(new DecompressionStream("gzip"))).json()) as RoadCellFile;
          roadSquares.set(key, decodeRoadCell(file));
        } catch {
          roadSquares.set(key, "none"); // not hosted (or offline): use the drawing tiles here
        }
        if (!disposed) {
          lastNetworkCheck = 0; // rebuild with it on the next frame
          lastSky = -Infinity; // and draw its traffic
        }
      }

      /** (Re)build the roads around the hunter; `ifChanged` skips it when nothing new has loaded. */
      function buildRoads(ifChanged = false) {
        const keys = squaresAround();
        const states = keys.map((k) => roadSquares.get(k));
        const own = states.filter((st): st is RoadCellData => typeof st === "object");
        const waiting = states.includes("loading");
        let source: string;
        let features: import("@/game/roads").RoadFeature[] = [];
        if (own.length && !waiting) source = `own:${keys.join(",")}:${traveller.mode}`;
        else if (waiting && network && onRoad) return true; // keep the current roads until the squares arrive
        else {
          features = map.querySourceFeatures("openmaptiles", { sourceLayer: "transportation" }) as import("@/game/roads").RoadFeature[];
          if (!features.length) return false;
          source = `tiles:${features.length}:${traveller.mode}`;
        }
        const near = network && geo.distanceM([network.centre.lng, network.centre.lat], [traveller.pos.lng, traveller.pos.lat]) < 300;
        if (ifChanged && near && onRoad && source === builtFrom) return true;
        builtFrom = source;
        if (container.current) container.current.dataset.roads = source.split(":")[0]; // "own" or "tiles", for checking
        // Keep facing the way the player chose on the road (e.g. just turned round), not the way the body still points.
        const facing = network && onRoad ? roads.positionOf(network, onRoad).heading : traveller.heading;
        network = source.startsWith("own:")
          ? roads.buildNetworkFromCells(own, traveller.mode, traveller.pos)
          : roads.buildNetwork(features, traveller.mode, traveller.pos);
        onRoad = roads.snapToNetwork(network, traveller.pos, facing);
        // Never on a cut-off pocket of road (an airfield's paths, a fenced car park): it only goes in
        // circles. The nearest proper road instead, when it's near enough for the server to allow. Shut in
        // behind a fence (an airport's airside: no public road at all), out to the street up to 800 m away.
        const pockets = roads.cutOffEdges(network);
        let reach = snapReachM;
        if (onRoad && pockets[onRoad.edge]) {
          reach = Math.max(snapReachM, pockets[onRoad.edge] === 2 ? 800 : 240);
          const main = roads.snapToNetwork(network, traveller.pos, facing, pockets);
          const m = main ? roads.positionOf(network, main) : null;
          if (main && m && geo.distanceM([traveller.pos.lng, traveller.pos.lat], [m.lng, m.lat]) <= reach) onRoad = main;
          else offerWayOut(true); // no road out near enough to step onto: offer the longer way out
        }
        const p = onRoad ? roads.positionOf(network, onRoad) : null;
        if (!onRoad || !p || geo.distanceM([traveller.pos.lng, traveller.pos.lat], [p.lng, p.lat]) > reach) {
          // Only far-away roads loaded so far (e.g. just thrown out of a trial): wait for nearer tiles. Still none
          // after a while (a field, a lagoon's edge): offer the way out.
          onRoad = null;
          roadless ||= performance.now();
          if (performance.now() - roadless > 8000) offerWayOut(true);
          return false;
        }
        roadless = 0;
        traveller.pos = { lng: p.lng, lat: p.lat };
        // Just landed and still airside (the town's roads not loaded yet): keep the landing's reach a little longer.
        if (!pockets[onRoad.edge] || performance.now() > landedUntil) snapReachM = 400;
        // Put onto a road some way from where the server last saw the hunter (thrown off any road, say): tell it so,
        // or it takes the jump for walking too fast and refuses every save after (owner, 25 Oct 2026).
        if (geo.distanceM([saved.lng, saved.lat], [p.lng, p.lat]) > 30) void placeOnRoad();
        return true;
      }

      /** The hunter was put onto the road: the server records the spot (up to 800 m, once every two minutes). */
      async function placeOnRoad() {
        if (saving) return;
        saving = true; // no ordinary save meanwhile: it would be refused and pull the hunter back off the road
        const at = { ...traveller.pos };
        const { data } = await supabase.rpc("place_on_road", { p_lng: at.lng, p_lat: at.lat });
        saving = false;
        const r = data as { ok: boolean; lng?: number; lat?: number } | null;
        if (r?.ok && r.lng != null && r.lat != null) saved = { lng: r.lng, lat: r.lat };
      }

      // ---- Stuck? "Get me out" (owner, 27 Oct 2026: "we need an everlasting solution") -----------------------------
      // Whatever the map's roads get wrong (a fence, an airfield, roads that don't join up), the hunter can always be put
      // on the nearest road that leads somewhere: offered when they're going nowhere, and always in the help panel.
      let stuckOfferOff = 0; // put away: not offered again until then
      let offeredAt: LngLat | null = null;
      const deadEnds: { t: number; lng: number; lat: number }[] = [];
      const progress: { t: number; lng: number; lat: number; walked: number }[] = []; // a sample a minute
      let walked = 0;
      let freeing = false;

      function offerWayOut(on: boolean) {
        if (!on) stuckOfferOff = performance.now() + 600_000;
        else if (performance.now() < stuckOfferOff) return;
        offeredAt = on ? { ...traveller.pos } : null;
        setHud((h) => (h.stuck === on ? h : { ...h, stuck: on }));
      }

      /** Turned back by a road's end: three within 3 minutes, all close together, is going nowhere. */
      function noteDeadEnd(now: number) {
        deadEnds.push({ t: now, ...traveller.pos });
        while (deadEnds.length && deadEnds[0].t < now - 180_000) deadEnds.shift();
        const near = deadEnds.every((d) => geo.distanceM([d.lng, d.lat], [traveller.pos.lng, traveller.pos.lat]) < 300);
        if (deadEnds.length >= 3 && near) offerWayOut(true);
      }

      /** Moving on the roads: 600 m and more in 8 minutes without ever getting 200 m from where it began is round in circles. */
      function noteProgress(now: number, metres: number) {
        walked += metres;
        if (offeredAt && geo.distanceM([offeredAt.lng, offeredAt.lat], [traveller.pos.lng, traveller.pos.lat]) > 400) {
          offeredAt = null; // found the way after all
          setHud((h) => (h.stuck ? { ...h, stuck: false } : h));
        }
        if (progress.length && now - progress[progress.length - 1].t < 60_000) return;
        progress.push({ t: now, ...traveller.pos, walked });
        if (progress.length > 9) progress.shift();
        const first = progress[0];
        const round = progress.length === 9 && walked - first.walked >= 600 && progress.every((s) => geo.distanceM([s.lng, s.lat], [first.lng, first.lat]) < 200);
        if (round) offerWayOut(true);
      }

      async function getOut() {
        if (freeing) return;
        if (ride) return say("Not while you're on a trip.", true);
        if (!network) return say("The roads are still loading: try again in a moment.", true);
        const out = roads.wayOut(network, traveller.pos, traveller.heading, onRoad);
        if (!out) {
          offerWayOut(false);
          return say("Your road does lead out: tap Directions, choose a place and follow the blue line.", true);
        }
        const p = roads.positionOf(network, out);
        const away = geo.distanceM([traveller.pos.lng, traveller.pos.lat], [p.lng, p.lat]);
        if (away > 2000) return say("There's no road out within 2 km of here. Take a taxi or a plane from the transport button.", true);
        freeing = true;
        saving = true; // no ordinary save meanwhile: it would be refused as too fast a move
        const { data } = await supabase.rpc("free_me", { p_lng: p.lng, p_lat: p.lat });
        saving = false;
        freeing = false;
        const r = data as { ok: boolean; reason?: string; next?: string } | null;
        if (disposed) return;
        if (!r?.ok) {
          const mins = r?.next ? Math.max(1, Math.ceil((new Date(r.next).getTime() - Date.now()) / 60000)) : 10;
          return say(
            r?.reason === "wait"
              ? `You were helped out a moment ago. Try again in ${mins} min, or follow Directions.`
              : r?.reason === "today"
                ? "That's 3 times today already. Take a taxi from the transport button, or follow Directions."
              : r?.reason === "frozen"
                ? "The Hourglass holds you: wait for it to run out."
                : r?.reason === "dome"
                  ? "A Lockdown dome stands over the nearest road out. Wait for it to fall."
                  : "Couldn't get you out just now: try again.",
            true,
          );
        }
        traveller.pos = { lng: p.lng, lat: p.lat };
        traveller.v = 0;
        saved = { lng: p.lng, lat: p.lat };
        onRoad = out;
        deadEnds.length = 0;
        progress.length = 0;
        offeredAt = null;
        setHud((h) => ({ ...h, stuck: false }));
        lastNetworkCheck = 0; // the roads around the new spot
        say(away > 30 ? `Out you come: on a road that leads somewhere, ${geo.formatDistance(away)} from where you were.` : "You're on a road that leads somewhere.", true);
      }

      const setTurn = (turn: -1 | 0 | 1) => {
        pendingTurn = turn;
        setHud((h) => ({ ...h, turn }));
      };

      // ---- Directions: a route to follow, turn by turn ----------------------
      // The hunter goes along it by themselves (owner, 8 Nov 2026: "on the map, players should not steer but only make
      // decisions. Movement should be auto"); see driving below.
      type Trip = {
        to: LngLat;
        name: string;
        route: import("@/game/geo").Route;
        turns: import("@/game/directions").Maneuver[];
        segment: number; // where on the route the player was last seen (to search near it)
        offSince: number; // when the player left the route (0 = on it)
        straight: boolean; // routing was unavailable: just a straight line to the place
        plannedAt: number;
        streets: Map<number, string | null>; // street names after each turn, looked up once
        /** From the routing service: its roads may not be ours (kept on ours as they load: keepOnOurRoads). */
        service?: boolean;
      };
      let trip: Trip | null = null;
      let planId = 0;
      let planningTo: LngLat | null = null; // the place the latest planDirections is for (it retries while there's no road route)
      // The way a tap on the map replaced (a tap by mistake mid-journey: owner, 1 Nov 2026), to go back to.
      let replaced: { to: LngLat; name: string } | null = null;

      // ---- Driving itself (owner, 8 Nov 2026: "When the route is drawn, let movement be auto… the avatar drives itself to
      // the location"; "on the map, players should not steer but only make decisions"). Once a way is drawn (a tap on the
      // map, a search, the lamp's "Show me the way", a journey's step) the hunter goes along it, taking its turns at the
      // junctions. Stop and Go pause it; it stops by itself at a petrol station or a place to eat or rest when one is
      // needed, at a key's place, and on arrival. Cruise tokens are retired; the joystick is only in the key's world.
      let driving = false;
      let lastAimCheck = 0;
      // The Loota boat: where the hunter's way crosses water the boat could cross (set by offerBoat), and the bus button's
      // chip for the stop they're at (refreshNear). The chip shows the stop first, else the boat.
      let boatAhead: { to: LngLat; name: string } | null = null;
      let boatAsk = 0; // the latest offerBoat; ending the directions drops one still looking
      let boatSaid: { to: LngLat; at: number } | null = null; // said once, not again on every retry
      let stopChip: { icon: string; label: string } | null = null;
      function showStopChip() {
        const chip = stopChip ?? (boatAhead ? { icon: "🚤", label: "Cross by Loota boat" } : null);
        setHud((h) => (ride || JSON.stringify(h.stopHere) === JSON.stringify(chip) ? h : { ...h, stopHere: chip }));
      }
      function showDrive() {
        const view = { has: !!trip, on: driving && !!trip };
        setHud((h) => (h.drive.has === view.has && h.drive.on === view.on ? h : { ...h, drive: view }));
      }
      /** Set off along the way (not stopped again by the place they're setting off from). */
      function startDriving() {
        driving = true;
        cruiseStopId = (spotHere(["fuel"]) ?? spotHere(["rest", "eat"]))?.id ?? null;
        showDrive();
      }
      function stopDriving(why?: string) {
        if (!driving) return;
        driving = false;
        cue("tap");
        if (why) say(why);
        showDrive();
      }
      function toggleDrive() {
        if (driving) return stopDriving("Stopped. Tap Go to carry on.");
        if (!trip || ride || visit) return;
        cue("go");
        startDriving();
      }
      /** Which way the drawn route leaves a point: towards the route ~12 m further on. */
      function routeAim(at: LngLat): number {
        if (!trip) return traveller.heading;
        const on = directions.progressOn(trip.route, at, trip.segment);
        const ahead = geo.pointAt(trip.route, Math.min(trip.route.total, on.s + 12));
        return geo.headingOf([at.lng, at.lat], [ahead.lng, ahead.lat]);
      }

      /** `go`: set off along it at once (the player asked); false for a way the game draws by itself, which waits for GO. */
      async function planDirections(to: LngLat, name: string, quiet = false, go = true) {
        const id = ++planId;
        const again = !!trip && samePlace(trip.to, to); // planned again (left the route): stopped stays stopped
        planningTo = to;
        if (detour && !samePlace(to, detour.stop) && !(detour.back && samePlace(to, detour.back.to))) dropDetour();
        if (name === "the marked spot") {
          if (trip && trip.name !== "the marked spot") replaced = { to: trip.to, name: trip.name };
        } else if (!(trip && samePlace(trip.to, to))) replaced = null; // a new place; the same one again (back on the route) keeps its way back
        // Nearby places on the loaded roads: the shortest way, straight away.
        let route: import("@/game/geo").Route | null = null;
        let forks: { index: number; side: -1 | 1 }[] = [];
        let fallback = false;
        let service = false;
        if (network && onRoad) {
          const path = roads.findPath(network, onRoad, to);
          if (path) {
            route = geo.buildRoute(path);
            forks = roads.findForks(network, path);
          }
        }
        // Farther away: our own roads between here and there.
        if (!route) {
          if (!quiet) say("Finding a route…", false, true);
          const found = await routeOnOwnRoads(traveller.pos, to);
          if (found) {
            route = geo.buildRoute(found.path);
            forks = found.forks;
          }
        }
        // Very far, or outside the areas we host: the routing service. Never a straight line across the map (owner, 19 Oct
        // 2026: "a line drawn in the middle of nowhere" can't be travelled): no road route, no line; try again shortly.
        if (!route) {
          ({ route, fallback } = await fetchRoute(traveller.pos, to, traveller.mode));
          // The service puts its start on its own nearest road, which can be one the hunter can't walk from here (an
          // airfield's, behind a fence: owner, 11 Nov 2026): joined along the roads they can walk instead.
          // Its roads can be ones the game doesn't have (owner, 12 Nov 2026, landed at Abu Simbel: "the platform trys to
          // draw a path to the major road but the path are paths the avatar cannot travel on"): as far as the roads around
          // the hunter are loaded, the way goes on them instead (and again as more load: keepOnOurRoads).
          if (!fallback) {
            service = true;
            route = onOurRoads(route, 0)?.route ?? joinedToHunter(route);
          }
        }
        if (disposed || id !== planId) return;
        if (!quiet && !fallback) void offerBoat(to, name, route.total);
        if (fallback) {
          endDirections();
          if (!quiet) void offerBoat(to, name, null); // no road at all (an island): the boat may be the only way
          say(`Couldn't find the way by road to ${name} just now. Trying again…`, true);
          const retry = planId;
          window.setTimeout(() => {
            if (!disposed && planId === retry) void planDirections(to, name, quiet, go);
          }, 15_000);
          return;
        }
        const end = route.coords[route.coords.length - 1];
        if (route.total < 30 && geo.distanceM([traveller.pos.lng, traveller.pos.lat], end) < 30) {
          endDirections();
          // The spot may be off the roads (inside a block): this road is then the nearest way to it.
          const Name = `${name[0].toUpperCase()}${name.slice(1)}`;
          say(geo.distanceM([traveller.pos.lng, traveller.pos.lat], [to.lng, to.lat]) < 30 ? `${Name} is right here.` : `You're as close to ${name} as the roads go.`);
          return;
        }
        trip = {
          to,
          name,
          route,
          turns: directions.findManeuvers(route, forks),
          segment: 0,
          offSince: 0,
          straight: fallback,
          plannedAt: performance.now(),
          streets: new Map(),
          service,
        };
        joinedOn = network;
        destination.lng = end[0];
        destination.lat = end[1];
        marker.group.visible = true;
        showRoute(route.coords);
        // Planned again on the way (left the route): as it was. A new way: off at once if asked for, else waiting for GO.
        if (!(quiet && again)) {
          if (go) startDriving();
          else driving = false; // GO glows; the card that drew it says what to do
        }
        showDrive();
        if (!quiet) {
          // Too far for the energy left on foot or by bicycle (a newcomer would faint halfway): say so, and what to do.
          const drain = movement.MODES[traveller.mode].drain;
          const reach = drain > 0 ? (traveller.energy / drain) * movement.baseSpeed(traveller.mode) : Infinity;
          const tooFar = !fallback && route.total > reach;
          say(
            fallback
              ? `Road directions are unavailable right now. The arrow points to ${name}.`
              : `Directions to ${name}: ${geo.formatDistance(route.total)}, ${travelTime(route.total)} by ${
                  traveller.mode === "walk" ? "foot" : VEHICLES[traveller.mode].name.toLowerCase()
                }. On your way: tap Stop to stop.${
                  tooFar
                    ? ` ⚠ Your energy lasts about ${geo.formatDistance(Math.round(reach / 100) * 100)} ${traveller.mode === "walk" ? "on foot" : "on a bicycle"}: take a taxi or bus (the bus button), ${traveller.mode === "walk" ? "get a bike, " : ""}or eat and rest on the way.`
                    : ""
                }`,
            tooFar,
          );
        }
        updateGuide();
      }

      /**
       * A way from the routing service, starting from the hunter along the roads they can walk: from its first point on
       * such a road (one that leads somewhere, not an airfield's or a fenced yard's) that the hunter can get to, by the
       * way they'd go; what came before it (from where the service started, across a fence, a straight line to it) is
       * left out. As it came when it never touches the loaded roads (it starts beyond them).
       */
      /**
       * A way from the routing service, on the game's own roads as far as they're loaded round the hunter: the
       * shortest way along them from where the hunter stands to the farthest point of it that is on a road they can walk
       * (one that leads somewhere), then the rest as it came. So the hunter never steers for a road that isn't there
       * (behind a fence, an airfield's, one the map doesn't have) and pace a dead end back and forth. Null when no point
       * of it can be reached that way (or only by a way far longer than its own).
       */
      function onOurRoads(route: import("@/game/geo").Route, segment: number) {
        if (!network || !onRoad) return null;
        const net = network, from = onRoad;
        const pockets = roads.cutOffEdges(net);
        const here = directions.progressOn(route, traveller.pos, segment);
        const coords = route.coords;
        const inside: number[] = [];
        for (let k = here.segment + 1; k < coords.length; k++) {
          if (geo.distanceM([net.centre.lng, net.centre.lat], coords[k]) <= net.radius - 150) inside.push(k);
        }
        if (!inside.length) return null;
        // The farthest first, a dozen of them at most
        const step = Math.max(1, Math.ceil(inside.length / 12));
        const tries = inside.filter((_, i) => (inside.length - 1 - i) % step === 0).reverse();
        for (const k of tries) {
          const [lng, lat] = coords[k];
          const rp = roads.snapToNetwork(net, { lng, lat }, 0, pockets);
          const p = rp ? roads.positionOf(net, rp) : null;
          if (!p || geo.distanceM([lng, lat], [p.lng, p.lat]) > 15) continue; // not on a road the hunter can walk
          const path = roads.findPath(net, from, { lng, lat }, 20);
          if (!path || path.length < 2) continue;
          const joined = geo.buildRoute(path);
          if (joined.total > 2.5 * Math.max(0, route.cum[k] - here.s) + 300) continue; // a long way round: a nearer one
          return { route: geo.buildRoute([...path, ...coords.slice(k + 1)]), forks: roads.findForks(net, path) };
        }
        return null;
      }

      /** As the roads load round the hunter on a way from the routing service: its next stretch on them too. */
      let joinedOn: unknown = null;
      function keepOnOurRoads() {
        if (!trip || !trip.service || !network || network === joinedOn) return;
        joinedOn = network;
        const r = onOurRoads(trip.route, trip.segment);
        if (!r) return;
        trip.route = r.route;
        trip.turns = directions.findManeuvers(r.route, r.forks);
        trip.segment = 0;
        trip.offSince = 0;
        trip.streets = new Map();
        showRoute(r.route.coords);
      }

      function joinedToHunter(route: import("@/game/geo").Route): import("@/game/geo").Route {
        if (!network || !onRoad) return route;
        const net = network;
        const pockets = roads.cutOffEdges(net);
        const coords = route.coords;
        let tried = 0;
        for (let k = 1; k < coords.length && tried < 25; k++) {
          const [lng, lat] = coords[k];
          if (geo.distanceM([net.centre.lng, net.centre.lat], [lng, lat]) > net.radius - 150) break; // beyond the loaded roads
          const rp = roads.snapToNetwork(net, { lng, lat }, 0, pockets);
          const p = rp ? roads.positionOf(net, rp) : null;
          if (!p || geo.distanceM([lng, lat], [p.lng, p.lat]) > 15) continue; // not on a road the hunter can walk
          tried++;
          const join = roads.findPath(net, onRoad, { lng, lat }, 20);
          if (join && join.length > 1) return geo.buildRoute([...join, ...coords.slice(k + 1)]);
        }
        return route;
      }

      /**
       * The shortest way along our own roads, for trips beyond the roads kept
       * around the hunter: loads the squares between here and there (up to
       * ~25 km across; longer trips are for buses and planes) and searches them.
       */
      async function routeOnOwnRoads(
        from: LngLat,
        to: LngLat,
        mode: Mode = traveller.mode,
      ): Promise<{ path: import("@/game/geo").Coord[]; forks: { index: number; side: -1 | 1 }[] } | null> {
        // ~1 km around the straight line's box, for roads that bend outward; if that finds no way
        // (a fenced airport, a lagoon: the way round can be ten times the straight line), ~3 km.
        for (const [margin, maxSquares] of [[0.01, 30], [0.03, 49]]) {
          const x0 = Math.floor((Math.min(from.lng, to.lng) - margin) / ROAD_CELL_DEG);
          const x1 = Math.floor((Math.max(from.lng, to.lng) + margin) / ROAD_CELL_DEG);
          const y0 = Math.floor((Math.min(from.lat, to.lat) - margin) / ROAD_CELL_DEG);
          const y1 = Math.floor((Math.max(from.lat, to.lat) + margin) / ROAD_CELL_DEG);
          if ((x1 - x0 + 1) * (y1 - y0 + 1) > maxSquares) return null;
          const keys: string[] = [];
          for (let ix = x0; ix <= x1; ix++) for (let iy = y0; iy <= y1; iy++) keys.push(roadCellKey(ix, iy));
          await Promise.all(keys.map(ensureSquare));
          const cells = keys.map((k) => roadSquares.get(k)).filter((c): c is RoadCellData => typeof c === "object");
          if (!cells.length || disposed) return null;
          await new Promise((r) => setTimeout(r, 30)); // let "Finding a route…" show before the search
          const centre = { lng: (from.lng + to.lng) / 2, lat: (from.lat + to.lat) / 2 };
          const net = roads.buildNetworkFromCells(cells, mode, centre, Infinity);
          // Not from a cut-off pocket of road (an airfield's paths): it leads nowhere.
          let start = roads.snapToNetwork(net, from, traveller.heading);
          if (start && roads.cutOffEdges(net)[start.edge]) start = roads.snapToNetwork(net, from, traveller.heading, roads.cutOffEdges(net)) ?? start;
          const path = start ? roads.findPath(net, start, to, 300) : null;
          if (path) return { path, forks: roads.findForks(net, path) };
        }
        return null;
      }

      /** Roughly how long a trip takes at the current mode's normal pace. */
      function travelTime(metres: number) {
        const minutes = Math.round(metres / movement.baseSpeed(traveller.mode) / 60);
        return minutes < 1 ? "under a minute" : minutes === 1 ? "about 1 minute" : `about ${minutes} minutes`;
      }

      function endDirections() {
        planId++;
        trip = null;
        boatAsk++;
        if (boatAhead) {
          boatAhead = null;
          showStopChip();
        }
        driving = false;
        showDrive();
        marker.group.visible = false;
        showRoute(null);
        setHud((h) => (h.guide ? { ...h, guide: null } : h));
      }

      /** Next turn, distance to it, arrival, and re-planning when the player leaves the route. */
      function updateGuide() {
        if (!trip) return;
        const here = traveller.pos;
        const at = directions.progressOn(trip.route, here, trip.segment);
        trip.segment = at.segment;
        const left = trip.route.total - at.s;
        const end = trip.route.coords[trip.route.coords.length - 1];

        if (geo.distanceM([here.lng, here.lat], end) < 25 || left < 15) {
          const name = trip.name;
          const to = trip.to;
          endDirections(); // there: it stops
          void savePosition();
          if (detour && !detour.arrived && samePlace(to, detour.stop)) atDetourStop(name);
          else say(`You've arrived at ${name}.`, true);
          return;
        }

        const now = performance.now();
        const cap = (text: string) => text[0].toUpperCase() + text.slice(1);
        const tripLine = `To ${trip.name} · ${geo.formatDistance(left)} · ${travelTime(left)}`;

        // No road route (routing was unavailable): point the way, and try again now and then.
        if (trip.straight) {
          if (now - trip.plannedAt > 30_000) {
            trip.plannedAt = now;
            void planDirections(trip.to, trip.name, true);
          }
          const away = geo.distanceM([here.lng, here.lat], end);
          const arrow = Math.round(geo.compassFromHeading(geo.headingOf([here.lng, here.lat], end)) - camBearing);
          const guide: Guide = { arrow, step: cap(`${trip.name} is ${directions.roundedDistance(away)} that way`), trip: tripLine, back: replaced?.name ?? null };
          setHud((h) => (h.guide && h.guide.step === guide.step && h.guide.arrow === guide.arrow && h.guide.back === guide.back ? h : { ...h, guide }));
          return;
        }

        // Off the route for a few seconds: plan again from here.
        if (at.off > 35) {
          if (!trip.offSince) trip.offSince = now;
          else if (now - trip.offSince > 3000 && now - trip.plannedAt > 8000) {
            trip.plannedAt = now;
            say("You left the route, so the directions have been updated.");
            void planDirections(trip.to, trip.name, true);
            return;
          }
        } else trip.offSince = 0;

        const next = directions.nextManeuver(trip.turns, at.s);
        let step: string;
        let arrow = 0;
        if (at.off > 35) {
          step = "Head back to the blue line";
          arrow = Math.round(
            geo.compassFromHeading(geo.headingOf([here.lng, here.lat], [trip.route.coords[at.segment][0], trip.route.coords[at.segment][1]])) -
              camBearing,
          );
        } else if (next && next.s - at.s < left - 10) {
          if (!trip.streets.has(next.s)) {
            // The street name just after the turn: from our own roads when they're
            // loaded there (exact), otherwise from the map's labels.
            const after = geo.pointAt(trip.route, Math.min(trip.route.total, next.s + 15));
            const along = geo.headingOf([next.lng, next.lat], [after.lng, after.lat]);
            let street: string | null | undefined;
            const there = network ? roads.snapToNetwork(network, after, along) : null;
            if (network && there) {
              const p = roads.positionOf(network, there);
              if (geo.distanceM([p.lng, p.lat], [after.lng, after.lat]) < 8) street = roads.streetName(network, there);
            }
            trip.streets.set(next.s, street !== undefined ? street : streetAt(after, along));
          }
          const street = trip.streets.get(next.s);
          step = `In ${directions.roundedDistance(next.s - at.s)}, ${directions.turnWords(next.angle, next.keep)}${street ? ` onto ${street}` : ""}`;
          arrow = Math.round((-next.angle * 180) / Math.PI);
        } else {
          step = cap(`${trip.name} is ${directions.roundedDistance(left)} ahead`);
        }
        const guide: Guide = { arrow, step, trip: tripLine, back: replaced?.name ?? null };
        setHud((h) =>
          h.guide && h.guide.step === guide.step && h.guide.trip === guide.trip && h.guide.arrow === guide.arrow && h.guide.back === guide.back
            ? h
            : { ...h, guide },
        );
      }

      // ---- Saving position (the server rejects impossible moves) -----------
      let saved = { lng: startLng, lat: startLat };
      let saving = false;
      let saveAgain = false; // a forced save asked for while another was on its way
      let lastSave = 0;
      // Tell the server where the hunter starts (a new player has no saved spot until they
      // first move), so domes, rain and radar know where they are straight away.
      void supabase.rpc("save_position", { p_lng: startLng, p_lat: startLat, p_mode: startMode }).then(() => undefined);

      type SaveResult = {
        ok: boolean;
        lng: number;
        lat: number;
        reason?: string;
        mode?: Mode;
        /** Frozen by the Hourglass of Ages until then. */
        until?: string;
        fuel?: number | null;
        tyre?: number | null;
        engine?: number | null;
        energy?: number;
        fainted?: boolean;
        stopped?: "fuel" | "broken" | "flat" | null;
      };
      /** `force`: save even without having moved (e.g. to have the server confirm a faint). */
      async function savePosition(force = false) {
        if (saving) {
          // One already on its way: a forced save (a faint to confirm) goes straight after it, never dropped.
          if (force) saveAgain = true;
          return;
        }
        if (!force && geo.distanceM([saved.lng, saved.lat], [traveller.pos.lng, traveller.pos.lat]) < 5) return;
        saving = true;
        const sent = { ...traveller.pos };
        const { data, error } = await supabase.rpc("save_position", { p_lng: sent.lng, p_lat: sent.lat, p_mode: traveller.mode });
        saving = false;
        if (saveAgain && !disposed) {
          saveAgain = false;
          void savePosition(true);
          return;
        }
        if (disposed || error || !data) return;
        const result = data as SaveResult;
        saved = { lng: result.lng, lat: result.lat };
        if (result.ok) {
          onSaved(result);
          return;
        }
        if (traveller.phase === "fainted" && result.reason !== "fainted" && result.reason !== "hospital") {
          // Collapsed, but the save wasn't taken (moved too fast for it, say): the collapse still stands.
          void confirmCollapse();
          return;
        }
        // Go back to the last accepted spot. Far from here (the server moved the hunter: a trap sent them back, say):
        // a move like any other, so what the key check said here no longer holds.
        if (geo.distanceM([traveller.pos.lng, traveller.pos.lat], [saved.lng, saved.lat]) > 150) placeAt(saved.lng, saved.lat);
        traveller.pos = { ...saved };
        traveller.v = 0;
        if (result.reason === "vehicle" && result.mode) {
          // The server's record of what you're riding wins (e.g. a rental that ended while you were away).
          traveller.mode = result.mode;
          await refreshVehicles();
          say(result.mode === "walk" ? "Your rental has ended, so you're on foot again." : `You're on your ${VEHICLES[result.mode].name.toLowerCase()}.`, true);
        } else if (result.reason === "trip") {
          void resumeTrip();
          return;
        } else if (result.reason === "fainted") {
          faint();
          return;
        } else if (result.reason === "hospital") {
          void loadCondition();
          return;
        } else if (result.reason === "dome") {
          say("A Lockdown dome keeps you out of this key area. Attack it with other hunters at its edge to break it.", true);
        } else if (result.reason === "jailed") {
          void checkLaw(); // the cell, on screen
        } else if (result.reason === "frozen") {
          freeze(result.until ? Date.parse(result.until) : Date.now() + 10_000);
          say("⌛ The Hourglass of Ages holds you fast: you can't move until its sand runs out.", true);
        } else {
          say("Your position was corrected to the last valid spot.", true);
        }
        buildRoads();
      }

      const saveOnHide = () => {
        if (document.visibilityState === "hidden") void savePosition();
      };
      document.addEventListener("visibilitychange", saveOnHide);

      // ---- Vehicles: ride, rent or buy; fuel and food ----------------------
      type VehicleRow = {
        kind: VehicleKind;
        fuel: number;
        tyre: number;
        engine: number;
        broken_at: string | null;
        repair_ready_at: string | null;
        /**
         * Parked at the roadside at lng/lat (not in the pocket): out of fuel until a jerry can is poured in, or (a motorbike
         * or car with tyre 0) with a flat until it's changed.
         */
        stranded_at: string | null;
        lng: number;
        lat: number;
        in_use: boolean;
        light: boolean;
        helmet: boolean;
        registered: boolean;
        insured: boolean;
        /** A jack and spare: change a flat yourself (owner, 22 Oct 2026). */
        jack: boolean;
        /** A flat's wheel rolled to a vulcanizer: off the vehicle ('off'), patched and on the way back ('fixed'). */
        flat_wheel: "off" | "fixed" | null;
        /** The vulcanizer walking back with the player to change the flat (their name). */
        flat_helper: string | null;
        /** On a recovery truck (owner, 7 Nov 2026): back in the pocket at this time. */
        recovery_ready_at: string | null;
      };
      let owned: VehicleRow[] = [];
      let vehiclesLoaded = false; // owned is filled in (refreshVehicles)
      let licences = { rider: false, driver: false };
      let rental: { kind: VehicleKind; startedAt: number; rate: number } | null = null;
      let busy = false;

      const setBusy = (value: boolean) => {
        busy = value;
        setHud((h) => ({ ...h, busy: value }));
      };
      const vehicleName = (kind: VehicleKind) => VEHICLES[kind].name.toLowerCase();
      const ownInUse = () => owned.find((v) => v.in_use) ?? null;
      /** A motorbike or car with a flat (it stands at the roadside until the tyre is changed). */
      const isFlat = (v: VehicleRow) => v.kind !== "bicycle" && v.tyre <= 0;
      /** A motorbike or car that ran dry and stands at the roadside where it stopped (not one waiting only for a new tyre). */
      /** Left parked at the roadside, rideable (the police took them away): get back on beside it. */
      const isLeft = (v: VehicleRow) => !!v.stranded_at && !isFlat(v) && (v.kind === "bicycle" || v.fuel > 0);
      const leftVehicle = () => owned.find(isLeft) ?? null;
      let underArrest = false; // (checkLaw): no getting back on while the police have them
      const strandedVehicle = () => owned.find((v) => !!v.stranded_at && !isLeft(v) && !(isFlat(v) && v.fuel > 0)) ?? null;
      /** One standing at the roadside with a flat. */
      const flatVehicle = () => owned.find((v) => !!v.stranded_at && isFlat(v)) ?? null;
      const metresTo = (p: LngLat) => geo.distanceM([traveller.pos.lng, traveller.pos.lat], [p.lng, p.lat]);
      const meterText = () => {
        if (!rental) return null;
        const minutes = Math.max(1, Math.ceil((Date.now() - rental.startedAt) / 60_000));
        return `${minutes} min · ${minutes * rental.rate} coins`;
      };

      /** Reflect what the player is riding in the display (and push a bicycle with a flat at walking pace). */
      function showVehicle() {
        const kind = traveller.mode === "walk" ? null : (traveller.mode as VehicleKind);
        const mine = ownInUse();
        const fuel = mine && mine.kind !== "bicycle" ? mine.fuel : null;
        const tyre = mine && mine.kind === "bicycle" ? mine.tyre : null;
        const engine = mine && mine.kind !== "bicycle" ? mine.engine : null;
        // A flat tyre: pushing the bicycle at walking pace; soft tyres: a little slower.
        vehicleFactor = tyre === null ? 1 : tyre <= 0 ? movement.MODES.walk.kmh / movement.MODES.bicycle.kmh : tyre < 20 ? 0.85 : 1;
        // On the chip, every vehicle of yours shows its tyres, and a motorbike or car its engine, all the time like the
        // fuel (owner, 22 Dec 2026: "It says tyres worn out. but no maintance icon on the screen like the fuel icon")
        applySpeed();
        setHud((h) => ({
          ...h,
          mode: traveller.mode,
          vehicle: kind ? { kind, source: rental ? "rented" : "owned", fuel, tyre: mine ? mine.tyre : null, engine, meter: meterText() } : null,
        }));
      }

      // What holds the traveller back: soft or flat tyres, and rain (walkers and bikes).
      let vehicleFactor = 1;
      let weatherFactor = 1;
      let trafficSpeed = 1; // in a jam: cars crawl, motorbikes weave through (src/game/clock.ts)
      let darkFactor = 1; // your own bicycle after dark without a light (darkTick)
      let sandFactor = 1; // in someone's sandstorm (the Sandstorm Crown): half speed, whatever you ride
      // Swift Sandals (a relic, 20 Dec 2026): walking 1.5 times as fast until then (ms on this device's clock); ended 3 s
      // early here, as the server allows a little after (save_position)
      let sandalsUntil = 0;
      let sandalsOn = false;
      function applySpeed() {
        traveller.speedFactor =
          vehicleFactor *
          sandFactor *
          darkFactor *
          (traveller.mode === "walk" && sandalsOn ? 1.5 : 1) *
          (traveller.mode === "walk" || traveller.mode === "bicycle" ? weatherFactor : trafficSpeed);
      }
      let lastSandals = -Infinity;
      function sandalsTick(now: number) {
        if (now - lastSandals < 1000) return;
        lastSandals = now;
        const on = sandalsUntil - 3000 > Date.now();
        if (on === sandalsOn) return;
        sandalsOn = on;
        applySpeed();
        if (!on) say("👟 Your Swift Sandals have worn off: back to your usual pace.");
      }
      let sandsReady = false; // a Sands of Time readied for the next puzzle
      let owlReady = false; // an Owl Feather readied
      /** The aids readied from the bag, and the Sandals' time (after a reload too). */
      async function refreshAids() {
        const { data } = await supabase.rpc("my_aids");
        const a = data as { now: string; sandalsUntil: string | null; sands: boolean; owl: boolean } | null;
        if (!a || disposed) return;
        sandsReady = a.sands;
        owlReady = a.owl;
        sandalsUntil = a.sandalsUntil ? Date.now() + (Date.parse(a.sandalsUntil) - Date.parse(a.now)) : 0;
        lastSandals = -Infinity;
      }
      void refreshAids();
      // After dark, your own bicycle without a light: you crawl (you can't see the road). Rentals come with a light.
      let lastDark = -Infinity;
      function darkTick(now: number) {
        if (now - lastDark < 2000) return;
        lastDark = now;
        const bike = traveller.mode === "bicycle" && !rental ? ownInUse() : null;
        const blind = !!bike && !bike.light && isNight(Date.now(), traveller.pos.lng, traveller.pos.lat);
        const factor = blind ? 0.6 : 1;
        if (factor === darkFactor) return;
        darkFactor = factor;
        applySpeed();
        if (blind) say("It's dark and your bicycle has no light: you ride slowly, and the police may stop you. Buy a light in the vehicle panel.", true);
      }

      /** New fuel for the vehicle the player is on (a save, a refuel, a Jerry Can relic). */
      function onFuel(fuel: number) {
        const mine = ownInUse();
        if (!mine) return;
        mine.fuel = fuel;
        showVehicle();
      }

      // The pocket garage: your own vehicles go everywhere with you. Off one, it shrinks into your pocket;
      // taking it out, it grows back under you (like a gadget in Ready Player One).
      const POCKET_MS = 900;
      let pocketAnims: { kind: VehicleKind; out: boolean; start: number; entity: import("@/game/ThreeMapLayer").MapEntity | null }[] = [];
      function pocketAnim(kind: VehicleKind, out: boolean) {
        pocketAnims = pocketAnims.filter((a) => {
          if (a.kind !== kind) return true;
          if (a.entity) layer.remove(a.entity);
          return false;
        });
        const entity = out ? null : layer.add({ object: models.makeVehicleModel(kind), lng: traveller.pos.lng, lat: traveller.pos.lat, heading: traveller.heading });
        if (out) avatar.vehicles[kind].group.scale.setScalar(0.05);
        pocketAnims.push({ kind, out, start: performance.now(), entity });
      }
      function pocketTick(now: number) {
        if (!pocketAnims.length) return;
        pocketAnims = pocketAnims.filter((a) => {
          const k = Math.min(1, (now - a.start) / POCKET_MS);
          const ease = 1 - (1 - k) ** 3;
          if (a.out) avatar.vehicles[a.kind].group.scale.setScalar(Math.max(0.05, ease));
          else if (a.entity) {
            // Shrinking and spinning into the pocket, at the hunter's side.
            a.entity.scaleBy = Math.max(0.01, 1 - ease);
            a.entity.heading = traveller.heading + ease * Math.PI * 3;
            a.entity.lng = traveller.pos.lng;
            a.entity.lat = traveller.pos.lat;
          }
          if (k < 1) return true;
          if (a.entity) layer.remove(a.entity);
          if (a.out) avatar.vehicles[a.kind].group.scale.setScalar(1);
          return false;
        });
      }
      /** Another way to travel took over (a bus, train, plane, taxi, rental or the Carpet): your own vehicle is pocketed. */
      function pocketed() {
        if (traveller.mode === "walk" || rental) return;
        pocketAnim(traveller.mode as VehicleKind, false);
        traveller.mode = "walk";
        void refreshVehicles().then(afterModeChange);
      }

      async function refreshVehicles() {
        const [{ data: vehicles }, { data: rentals }, { data: papers }] = await Promise.all([
          supabase.from("player_vehicles").select("kind, fuel, tyre, engine, broken_at, repair_ready_at, stranded_at, lng, lat, in_use, light, helmet, registered, insured, jack, flat_wheel, flat_helper, recovery_ready_at").is("impounded_at", null), // (the pound's aren't yours to ride)
          supabase.from("vehicle_rentals").select("kind, started_at").is("ended_at", null),
          supabase.from("profiles").select("rider_licence, driver_licence").maybeSingle(),
        ]);
        if (disposed) return;
        owned = (vehicles ?? []) as VehicleRow[];
        vehiclesLoaded = true;
        const p = papers as { rider_licence: boolean; driver_licence: boolean } | null;
        licences = { rider: !!p?.rider_licence, driver: !!p?.driver_licence };
        const active = rentals?.[0] as { kind: VehicleKind; started_at: string } | undefined;
        rental = active ? { kind: active.kind, startedAt: new Date(active.started_at).getTime(), rate: VEHICLES[active.kind].ratePerMinute } : null;
        showVehicle();
        showParked();
        computeActions(); // (a vehicle left here, or gone: the buttons beside it)
      }

      // ---- Out of fuel: the vehicle stays parked at the roadside where it ran dry (owner, 19 Oct 2026) ----
      // On the map by the kerb (the right-hand side of the road), with a tag, until a jerry can is poured in.
      const parked = new Map<VehicleKind, { at: string; onRoad: boolean; entity: import("@/game/ThreeMapLayer").MapEntity }>();
      let lastParked = 0;
      function showParked() {
        const want = owned.filter((v) => v.stranded_at);
        for (const [kind, p] of parked) {
          const v = want.find((w) => w.kind === kind);
          if (!v || `${v.lng},${v.lat}` !== p.at || (!p.onRoad && network)) {
            layer.remove(p.entity);
            parked.delete(kind);
          }
        }
        for (const v of want) {
          if (parked.has(v.kind)) continue;
          const object = models.makeVehicleModel(v.kind);
          const tag = layer.billboard(models.makeNameplate(isFlat(v) ? "FLAT TYRE" : isLeft(v) ? "PARKED" : "NO FUEL", isLeft(v) ? "#2F6FEB" : "#B23A3A"));
          tag.position.y = v.kind === "car" ? 2.6 : 2.2;
          object.add(tag);
          let at = { lng: v.lng, lat: v.lat };
          let heading = 0;
          const near = network ? roads.snapToNetwork(network, at, 0) : null;
          const p = near && network ? roads.positionOf(network, near) : null;
          if (p && geo.distanceM([p.lng, p.lat], [v.lng, v.lat]) < 60) {
            // By the kerb on the right, facing along the road.
            const right = { e: -Math.cos(p.heading), n: -Math.sin(p.heading) };
            const off = (v.kind === "car" ? 2.2 : 1.6) * layer.enlargement(); // models are drawn enlarged: so is the kerb
            at = { lng: p.lng + (right.e * off) / (111320 * Math.cos((p.lat * Math.PI) / 180)), lat: p.lat + (right.n * off) / 110574 };
            heading = p.heading;
          }
          parked.set(v.kind, { at: `${v.lng},${v.lat}`, onRoad: !!p, entity: layer.add({ object, lng: at.lng, lat: at.lat, heading }) });
        }
      }
      function parkedTick(now: number) {
        if (now - lastParked < 2000) return;
        lastParked = now;
        if ([...parked.values()].some((p) => !p.onRoad) && network) showParked(); // placed before the roads had loaded
      }

      // While a vehicle stands at the roadside and the player is on foot, the way is always drawn (also after a reload): to
      // the nearest petrol station while the jerry can is empty, back to the vehicle once it has fuel. Ending the
      // directions or dismissing the advice turns it off for 5 minutes.
      let strandGuideOff = 0;
      let nextStrandGuide = 0;
      function strandGuideTick(now: number) {
        if (now < nextStrandGuide) return;
        nextStrandGuide = now + 3000;
        const f = flatVehicle();
        if (f) {
          if (trip || inWorld || ride || visit || now < strandGuideOff || busy || !onRoad) return;
          const away = metresTo(f);
          if (f.flat_helper || f.flat_wheel === "fixed") {
            if (away > 25) {
              nextStrandGuide = now + 20000;
              adviseFlatBack(f);
            }
          } else if ((f.flat_wheel === "off" || away > 25) && !spotHere(["tyres", "fuel"])) {
            // Rolling the wheel, or gone to fetch the vulcanizer (beside the vehicle the player is still choosing).
            nextStrandGuide = now + 20000;
            adviseVulcanizer(f);
          }
          return;
        }
        const s = strandedVehicle();
        if (!s) dropStrandGuide();
        if (s && metresTo(s) > STRAND_FAR_M) {
          adviseFarStranded(s);
          return;
        }
        if (!s || trip || inWorld || ride || visit || now < strandGuideOff || busy || !onRoad) return;
        if (fuelInHand()) {
          if (metresTo(s) <= 25) return; // there: pour it in
          nextStrandGuide = now + 20000; // one try every 20 s if no road route is found
          adviseCarryBack();
        } else if (!spotHere(["fuel"])) {
          nextStrandGuide = now + 20000;
          adviseFuelWalk(vehicleName(s.kind));
        }
      }
      // Where the player was going when the tank ran dry: set aside while they fetch fuel (kept across a reload), and
      // taken up again once the jerry can is poured in (owner, 19 Oct 2026: "my old route… is gone").
      const GOING_KEY = "loota:going-before-dry";
      let goingBeforeDry: { lng: number; lat: number; name: string } | null = null;
      try {
        goingBeforeDry = JSON.parse(localStorage.getItem(GOING_KEY) ?? "null") as typeof goingBeforeDry;
      } catch {
        goingBeforeDry = null;
      }
      function setGoing(to: typeof goingBeforeDry) {
        goingBeforeDry = to;
        try {
          if (to) localStorage.setItem(GOING_KEY, JSON.stringify(to));
          else localStorage.removeItem(GOING_KEY);
        } catch {
          // Private browsing: kept for this visit only.
        }
      }
      /** Back on the road after the jerry can: the journey's step, or the place the player was heading for. */
      function resumeGoing(): string | null {
        const to = goingBeforeDry;
        setGoing(null);
        endDirections();
        if (journey) {
          // The journey's current step, quietly (the pour message says where to).
          const leg = journey.journey.legs[journey.step];
          if (leg?.kind === "go") void planDirections({ lng: leg.to.lng, lat: leg.to.lat }, leg.to.name, true);
          showJourney();
          return journey.journey.place.name;
        }
        if (to) {
          void planDirections({ lng: to.lng, lat: to.lat }, to.name, true);
          return to.name;
        }
        return null;
      }

      /** The advice on the screen is about a vehicle at the roadside (not the low-fuel warning, which shares its key). */
      let strandAdvice = false;
      /**
       * Nothing left at the roadside (the jerry can poured in, or the vehicle sent for by the recovery truck: owner, 7 Nov
       * 2026, "I should not keep getting carry the fuel back once I have sent a recovery truck"): its advice goes, and the
       * way drawn to it or to a petrol station for it.
       */
      function dropStrandGuide() {
        if (!strandAdvice) return;
        strandAdvice = false;
        const place = advicePlace;
        clearAdvice("fuel");
        const same = (p: LngLat | null) => !!p && !!place && Math.abs(p.lng - place.lng) < 1e-6 && Math.abs(p.lat - place.lat) < 1e-6;
        // The way there, or the search for one still retrying ("Couldn't find the way by road… Trying again")
        if (trip ? same(trip.to) : same(planningTo)) endDirections();
        setGoing(null);
      }

      /**
       * A vehicle stranded far away (another city, another country): no jerry can is carried there, and no road route is
       * drawn (it never stopped trying across an ocean). The advice points to the recovery truck in Vehicles instead.
       */
      let farAdvised = "";
      function adviseFarStranded(v: VehicleRow) {
        const name = vehicleName(v.kind);
        const away = geo.formatDistance(metresTo(v));
        if (farAdvised === `${v.kind}:${v.lng},${v.lat}` && adviceKey === "fuel" && strandAdvice) return;
        farAdvised = `${v.kind}:${v.lng},${v.lat}`;
        if (trip ? same2(trip.to, v) : same2(planningTo, v)) endDirections();
        strandAdvice = true;
        adviceKey = "fuel";
        advicePlace = null;
        const text = `Your ${name} ran dry ${away} away: too far to carry fuel to. Send a recovery truck for it from Vehicles (🚚), or travel back to it.`;
        setHud((h) => ({ ...h, advice: { key: "fuel", title: `Your ${name} is far away`, text, where: `Your ${name} · ${away}`, place: null } }));
      }
      const same2 = (p: LngLat | null, v: VehicleRow) => !!p && Math.abs(p.lng - v.lng) < 1e-6 && Math.abs(p.lat - v.lat) < 1e-6;

      /** On foot from a dry tank: to the nearest petrol station, by road, with (or for) a jerry can. */
      function adviseFuelWalk(name: string, first = false) {
        void advise(
          "fuel",
          first ? "Out of fuel" : `Fuel for your ${name}`,
          `${first ? "Out of fuel! " : ""}Your ${name} is parked at the roadside. Walk to a petrol station ${
            keg ? "with your jerry can" : "(they sell jerry cans)"
          }, fill it, carry it back and pour it in: a jerry can takes the tank to ${KEG_CAPACITY}%.`,
          ["fuel"],
          Infinity,
          undefined,
          true,
        ).then(() => {
          if (adviceKey === "fuel") strandAdvice = true;
          if (advicePlace && adviceKey === "fuel" && !trip) void planDirections({ lng: advicePlace.lng, lat: advicePlace.lat }, advicePlace.name, true, false);
        });
      }

      /** After filling a jerry can (or with one already full): the way back to the vehicle at the roadside. */
      function adviseCarryBack() {
        const s = strandedVehicle();
        if (!s || !fuelInHand()) return;
        if (metresTo(s) > STRAND_FAR_M) return adviseFarStranded(s);
        const name = vehicleName(s.kind);
        const away = metresTo(s);
        strandAdvice = true;
        adviceKey = "fuel";
        advicePlace = { name: `your ${name}`, lng: s.lng, lat: s.lat };
        const text = `Carry the ${keg && keg.fuel > 0 ? "jerry can" : "Jerry Can relic"} back to your ${name}, ${geo.formatDistance(away)} away, and pour it in (the gold button there).`;
        setHud((h) => ({ ...h, advice: { key: "fuel", title: "Carry the fuel back", text, where: `Your ${name} · ${geo.formatDistance(away)}`, place: advicePlace } }));
        say(text, true);
        void planDirections({ lng: s.lng, lat: s.lat }, `your ${name}`, true, false);
      }

      /**
       * A flat, and nobody by the roadside to fix it (owner, 3 Nov 2026: "If you have flat, it is not right there you get
       * a vulcanizer. You find one… roll your tire to the vulcanizer, or you go to the vulcanizer, they come back with
       * you to fix it"). What to do next, from where things stand.
       */
      function flatHowTo(v: VehicleRow) {
        const name = vehicleName(v.kind);
        if (v.flat_helper) return `${v.flat_helper} is walking back with you to your ${name}: there, they change the tyre (🛞 Fix flat, ${FLAT_FIX_PRICE} coins).`;
        if (v.flat_wheel === "fixed") return `The wheel is patched: roll it back to your ${name} and put it on (🛞 Wheel on).`;
        if (v.flat_wheel === "off") return `Roll the wheel to a vulcanizer: they patch it for ${WHEEL_FIX_PRICE} coins, then you roll it back and put it on.`;
        return `Your ${name} has a flat and stands at the roadside. No vulcanizer by the road: find one. Take the wheel off and roll it there (🛞 Wheel off, ${WHEEL_FIX_PRICE} coins), or bring the vulcanizer back with you to change it (${FLAT_FIX_PRICE} coins).${
          v.jack ? " Or change it yourself with your jack and spare, free (🔧 Jack)." : ""
        }`;
      }
      /** On foot from a flat: to the nearest vulcanizer (or a petrol station's tyre man), by road. */
      function adviseVulcanizer(v: VehicleRow, first = false) {
        void advise("flat", first ? "Flat tyre" : "Find a vulcanizer", flatHowTo(v), ["tyres", "fuel"], Infinity, undefined, true).then(() => {
          if (advicePlace && adviceKey === "flat" && !trip) void planDirections({ lng: advicePlace.lng, lat: advicePlace.lat }, advicePlace.name, true, false);
        });
      }
      /** With the vulcanizer, or the patched wheel: back to the vehicle (`lead`: what just happened, said first). */
      function adviseFlatBack(v: VehicleRow, lead = "") {
        const name = vehicleName(v.kind);
        const away = metresTo(v);
        adviceKey = "flat";
        advicePlace = { name: `your ${name}`, lng: v.lng, lat: v.lat };
        const text = `${lead}${flatHowTo(v)} It's ${geo.formatDistance(away)} away.`;
        setHud((h) => ({ ...h, advice: { key: "flat", title: "Back to your " + name, text, where: `Your ${name} · ${geo.formatDistance(away)}`, place: advicePlace } }));
        say(text, true);
        void planDirections({ lng: v.lng, lat: v.lat }, `your ${name}`, true, false);
      }

      function afterModeChange() {
        buildRoads(); // cars keep off footpaths, bikes off steps
        if (trip) void planDirections(trip.to, trip.name, true); // and may need a different way there
      }

      /** Ride your own, rent, or buy. Resolves to "ok", or why not (the server's reason, "busy", "walk"…). */
      /** Whether a vehicle has this piece of gear or papers (licences are the player's). */
      function hasPaper(v: VehicleRow, id: AddonId) {
        if (id === "rider_licence") return licences.rider;
        if (id === "driver_licence") return licences.driver;
        return id === "light" ? v.light : id === "helmet" ? v.helmet : id === "registration" ? v.registered : id === "jack" ? v.jack : v.insured;
      }

      /**
       * Buy a vehicle's gear or a licence (buy_addon): in person, at a licensing office or a shop (owner, 22 Dec 2026:
       * "Getting these should not be automatic"; the server checks the player is there).
       */
      async function buyAddon(kind: VehicleKind, id: AddonId) {
        await savePosition(); // the server checks where the player is
        const { data } = await supabase.rpc("buy_addon", { p_addon: id, p_kind: kind });
        const r = data as { ok: boolean; reason?: string; price?: number; balance?: number; place?: string } | null;
        const name = ADDONS[kind].find((a) => a.id === id)?.name ?? id;
        const papers = ADDON_AT[id] === "office";
        if (r?.ok) {
          const balance = r.balance;
          if (balance != null) setHud((h) => ({ ...h, coins: balance }));
          say(
            id === "rider_licence" || id === "driver_licence"
              ? `🪪 Your ${name.toLowerCase()}, issued at ${r.place ?? "the licensing office"}: yours for any ${id === "rider_licence" ? "motorbike" : "car"}.`
              : `${papers ? "📄" : "🛍"} ${name} ${papers ? "done" : "bought"} for your ${vehicleName(kind)}${r.place ? ` at ${r.place}` : ""}.`,
          );
        } else if (r?.reason === "not_here") {
          const where = SHOP[ADDON_AT[id]];
          say(`The ${name.toLowerCase()} is got in person, at a ${where.name} ${where.icon}. Tap it in your bag for the way.`, true);
        } else {
          say(r?.reason === "coins" ? `Not enough coins for the ${name.toLowerCase()} (${r.price} coins).` : `Couldn't get the ${name.toLowerCase()} just now.`, true);
        }
        await refreshVehicles();
        lastDark = -Infinity; // a light changes riding after dark
      }

      /** What the player's own vehicles still need (licences counted once), by where it's got. */
      function stillNeeded(only?: VehicleKind) {
        const need: { kind: VehicleKind; id: AddonId; name: string; price: number; at: ShopKind }[] = [];
        for (const v of owned) {
          if (only && v.kind !== only) continue;
          for (const a of ADDONS[v.kind]) if (!hasPaper(v, a.id)) need.push({ kind: v.kind, id: a.id, name: a.name, price: a.price, at: ADDON_AT[a.id] });
        }
        return need;
      }

      /**
       * The licensing offices and shops around the hunter, brought in from the map the first time (once a square of
       * ~11 km a session, one at a time; only while something is still needed): then the counter opens on arrival.
       */
      const shopSquares = new Set<string>();
      let shopsAsking = false;
      async function shopsAround(force = false): Promise<void> {
        if (shopsAsking || (!force && !stillNeeded().length)) return;
        const at = { ...traveller.pos };
        const cell = `${Math.floor(at.lng / 0.1)}_${Math.floor(at.lat / 0.1)}`;
        if (shopSquares.has(cell)) return;
        shopsAsking = true;
        try {
          const res = await fetch(`/api/world/shops?kind=office&lng=${at.lng}&lat=${at.lat}`);
          if (res.ok) shopSquares.add(cell);
        } catch {
          // (asked again later)
        } finally {
          shopsAsking = false;
        }
        if (!disposed) void refreshSpots();
      }

      /** The way to the nearest licensing office or shop (brought in from the map if none is known here yet). */
      async function findShop(where: ShopKind) {
        const at = { ...traveller.pos };
        const shop = SHOP[where];
        say(`Looking for the nearest ${shop.name}…`);
        type Found = { name: string; lng: number; lat: number; metres: number };
        let place: Found | null = null;
        try {
          const res = await fetch(`/api/world/shops?kind=${where}&lng=${at.lng}&lat=${at.lat}`);
          if (res.ok) place = ((await res.json()) as { place: Found | null }).place;
          if (res.ok) shopSquares.add(`${Math.floor(at.lng / 0.1)}_${Math.floor(at.lat / 0.1)}`);
        } catch {
          // (none found this time)
        }
        if (disposed) return;
        void refreshSpots();
        const need = stillNeeded().filter((n) => n.at === where || (where === "store" && n.id === "jack"));
        const list = need.length ? ` for your ${[...new Set(need.map((n) => n.name.toLowerCase()))].join(", ")}` : "";
        if (!place) {
          say(`No ${shop.name} found near here. Try in a town: ${shop.sells} are got there.`, true);
          return;
        }
        adviceKey = "shop";
        advicePlace = { name: place.name, lng: place.lng, lat: place.lat };
        setHud((h) => ({
          ...h,
          advice: {
            key: "shop",
            title: `${shop.icon} To the ${shop.name}`,
            where: `${place.name} · ${geo.formatDistance(place.metres)}`,
            text: `${place.name} (${shop.sells})${list}: ${geo.formatDistance(place.metres)} away. Follow the blue line; at the door, the counter opens.`,
            place: advicePlace,
          },
        }));
        void planDirections({ lng: place.lng, lat: place.lat }, place.name, true, false);
      }

      async function chooseVehicle(kind: VehicleKind, how: "own" | "rent" | "buy"): Promise<string> {
        if (busy || traveller.phase !== "idle") return "busy";
        if (how === "rent") {
          if (kind === "car") {
            setTransitOpen(true); // cars come as taxis
            return "taxi";
          }
          // Rent only where the renter is waiting; until then, ask for one.
          const waiting = pickup && pickup.p.kind === kind;
          if (!waiting) {
            await requestBikePickup(kind);
            return "asked";
          }
          if (geo.distanceM([traveller.pos.lng, traveller.pos.lat], [pickup!.p.lng, pickup!.p.lat]) > PICKUP_AT_M) {
            say(`Walk to the renter at ${pickup!.p.name} first (the blue line).`, true);
            return "walk";
          }
        }
        setBusy(true);
        try {
          if (how === "buy") {
            await savePosition();
            const { data } = await supabase.rpc("buy_vehicle", { p_kind: kind });
            const bought = data as { ok: boolean; reason?: string; balance?: number } | null;
            if (!bought?.ok) {
              say(
                bought?.reason === "coins"
                  ? `You need ${VEHICLES[kind].price.toLocaleString("en-NG")} coins to buy a ${vehicleName(kind)}.`
                  : "Couldn't complete the purchase. Please try again.",
                true,
              );
              return bought?.reason ?? "error";
            }
            const balance = bought.balance;
            if (balance != null) setHud((h) => ({ ...h, coins: balance }));
            await refreshVehicles();
            // Sold alone (owner, 22 Dec 2026): its papers at a licensing office, its gear at a shop, in person.
            const need = stillNeeded(kind).filter((n) => !NOT_PAPERS.includes(n.id));
            const papers = need.filter((n) => n.at === "office").map((n) => n.name.toLowerCase());
            const gear = need.filter((n) => n.at === "store").map((n) => n.name.toLowerCase());
            const parts = [papers.length ? `your ${papers.join(", ")} at a licensing office 🏛` : "", gear.length ? `a ${gear.join(", ")} at a shop 🏪` : ""].filter(Boolean);
            if (parts.length) say(`Your ${vehicleName(kind)} is yours, on its own. Get ${parts.join(", and ")}: the police fine what's missing at checkpoints${kind === "bicycle" ? " after dark" : ""}. Your bag 🎒 shows the way.`, true);
            void shopsAround(true);
          }

          const wasLeft = how === "own" && owned.some((v) => v.kind === kind && isLeft(v)); // parked at the roadside, here
          const { data } = await supabase.rpc("start_vehicle", {
            p_kind: kind,
            p_lng: traveller.pos.lng,
            p_lat: traveller.pos.lat,
            p_rent: how === "rent",
          });
          const started = data as { ok: boolean; reason?: string; source?: "owned" | "rented"; balance?: number; lng?: number; lat?: number } | null;
          if (!started?.ok) {
            traveller.mode = "walk"; // the server put you on foot
            await refreshVehicles();
            if (started?.reason === "coins") say(`Not enough coins to rent a ${vehicleName(kind)}.`, true);
            else if (started?.reason === "flat") {
              const f = flatVehicle();
              if (f && metresTo(f) <= 25 && f.flat_wheel !== "off" && (f.flat_helper || f.jack || f.flat_wheel === "fixed")) void act(f.flat_wheel === "fixed" ? "wheel_on" : "flat"); // right beside it: change it now
              else say(f ? flatHowTo(f) : `Your ${vehicleName(kind)} has a flat.`, true);
            } else if (started?.reason === "stranded" && (started as { parked?: boolean }).parked) {
              const v = leftVehicle();
              say(`Your ${vehicleName(kind)} is parked at the roadside${v ? ` ${geo.formatDistance(metresTo(v))} away` : ""}, where the police took you. Walk back to it and get on${kind !== "bicycle" ? ", or send a recovery truck for it (🚚 in Vehicles)" : ""}.`, true);
            } else if (started?.reason === "stranded")
              say(
                (strandedVehicle()?.kind === kind && metresTo(strandedVehicle()!) > STRAND_FAR_M)
                  ? `Your ${vehicleName(kind)} is parked at the roadside ${geo.formatDistance(metresTo(strandedVehicle()!))} away, with an empty tank. Send a recovery truck for it (🚚 in Vehicles).`
                  : fuelInHand()
                  ? `Your ${vehicleName(kind)} is parked at the roadside with an empty tank. You have fuel with you: take it there and pour it in (🧭 in Vehicles shows the way).`
                  : `Your ${vehicleName(kind)} is parked at the roadside with an empty tank. Bring it fuel in a jerry can from a petrol station (⛽ in Vehicles shows the way).`,
                true,
              );
            else if (started?.reason === "fuel")
              say(`Your ${vehicleName(kind)}'s tank is empty. Any petrol station fills it while it's in your pocket, or pour in a jerry can.`, true);
            else if (started?.reason === "far_pickup") say("Walk to the renter first: they're waiting at the bus stop.", true);
            else if (started?.reason === "pickup") say(`Ask for a ${vehicleName(kind)} first (Rent in Vehicles): a renter brings one to a bus stop near you.`, true);
            else if (started?.reason === "taxi") say("Cars come as taxis: call one from Taxi, bus, train or plane.", true);
            else if (started?.reason === "broken") say(`Your ${vehicleName(kind)} has broken down. Call a mechanic (the gold 🔧 button, or in Vehicles): they come to you.`, true);
            else if (started?.reason === "repairing") say(`The mechanic is still working on your ${vehicleName(kind)}. Try again in a moment.`, true);
            else if (started?.reason === "impounded") say(`Your ${vehicleName(kind)} is in the pound (you were locked up for idling on a main road). Release it for ${(started as { fee?: number }).fee ?? 200} coins: the 🚓 Pound button.`, true);
            else if (started?.reason === "with_copy") say(`One of your Mirror copies has your ${vehicleName(kind)}. Become that copy to ride it.`, true);
            else if (started?.reason === "impound_gone") say(`Your ${vehicleName(kind)} was left in the pound for 7 days and is gone. Buy or rent another.`, true);
            else if (started?.reason === "recovering") say(`Your ${vehicleName(kind)} is still on the recovery truck: it's back in your pocket by ${new Date((started as { readyAt?: string }).readyAt ?? Date.now()).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })}.`, true);
            else say("Couldn't get on. Please try again.", true);
            afterModeChange();
            return started?.reason ?? "error";
          }

          if (traveller.mode !== "walk" && !rental && traveller.mode !== kind) pocketAnim(traveller.mode as VehicleKind, false); // swapping vehicles
          traveller.mode = kind;
          saved = { ...traveller.pos };
          if (started.source === "owned" && !wasLeft) pocketAnim(kind, true);
          if (started.source === "rented") {
            endPickup();
            endDirections();
          }
          const balance = started.balance;
          if (balance != null) setHud((h) => ({ ...h, coins: balance }));
          await refreshVehicles();
          afterModeChange();
          say(
            started.source === "rented"
              ? `You've rented a ${vehicleName(kind)}: ${VEHICLES[kind].ratePerMinute} coins a minute until you get off.`
              : wasLeft
                ? `You're back ${kind === "car" ? "in" : "on"} your ${vehicleName(kind)}.`
                : `Out of your pocket: you're ${kind === "car" ? "in" : "on"} your ${vehicleName(kind)}.`,
          );
          return "ok";
        } finally {
          setBusy(false);
        }
      }

      async function getOff() {
        if (busy || traveller.mode === "walk") return;
        setBusy(true);
        try {
          const kind = traveller.mode as VehicleKind;
          const wasRental = !!rental;
          const { data } = await supabase.rpc("stop_vehicle", { p_lng: traveller.pos.lng, p_lat: traveller.pos.lat });
          const stopped = data as { ok: boolean; charged: number; balance: number } | null;
          if (!stopped?.ok) {
            say("Couldn't get off. Please try again.", true);
            return;
          }
          if (!wasRental) pocketAnim(kind, false);
          traveller.mode = "walk";
          saved = { ...traveller.pos };
          setHud((h) => ({ ...h, coins: stopped.balance }));
          await refreshVehicles();
          afterModeChange();
          say(
            wasRental
              ? `Rental returned.${stopped.charged > 0 ? ` ${stopped.charged} more coins for the extra minutes.` : ""}`
              : `Your ${vehicleName(kind)} shrinks into your pocket. Take it out anywhere with the vehicle button.`,
          );
        } finally {
          setBusy(false);
        }
      }

      async function refuelHere(quiet = false): Promise<{ ok: true; cost: number; fuel: number } | { ok: false; reason: string; until?: string; by?: string }> {
        if (busy) return { ok: false, reason: "busy" };
        setBusy(true);
        try {
          const { data } = await supabase.rpc("refuel");
          const r = data as { ok: boolean; reason?: string; fuel?: number; cost?: number; balance?: number; until?: string; by?: string } | null;
          if (!r?.ok) {
            if (!quiet)
              say(
                r?.reason === "scarcity"
                  ? `No fuel for sale: ${r.by ?? "someone"}'s Drought Orb dried every pump. ${r.until ? `Again in about ${Math.max(1, Math.ceil((Date.parse(r.until) - Date.now()) / 60000))} min.` : ""}`
                  : r?.reason === "full" ? "Your tank is already full." : r?.reason === "coins" ? "Not enough coins for fuel." : "Couldn't refuel here.",
                true,
              );
            return { ok: false, reason: r?.reason ?? "error", until: r?.until, by: r?.by };
          }
          await refreshVehicles(); // the one ridden, or one in the pocket, was filled
          warned.fuel = 100;
          clearAdvice("fuel");
          const balance = r.balance;
          if (balance != null) setHud((h) => ({ ...h, coins: balance }));
          if (!quiet) say(`Filled up for ${r.cost} coins.`);
          return { ok: true, cost: r.cost ?? 0, fuel: r.fuel ?? 100 };
        } finally {
          setBusy(false);
          computeActions();
        }
      }

      /** Fill the jerry can at the petrol station (FuelScene): as far as the coins go, up to KEG_CAPACITY. */
      async function fillKegHere(): Promise<{ ok: true; cost: number; fuel: number } | { ok: false; reason: string; until?: string; by?: string }> {
        await savePosition(); // the server checks the player is at the station
        const { data } = await supabase.rpc("fill_keg");
        const r = data as { ok: boolean; reason?: string; fuel?: number; cost?: number; balance?: number; until?: string; by?: string } | null;
        if (disposed) return { ok: false, reason: "gone" };
        if (!r?.ok) return { ok: false, reason: r?.reason ?? "error", until: r?.until, by: r?.by };
        keg = { fuel: r.fuel ?? KEG_CAPACITY, usesLeft: keg?.usesLeft ?? 50 };
        showKeg();
        const balance = r.balance;
        if (balance != null) setHud((h) => ({ ...h, coins: balance }));
        computeActions();
        return { ok: true, cost: r.cost ?? 0, fuel: r.fuel ?? KEG_CAPACITY };
      }

      async function eatHere(place: string, quiet = false): Promise<{ ok: true; energy: number } | { ok: false; reason: string }> {
        if (busy) return { ok: false, reason: "busy" };
        setBusy(true);
        try {
          const { data } = await supabase.rpc("buy_meal");
          const r = data as { ok: boolean; reason?: string; energy?: number; now?: number; balance?: number } | null;
          if (!r?.ok) {
            if (!quiet) say(r?.reason === "not_here" ? "Meals are sold at places to eat." : `A meal costs ${MEAL_PRICE} coins. Rest at a chill spot for free instead.`, true);
            return { ok: false, reason: r?.reason ?? "error" };
          }
          traveller.energy = r.now ?? Math.min(100, traveller.energy + (r.energy ?? MEAL_ENERGY));
          const balance = r.balance;
          if (balance != null) setHud((h) => ({ ...h, coins: balance }));
          if (!quiet) say(`You ate at ${place}: +${r.energy ?? MEAL_ENERGY} energy.`);
          return { ok: true, energy: r.energy ?? MEAL_ENERGY };
        } finally {
          setBusy(false);
          computeActions();
        }
      }


      /**
       * The street the hunter is on, from the map's own street names. The hunter
       * walks on road centre lines, which street names share, so only a name
       * within 10 m can be theirs; one running the way the hunter's road does wins
       * (so a cross street at a junction doesn't).
       */
      function scanStreet() {
        // Our own roads know their names; with the drawing tiles, look the name up nearby.
        const own = network && onRoad ? roads.streetName(network, onRoad) : undefined;
        let street =
          own !== undefined ? own : streetAt(traveller.pos, network && onRoad ? roads.positionOf(network, onRoad).heading : traveller.heading);
        // Many smaller streets have no name in OpenStreetMap yet.
        if (!street && onRoad) street = "Unnamed road";
        setHud((h) => (h.street === street ? h : { ...h, street }));
      }

      /** The name of the street at a spot, for a road running along `along` (a scene heading). */
      function streetAt(pos: LngLat, along: number): string | null {
        const k = Math.cos((pos.lat * Math.PI) / 180);
        const toLocal = ([lng, lat]: number[]) => [(lng - pos.lng) * 111320 * k, (lat - pos.lat) * 110574];
        let street: string | null = null;
        let best = 10;
        for (const f of map.querySourceFeatures("openmaptiles", { sourceLayer: "transportation_name" })) {
          const name = f.properties?.name;
          if (!name) continue;
          const g = f.geometry;
          const lines = g.type === "LineString" ? [g.coordinates] : g.type === "MultiLineString" ? g.coordinates : [];
          for (const line of lines) {
            for (let i = 1; i < line.length; i++) {
              const [ax, ay] = toLocal(line[i - 1]);
              const [bx, by] = toLocal(line[i]);
              if (Math.min(Math.abs(ax), Math.abs(bx)) > 300 && Math.min(Math.abs(ay), Math.abs(by)) > 300) continue;
              const dx = bx - ax;
              const dy = by - ay;
              const t = Math.max(0, Math.min(1, -(ax * dx + ay * dy) / (dx * dx + dy * dy || 1e-9)));
              const d = Math.hypot(ax + dx * t, ay + dy * t);
              if (d > 10) continue;
              // Up to 15 m extra for a street at right angles to the hunter's road.
              const off = Math.abs(Math.atan2(Math.sin(Math.atan2(dx, -dy) - along), Math.cos(Math.atan2(dx, -dy) - along)));
              const score = d + (15 * Math.min(off, Math.PI - off)) / (Math.PI / 2);
              if (score < best) {
                best = score;
                street = String(name);
              }
            }
          }
        }
        return street;
      }

      /** Petrol stations and places to eat within reach, from the map's own points of interest. */
      void refreshVehicles();

      // ---- Things to find while roaming ------------------------------------
      type ItemOnMap = { item: WorldItem; entity: import("@/game/ThreeMapLayer").MapEntity; model: import("@/game/models3d").ItemModel };
      type PickupResult =
        | { ok: false; reason: "gone" | "far" | "position"; lng?: number; lat?: number }
        | { ok: true; kind: "coins" | "cache"; coins: number; balance: number; freeRoam?: boolean } // half, outside a hunt
        | { ok: true; kind: "relic"; relic: RelicId }
        | { ok: true; kind: "intel"; lead: { lng: number; lat: number } | null };

      const onMap = new Map<string, ItemOnMap>();
      const leadMarkers = new Map<string, { lng: number; lat: number }>(); // open leads (shown in the lamp, not on the map)
      let lampStale = false; // the lamp should look again (a whisper found, or proved a lie)
      const picking = new Set<string>();
      const retryAfter = new Map<string, number>();
      let lastSync = 0;
      let syncedAt: LngLat | null = null;
      let syncing = false;

      const removeItem = (id: string) => {
        const entry = onMap.get(id);
        if (entry) layer.remove(entry.entity);
        onMap.delete(id);
      };
      const addLead = (id: string, lng: number, lat: number) => {
        if (!leadMarkers.has(id)) leadMarkers.set(id, { lng, lat });
      };
      const showLeadCount = () => setHud((h) => ({ ...h, leads: leadMarkers.size }));
      const compassWord = (deg: number) =>
        ["north", "north-east", "east", "south-east", "south", "south-west", "west", "north-west"][Math.round((((deg % 360) + 360) % 360) / 45) % 8];

      /** Fetch what's around the player (the server stocks empty squares on the way). */
      async function syncWorld() {
        if (syncing) return;
        syncing = true;
        try {
          await savePosition(); // the server looks around where it last saw the player
          const res = await fetch("/api/world/nearby", { method: "POST" });
          if (!res.ok || disposed) return;
          const data = (await res.json()) as { items: WorldItem[]; leads: Lead[]; decoysFound: number };
          syncedAt = { ...traveller.pos };

          const visible = new Set(data.items.map((i) => i.id));
          for (const item of data.items) {
            if (onMap.has(item.id)) continue;
            const model = models.makeItemModel(item.kind, item.relic ? RELICS[item.relic].colour : undefined);
            const entity = layer.add({ object: model.group, lng: item.lng, lat: item.lat, scaleBy: item.relic === "lockdown_orb" ? 3.5 : 1.7 });
            onMap.set(item.id, { item, entity, model });
          }
          for (const id of [...onMap.keys()]) if (!visible.has(id) && !picking.has(id)) removeItem(id);

          // The server's list of open leads is the truth (it includes ones just found).
          leadMarkers.clear();
          for (const lead of data.leads) addLead(lead.id, lead.lng, lead.lat);
          showLeadCount();
          if (data.decoysFound > 0) {
            say("Nothing here. The whisper was a lie.", true);
            lampStale = true;
          }
        } catch {
          // Offline or the server is busy: try again on the next sync.
        } finally {
          syncing = false;
        }
      }

      async function pickUp(id: string) {
        const entry = onMap.get(id);
        if (!entry) return;
        picking.add(id);
        const { data, error } = await supabase.rpc("pickup_item", {
          p_item: id,
          p_lng: traveller.pos.lng,
          p_lat: traveller.pos.lat,
          p_mode: traveller.mode,
        });
        picking.delete(id);
        if (disposed) return;
        if (error || !data) {
          retryAfter.set(id, performance.now() + 3000);
          return;
        }
        const result = data as PickupResult;
        if (!result.ok) {
          if (result.reason === "gone") removeItem(id);
          else retryAfter.set(id, performance.now() + 3000);
          return;
        }

        removeItem(id);
        saved = { ...traveller.pos }; // a pickup also saves the player's position
        // An intel lead that pointed here is done.
        for (const [leadId, marker] of [...leadMarkers]) {
          if (geo.distanceM([marker.lng, marker.lat], [entry.item.lng, entry.item.lat]) < 5) leadMarkers.delete(leadId);
        }
        showLeadCount();

        if (result.kind === "coins" || result.kind === "cache") {
          const balance = result.balance;
          setHud((h) => ({ ...h, coins: balance }));
          const half = result.freeRoam ? " (free roam: half, full in a hunt)" : "";
          say(result.kind === "cache" ? `You found a hidden coin cache! +${result.coins} coins${half}.` : `+${result.coins} coins${half}`);
          cue("coin");
        } else if (result.kind === "relic") {
          const relic = RELICS[result.relic];
          setHud((h) => ({ ...h, relics: h.relics + 1 }));
          say(`You found a ${relic.name}! ${relic.effect} ${RELIC_KEEPS}`, true);
        } else if (result.kind === "intel" && result.lead) {
          const { lng, lat } = result.lead;
          addLead(`new:${id}`, lng, lat);
          showLeadCount();
          const metres = geo.distanceM([traveller.pos.lng, traveller.pos.lat], [lng, lat]);
          const direction = compassWord(geo.compassFromHeading(geo.headingOf([traveller.pos.lng, traveller.pos.lat], [lng, lat])));
          say(`Intel scroll: a whisper about something hidden ${geo.formatDistance(metres)} ${direction}. It's in your lamp.`, true);
          lampStale = true;
        } else {
          say("This intel scroll is blank.");
        }
      }

      // Relics count for the bag button (relics with uses left); a Jerry Can relic and tyre kits, for the buttons here.
      let jerryRelicId: string | null = null;
      let fastPassRelicId: string | null = null; // one to use while waiting at a stop (the trip banner's button)
      let tyreKits = 0;
      const relicHeld = new Map<RelicId, string>(); // relics in the bag: one of each kind (the soonest to expire), for the relic tip
      function countRelics() {
        void supabase
          .from("player_relics")
          .select("id, relic, expires_at")
          .gt("charges", 0)
          .then(({ data }) => {
            if (disposed || !data) return;
            const now = Date.now();
            const live = data.filter((r) => new Date(r.expires_at).getTime() > now);
            relicHeld.clear();
            for (const r of [...live].sort((a, b) => Date.parse(a.expires_at) - Date.parse(b.expires_at))) {
              if (!relicHeld.has(r.relic as RelicId)) relicHeld.set(r.relic as RelicId, r.id);
            }
            jerryRelicId = live.find((r) => r.relic === "jerry_can")?.id ?? null;
            fastPassRelicId = live.find((r) => r.relic === "fast_pass")?.id ?? null;
            setHud((h) => ({ ...h, relics: live.length }));
            computeActions();
          });
        // The Wonders in the bag too (owner, 23 Dec 2026: "we have wonders there too, user can forget")
        void supabase
          .from("player_wonders")
          .select("expires_at")
          .is("used_at", null)
          .then(({ data }) => {
            if (disposed || !data) return;
            const now = Date.now();
            const held = data.filter((w) => new Date(w.expires_at).getTime() > now).length;
            setHud((h) => (h.wondersHeld === held ? h : { ...h, wondersHeld: held }));
          });
        void supabase
          .from("player_items")
          .select("item, qty")
          .then(({ data }) => {
            if (disposed || !data) return;
            tyreKits = data.find((i) => i.item === "tyre_kit")?.qty ?? 0;
            setHud((h) => (h.tyreKits === tyreKits ? h : { ...h, tyreKits }));
            computeActions();
          });
      }
      /** Fuel to carry to a vehicle at the roadside: a jerry can with fuel in it, or a Jerry Can relic. */
      const fuelInHand = () => (!!keg && keg.fuel > 0) || !!jerryRelicId;
      async function applyItem(item: "tyre_kit"): Promise<string> {
        const { data } = await supabase.rpc("use_item", { p_item: item });
        const r = data as { ok: boolean; reason?: string; flat?: boolean; left?: number } | null;
        if (disposed) return "";
        countRelics();
        if (!r?.ok)
          return r?.reason === "full" ? "Your tyres are fine: keep the kit for a flat." : r?.reason === "no_vehicle" ? "The tyre kit is for your bicycle." : "No tyre kit left.";
        await refreshVehicles();
        warned.tyre = 100;
        clearAdvice("tyre");
        return r.flat ? "Flat patched and pumped with your tyre kit: good as new." : "Tyres pumped with your tyre kit.";
      }
      countRelics();

      // ---- Player actions --------------------------------------------------
      actions.current = {
        vehicles: () =>
          owned.map((v) => ({
            kind: v.kind,
            fuel: v.fuel,
            inUse: v.in_use,
            state: v.recovery_ready_at && Date.parse(v.recovery_ready_at) > Date.now()
              ? "recovering"
              : v.stranded_at
              ? isFlat(v)
                ? "flat"
                : isLeft(v)
                  ? "parked"
                  : "stranded"
              : v.broken_at
                ? v.repair_ready_at
                  ? "repairing"
                  : "broken"
                : v.kind !== "bicycle" && v.fuel <= 0
                  ? "empty"
                  : "ready",
            away: v.stranded_at ? Math.round(metresTo(v)) : null,
            carrying: v.stranded_at && v.fuel <= 0 ? (keg && keg.fuel > 0 ? "can" : jerryRelicId ? "relic" : null) : null,
            flat: v.stranded_at && isFlat(v) ? { wheel: v.flat_wheel, helper: v.flat_helper, jack: v.jack } : null,
            readyAt: v.recovery_ready_at,
            papers: ADDONS[v.kind].map((a) => ({ ...a, have: hasPaper(v, a.id) })),
          })),
        ride: (kind, how) => void chooseVehicle(kind, how),
        buyAddon: (kind, id) => buyAddon(kind, id),
        findShop: (where) => void findShop(where),
        findRepairShop: (kind) => void findRepairShop(kind, true),
        recover: async (kind) => {
          if (busy) return;
          setBusy(true);
          try {
            const { data, error } = await supabase.rpc("recover_vehicle", { p_kind: kind });
            const r = data as { ok: boolean; reason?: string; fee?: number; minutes?: number; km?: number; readyAt?: string; balance?: number } | null;
            if (error || !r) say("Couldn't reach the recovery service. Please try again.", true);
            else if (r.ok) {
              if (r.balance != null) setHud((h) => ({ ...h, coins: Number(r.balance) }));
              const at = new Date(r.readyAt!).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
              say(`🚚 A recovery truck is on its way to your ${vehicleName(kind)}, ${r.km?.toLocaleString()} km away (${r.fee} coins). It's back in your pocket at ${at}, tyre fixed and with a little fuel.`);
            } else if (r.reason === "coins") say(`The recovery truck costs ${r.fee} coins: not enough coins yet.`, true);
            else if (r.reason === "near") say(`Your ${vehicleName(kind)} is close: walk to it (🧭 in Vehicles shows the way).`, true);
            else if (r.reason === "already") say(`Your ${vehicleName(kind)} is already on a recovery truck.`, true);
            else say("Couldn't send for it. Please try again.", true);
            await refreshVehicles();
            if (!strandedVehicle()) dropStrandGuide();
          } finally {
            setBusy(false);
          }
        },
        recheckKey: () => movedFar(),
        wayToParked: (kind) => {
          const v = owned.find((o) => o.kind === kind && o.stranded_at);
          if (!v) return;
          const name = vehicleName(kind);
          if (metresTo(v) <= 25) {
            // Already beside it: see to it right here (owner, 3 Nov 2026: "The way to it. I clicked yet nothing happened").
            computeActions();
            if (isFlat(v)) {
              if (v.flat_wheel === "off") adviseVulcanizer(v); // the wheel is off: a vulcanizer is where it goes
              else void act(v.flat_helper ? "flat" : v.flat_wheel === "fixed" ? "wheel_on" : v.jack ? "flat" : "wheel_off");
            }
            else if (v.fuel > 0 || v.kind === "bicycle") void chooseVehicle(v.kind, "own"); // parked here: back on
            else if (keg && keg.fuel > 0) void act("pour_keg");
            else if (jerryRelicId) void act("jerry_relic");
            else adviseFuelWalk(name);
            return;
          }
          // Dry, with no fuel to bring it: the petrol station first, not the vehicle. A flat with no one and nothing
          // to bring back yet: a vulcanizer first.
          if (!isFlat(v) && v.fuel <= 0 && !fuelInHand()) adviseFuelWalk(name);
          else if (isFlat(v) && !v.flat_helper && v.flat_wheel !== "fixed") adviseVulcanizer(v);
          else void planDirections({ lng: v.lng, lat: v.lat }, `your ${name}`);
        },
        enterShop: (job) => openShopScene(job),
        enterTicket: () => enterTicket(),
        openVault: (chamber) => openVault(chamber),
        openQuizPlace: (kind, name, host) => openQuizPlace(kind, name, host),
        leaveShop: () => closePlace(),
        sceneMoment: (m) => sceneMoment(m),
        getOff: () => void getOff(),
        getOut: () => void getOut(),
        payBail: () => void payBail(),
        eyeStep: (by) => eyeStep(by),
        chaseHide: () => chaseHide(),
        chaseToHide: () => chaseToHide(),
        releaseVehicle: (id) => void releaseVehicle(id),
        notStuck: () => offerWayOut(false),
        refuel: () => void refuelHere(),
        eat() {
          void act("eat");
        },
        useRelic: (id) => useRelic(id),
        takeRelicTip: () => void takeRelicTip(),
        skipRelicTip: () => skipRelicTip(),
        useItem: (item) => applyItem(item),
        useWonder: (id, to) => useWonder(id, to),
        recount: () => countRelics(),
        attackDome: () => void attackDome(),
        toggleDrive: () => toggleDrive(),
        endHold: () => {
          sceneHold = false;
          computeActions();
        },
        springTrap: () => void springTrap(),
        dizzy(seconds) {
          stuckUntil = performance.now() + seconds * 1000;
          traveller.v = 0;
          setDizzyUntil(Date.now() + seconds * 1000);
          window.setTimeout(() => setDizzyUntil(null), seconds * 1000);
        },
        turn(dir) {
          // Standing on a junction, or pressed just after going through one: take the turn there.
          if (network && onRoad) {
            const turned =
              roads.turnHere(network, onRoad, dir) ??
              (justPassed && justPassed.metresSince < 30 ? roads.turnAtPassed(network, justPassed, dir) : null);
            if (turned) {
              onRoad = turned;
              justPassed = null;
              setTurn(0);
              return;
            }
          }
          setTurn(pendingTurn === dir ? 0 : dir); // pressing the same way again cancels
        },
        turnAround() {
          if (!onRoad) return false;
          if (network && roads.isOneWay(network, onRoad)) {
            say("This is a one-way street: you can't turn round here. Take the next turn instead.", true);
            return false;
          }
          onRoad = roads.reverse(onRoad);
          justPassed = null;
          setTurn(0);
          return true;
        },
        endDirections: () => {
          // Ending the way to a spot tapped on the map by mistake: back to the way it replaced.
          if (trip?.name === "the marked spot" && replaced) {
            const back = replaced;
            say(`Back on your way to ${back.name}.`);
            void planDirections(back.to, back.name, true);
            return;
          }
          endDirections();
          strandGuideOff = performance.now() + 300_000; // the player chose to go their own way
        },
        routeBack: () => {
          if (!replaced) return;
          const back = replaced;
          say(`Back on your way to ${back.name}.`);
          void planDirections(back.to, back.name, true);
        },
        journeyWay: () => journeyWay(),
        follow() {
          lookOffset = 0;
        },
        where: () => ({ ...traveller.pos }),
        cancelTrip: () => void cancelTrip(),
        fastPass: () => {
          if (fastPassRelicId) void spendRelic(fastPassRelicId).then((said) => say(said));
        },
        rushAnswer: (choice) => rushAnswer(choice),
        act: (id) => void act(id),
        followAdvice: () => {
          const place = advicePlace;
          if (!place) return;
          if (adviceKey === "resume") {
            resumeDetour();
            return;
          }
          // A stop on the way: remember where the hunter was going, to take it up again after (owner, 7 Nov 2026).
          const back = trip && !samePlace(trip.to, place) ? { to: trip.to, name: trip.name } : (detour?.back ?? null);
          void planDirections({ lng: place.lng, lat: place.lat }, place.name);
          detour = back || journey ? { stop: { lng: place.lng, lat: place.lat }, back, arrived: false } : null;
          if (back) replaced = back; // the directions card's "↩ Back to", on the way to the stop too
        },
        pickupAction: () => void pickupAction(),
        cancelPickup: () => void cancelPickup(),
        dismissAdvice: () => {
          if (adviceKey === "fuel" || adviceKey === "flat") strandGuideOff = performance.now() + 300_000;
          if (adviceKey === "resume") detour = null;
          advicePlace = null;
          setHud((h) => ({ ...h, advice: null }));
        },
        goTo(place) {
          if (mirrorOffer({ lng: place.lng, lat: place.lat }, place.name, () => void routeTo(place))) return; // a Mirror: who goes?
          void routeTo(place);
        },
        chooseJourney: (j) => {
          setJourneyPlan(null);
          startJourney(j);
        },
        roadOnly: (place) => {
          setJourneyPlan(null);
          void planDirections({ lng: place.lng, lat: place.lat }, place.name);
        },
        boardJourney: () => void boardJourney(),
        endJourney: () => endJourney(),
      };

      // ---- Hunts: searching where you stand, trials and being thrown out ----
      let frozen = false; // standing still during a Key Trial
      let huntHold = false; // standing still until the riddle's place is named (the riddle clock)
      let stuckUntil = 0; // held by a trap (quicksand, a dart wall), performance.now() time

      /** Put the hunter at a spot the server has already recorded (e.g. thrown 2 km after a failed trial). */
      // Moved far in one go (thrown 2 km, a trap, back where you set off): what the key check last said no longer
      // holds (owner, 1 Nov 2026: "Go inside" stayed after being thrown 2 km). Set by the key check below.
      let movedFar = () => {};
      function placeAt(lng: number, lat: number) {
        const far = geo.distanceM([traveller.pos.lng, traveller.pos.lat], [lng, lat]) > 150;
        traveller.pos = { lng, lat };
        traveller.v = 0;
        saved = { lng, lat };
        setTurn(0);
        network = null; // rebuilt around the new spot once its map tiles load
        onRoad = null;
        lastNetworkCheck = 0;
        actions.current?.follow();
        if (far) movedFar();
      }

      huntActions.current = {
        pointer(lng, lat) {
          const here: [number, number] = [traveller.pos.lng, traveller.pos.lat];
          return {
            bearing: Math.round(geo.compassFromHeading(geo.headingOf(here, [lng, lat])) - map.getBearing()),
            metres: Math.round(geo.distanceM(here, [lng, lat])),
          };
        },
        async search(hunt) {
          traveller.v = 0;
          const { data, error } = await supabase.rpc("search_here", {
            p_hunt: hunt,
            p_lng: traveller.pos.lng,
            p_lat: traveller.pos.lat,
            p_mode: traveller.mode,
          });
          if (disposed || error || !data) return null;
          const result = data as SearchResult;
          if (result.ok) saved = { ...traveller.pos }; // searching also saved the position
          else if (result.reason === "position" || result.reason === "thrown") placeAt(result.lng, result.lat);
          return result;
        },
        placeAt,
        setFrozen(value) {
          frozen = value;
          if (value) traveller.v = 0;
        },
        setHold(value) {
          huntHold = value;
          if (value) traveller.v = 0;
        },
        goTo: (place) => actions.current?.goTo(place),
        lawNow: () => void checkLaw(),
        where: () => ({ ...traveller.pos }),
        say,
      };

      // Look around: drag sideways to turn the view around the hunter, up or
      // down to tilt it. Moving off brings the view
      // back behind the hunter. A short tap gives directions to that spot.
      //
      // On touch screens the lower part of the screen steers instead: press and
      // hold to walk, swipe left or right to turn, swipe down to turn back. And a
      // sideways swipe anywhere on the map turns too (owner, 26 Oct 2026: "On
      // mobile we should be able to swipe left and right to make turns"); up or
      // down in the upper part still tilts the view.
      const pointers = new Set<number>();
      let drag: { x: number; y: number; offset: number; pitch: number; moved: boolean; touch: boolean; swipe: "turn" | "tilt" | null } | null = null;
      let steer: { id: number; x: number; y: number; turned: boolean; back: boolean; timer: number } | null = null;
      const stopSteering = () => {
        if (steer) window.clearTimeout(steer.timer);
        steer = null;
      };
      const lookStart = (e: PointerEvent) => {
        pointers.add(e.pointerId);
        if (pointers.size > 1 || e.button !== 0) {
          drag = null;
          dragging = false;
          stopSteering(); // two fingers: not a steer or a look
          return;
        }
        drag = { x: e.clientX, y: e.clientY, offset: lookOffset, pitch: map.getPitch(), moved: false, touch: e.pointerType === "touch", swipe: null };
      };
      const lookMove = (e: PointerEvent) => {
        if (steer && e.pointerId === steer.id) {
          const dx = e.clientX - steer.x;
          const dy = e.clientY - steer.y;
          if (!steer.turned && Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy)) {
            steer.turned = true;
            actions.current?.turn(dx > 0 ? 1 : -1);
          } else if (!steer.back && dy > 60 && dy > Math.abs(dx)) {
            steer.back = true;
            if (actions.current?.turnAround() === false) {
              // Not allowed (one-way street in a vehicle): don't carry on forward either.
              window.clearTimeout(steer.timer);
            }
          }
          return;
        }
        if (!drag || !pointers.has(e.pointerId)) return;
        const dx = e.clientX - drag.x;
        const dy = e.clientY - drag.y;
        if (!drag.moved && Math.hypot(dx, dy) < 5) return;
        drag.moved = true;
        dragging = true;
        lookOffset = drag.offset - dx * 0.3;
        map.setPitch(Math.max(25, Math.min(70, drag.pitch - dy * 0.2)));
      };
      let lookedAt = 0; // when the last drag or steering touch ended: the map reports it as a tap too
      const lookEnd = (e: PointerEvent) => {
        pointers.delete(e.pointerId);
        if (steer && e.pointerId === steer.id) {
          stopSteering();
          lookedAt = performance.now(); // steering touches never set a destination
        }
        if (pointers.size) return;
        if (drag?.moved) lookedAt = performance.now();
        drag = null;
        dragging = false;
      };
      const lookArea = map.getCanvasContainer();
      lookArea.style.touchAction = "none"; // swipes steer and look around; the browser must not scroll or cancel them
      lookArea.addEventListener("pointerdown", lookStart);
      window.addEventListener("pointermove", lookMove);
      window.addEventListener("pointerup", lookEnd);
      window.addEventListener("pointercancel", lookEnd);
      // ---- The Mirror of Many (owner, 22 Dec 2026: "2 copies plus yourself making 3… only you can give them direction") --
      // The server walks each copy along the way it was sent (mirror_send) at the full pace of how it travels, spending the
      // hunter's energy and its vehicle's fuel as it goes, resting when tired and buying fuel from the hunter's coins
      // (owner: "make the copy smart… resting, fueling, which comes from your coin"; mirror_settle). This draws
      // them where it has them (copyAt: the server's own sums), tells the hunters around each copy where it is (to them it's
      // the hunter: hunters_near has the copies too), and swaps the hunter into one (mirror_become). Road stops never meet
      // a copy: they're this phone's, for the body it controls. When the Mirror breaks with the bodies apart, the hunter
      // picks the one that stays (mirror_keep). A copy can ride too (owner, 22 Dec 2026): a bus or a train across town, a
      // flight to another state or country: on the road to the stop, wait (the fare from the hunter's coins), ride, walk on
      // (mirror_trips, mirror_send_trip).
      let mirror: { state: MirrorState; untilMs: number } | null = null; // untilMs: by the server's clock
      let mirrorAt = 0;
      let mirrorAsking = false;
      /** A place entered while the Mirror lasts: who goes there (owner: "to call the mirror, it has to be a location entered that you are sending them too"). */
      let mirrorAsk: { to: LngLat; name: string; go: () => void; picked: 1 | 2 | null; metres: number | null; finding: boolean; trips: MirrorTrip[] } | null = null;
      let mirrorList = false; // the copies' window, from the chip
      let mirrorBusy = false;
      let mirrorEnding = false; // the end's question is up (or answered)
      let endChoices: { n: 1 | 2; metres: number }[] | null = null;
      let mirrorViewAt = 0;
      let copyAnnounceAt = 0;
      const copyBodies = new Map<number, { entity: import("@/game/ThreeMapLayer").MapEntity; avatar: ReturnType<typeof models.buildAvatar>; road?: { plate: import("three").Object3D; text: string; at: number }; ride?: { kind: RideKind; entity: import("@/game/ThreeMapLayer").MapEntity; body: import("three").Object3D | null } }>();
      /** Live channels of areas a copy is in that the hunter's own nine don't cover (only sent on). */
      const copyChannels = new Map<string, import("@supabase/supabase-js").RealtimeChannel>();
      type MirrorSwap = { ok: boolean; reason?: string; lng?: number; lat?: number; mode?: MirrorMode; energy?: number; left?: { lng: number; lat: number; mode: MirrorMode } };

      async function pullMirror() {
        if (mirrorAsking) return;
        mirrorAsking = true;
        mirrorAt = performance.now();
        const { data } = await supabase.rpc("mirror_state");
        mirrorAsking = false;
        const r = data as MirrorState | null;
        if (disposed || !r?.ok) return;
        if (!r.active || !r.until) {
          if (mirror) mirrorGone();
          return;
        }
        const before = mirror?.state.copies ?? [];
        for (const c of r.copies ?? []) {
          const b = before.find((x) => x.n === c.n);
          if (c.shattered) {
            if (b && !b.shattered) {
              say(`🪞 A hunter challenged Copy ${c.n}: it shattered.`, true);
              copyBye(b);
            }
            continue;
          }
          if (!b) continue;
          // What the copy spent since the last word, off the one energy the phone shows (the server has it already)
          const spent = (c.energyUsed ?? 0) - (b.energyUsed ?? 0);
          if (spent) traveller.energy = Math.max(0, Math.min(100, traveller.energy - spent));
          // What it decided on its way
          const fresh = c.state !== b.state || c.note !== b.note || c.mode !== b.mode;
          const rideOf = (x: typeof c) => ((x.trip ?? []).find((l) => l.k === "ride" || l.k === "fly")?.mode ?? (x.trip ?? [])[0]?.mode ?? "plane") as RideKind;
          const where = { bus: "bus stop", train: "station", plane: "airport" } as const;
          const paid = (c.coinsUsed ?? 0) - (b.coinsUsed ?? 0);
          if (fresh && isRide(c.mode) && b.mode !== c.mode) {
            const to = (b.trip ?? []).find((l) => l.k === "ride" || l.k === "fly")?.to;
            const mins = Math.max(1, Math.round((c.pathM - c.goneM) / c.speed / 60));
            if (c.mode === "plane") say(`✈️ Copy ${c.n} took off. It lands in about ${mins} min.`);
            else say(`${c.mode === "bus" ? "🚌" : "🚆"} Copy ${c.n} is on the ${c.mode}${to ? ` to ${to}` : ""}: off in about ${mins} min.`);
            copyBye(b); // (off the maps around the stop: no one meets a copy on a ride)
          } else if (fresh && c.state === "checkin") {
            const kind = rideOf(c);
            const to = (c.trip ?? []).find((l) => l.k === "ride" || l.k === "fly")?.to;
            if (kind === "bus") say(`🚏 Copy ${c.n} is at the bus stop: −${paid} coins fare. The bus comes in 20 s.`);
            else if (kind === "train") say(`🚉 Copy ${c.n} bought a train ticket${to ? ` to ${to}` : ""}: −${paid} coins. The train leaves in 30 s.`);
            else say(`🛫 Copy ${c.n} checked in${to ? ` for ${to}` : ""}: −${paid} coins. Boarding in 3 min.`);
            void refreshVehicles(); // (its vehicle stays parked there)
          } else if (fresh && c.state === "stuck" && c.note === "fare") {
            say(`🎫 Copy ${c.n} is at the ${where[rideOf(c)]}, but you're short of the fare: it waits for coins.`, true);
            void refreshVehicles();
          } else if (fresh && c.note === "landed" && b.note !== "landed") say(`🛬 Copy ${c.n} landed and walks on.`);
          else if (fresh && c.note === "alighted" && b.note !== "alighted") say(`🚏 Copy ${c.n} got off and walks on.`);
          else if (fresh && c.state === "rest") say(`🪞 Copy ${c.n} is tired: it's resting a moment.`);
          else if (fresh && c.state === "fuel") say(`🪞 Copy ${c.n} stopped for fuel: −${(c.coinsUsed ?? 0) - (b.coinsUsed ?? 0)} coins.`);
          else if (fresh && c.state === "stuck" && c.note === "drought") say(`🪞 Copy ${c.n}'s ${c.mode} is out of fuel and a Drought Orb has dried the pumps: it waits.`, true);
          else if (fresh && c.state === "stuck" && c.note !== "fare") say(`🪞 Copy ${c.n}'s ${c.mode} is out of fuel and you're out of coins: it waits.`, true);
          else if (c.arrived && !b.arrived && c.pathM > 0 && !(c.trip ?? []).length) say(`🪞 Copy ${c.n} has arrived.`);
        }
        if (typeof r.coins === "number") setHud((h) => (h.coins === r.coins ? h : { ...h, coins: r.coins! }));
        mirror = { state: r, untilMs: Date.parse(r.until) };
        drawCopies();
        mirrorShow();
      }

      function drawCopies() {
        const live = (mirror?.state.copies ?? []).filter((c) => !c.shattered);
        for (const [n, body] of copyBodies) {
          if (live.some((c) => c.n === n)) continue;
          copyRoad(body, null);
          copyRide(body, null);
          layer.remove(body.entity);
          copyBodies.delete(n);
        }
        for (const c of live) {
          if (copyBodies.has(c.n)) continue;
          const avatar = models.buildAvatar(JSON.parse(lookKey) as AvatarLook);
          avatar.root.add(layer.billboard(models.makeNameplate(`🪞 Copy ${c.n}`, "#7B3FC4")));
          copyBodies.set(c.n, { entity: layer.add({ object: avatar.root, lng: c.lng, lat: c.lat, heading: 0 }), avatar });
        }
      }

      /** Under a copy's name on the map: how far it has travelled ("can the km travel by a copy shown under the copy icon"). Drawn again only when the shown distance changes. */
      function copyRoad(body: { avatar: ReturnType<typeof models.buildAvatar>; road?: { plate: import("three").Object3D; text: string; at: number } }, text: string | null) {
        if (body.road?.text === text) return;
        if (text !== null && body.road && performance.now() - body.road.at < 2000) return; // (a new picture at most every 2 s: cheap phones)
        if (body.road) {
          const old = body.road.plate as import("three").Mesh;
          body.avatar.root.remove(old);
          layer.unbillboard(old);
          old.geometry.dispose();
          const mat = old.material as import("three").MeshBasicMaterial;
          mat.map?.dispose();
          mat.dispose();
          body.road = undefined;
        }
        if (text === null) return;
        const plate = models.makeNameplate(`🛣 ${text}`, "#2A1747");
        plate.position.y = 2.5;
        plate.scale.setScalar(0.75);
        body.avatar.root.add(layer.billboard(plate));
        body.road = { plate, text, at: performance.now() };
      }

      /** A copy on a ride is drawn as its plane, bus or train, its body hidden; off it again, the body. */
      function copyRide(body: { entity: import("@/game/ThreeMapLayer").MapEntity; avatar: ReturnType<typeof models.buildAvatar>; ride?: { kind: RideKind; entity: import("@/game/ThreeMapLayer").MapEntity; body: import("three").Object3D | null } }, kind: RideKind | null) {
        body.avatar.root.visible = !kind;
        if (body.ride && body.ride.kind !== kind) {
          layer.remove(body.ride.entity);
          body.ride = undefined;
        }
        if (!kind || body.ride) return;
        const at = { lng: body.entity.lng, lat: body.entity.lat, heading: body.entity.heading ?? 0 };
        if (kind === "plane") {
          const plane = models.makePlane();
          body.ride = { kind, entity: layer.add({ object: plane.group, ...at, scaleBy: 0.45 }), body: plane.body };
        } else if (kind === "bus") body.ride = { kind, entity: layer.add({ object: models.makeBus(), ...at }), body: null };
        else body.ride = { kind, entity: layer.add({ object: models.makeTrainCar(true), ...at, scaleBy: 0.8 }), body: null };
      }

      /** The Mirror's gone: the copies off the map and off everyone else's. */
      function mirrorGone() {
        for (const c of mirror?.state.copies ?? []) if (!c.shattered) copyBye(c);
        for (const body of copyBodies.values()) {
          copyRoad(body, null);
          copyRide(body, null);
          layer.remove(body.entity);
        }
        copyBodies.clear();
        for (const ch of copyChannels.values()) void supabase.removeChannel(ch);
        copyChannels.clear();
        mirror = null;
        mirrorAsk = null;
        mirrorList = false;
        mirrorEnding = false;
        endChoices = null;
        mirrorBusy = false;
        setMirrorView(null);
      }

      function mirrorTick(now: number, dt: number, t: number) {
        const recent = mirroredUntil > 0 && Date.now() < mirroredUntil + 180_000;
        if ((recent || mirror) && !mirrorAsking && now - mirrorAt > 10_000) void pullMirror();
        if (!mirror) return;
        const sNow = serverMs();
        for (const c of mirror.state.copies ?? []) {
          const body = copyBodies.get(c.n);
          if (!body) continue;
          const p = copyAt(c, mirror.untilMs, sNow);
          const moved = geo.distanceM([body.entity.lng, body.entity.lat], [p.lng, p.lat]);
          body.entity.lng = p.lng;
          body.entity.lat = p.lat;
          if (p.moving) body.entity.heading = geo.turnTowards(body.entity.heading ?? p.heading, p.heading, Math.min(1, 6 * dt));
          copyRide(body, isRide(c.mode) && !c.shattered ? c.mode : null);
          if (body.ride) {
            body.ride.entity.lng = p.lng;
            body.ride.entity.lat = p.lat;
            body.ride.entity.heading = body.entity.heading;
            if (body.ride.body) {
              // Up after take-off and down to land (as a hunter's own flight)
              const edge = Math.min(p.gone, c.pathM - p.gone);
              const height = Math.min(1, edge / 20000);
              body.ride.body.position.y = 1.6 + 8 * height * height * (3 - 2 * height);
            }
          } else models.animateAvatar(body.avatar, { mode: isRide(c.mode) ? "walk" : c.mode, phase: "idle", moving: p.moving ? 1 : 0, distance: moved < 50 ? moved / layer.enlargement() : 0 }, dt, t);
          copyRoad(body, travelledText(copyTravelled(c, p.gone)));
        }
        announceCopies(now, sNow);
        if (sNow >= mirror.untilMs && !mirrorEnding) mirrorEnds();
        if (now - mirrorViewAt > 500) mirrorShow();
      }

      function mirrorShow() {
        mirrorViewAt = performance.now();
        const m = mirror;
        if (!m) return;
        const sNow = serverMs();
        const here: [number, number] = [traveller.pos.lng, traveller.pos.lat];
        const view: MirrorView = {
          secondsLeft: Math.max(0, Math.round((m.untilMs - sNow) / 1000)),
          copies: (m.state.copies ?? []).map((c) => {
            const p = copyAt(c, m.untilMs, sNow);
            const metres = geo.distanceM(here, [p.lng, p.lat]);
            return {
              n: c.n,
              mode: c.mode,
              metres: metres < 1000 ? Math.round(metres / 5) * 5 : Math.round(metres / 100) * 100,
              moving: p.moving,
              etaS: Math.ceil((c.pathM - p.gone) / c.speed),
              shattered: c.shattered,
              status: c.shattered
                ? null
                : c.mode === "plane"
                  ? "fly"
                  : c.mode === "bus" || c.mode === "train"
                    ? c.mode
                  : c.state === "checkin"
                    ? (({ bus: "wait_bus", train: "wait_train", plane: "checkin" } as const)[((c.trip ?? []).find((l) => l.k === "ride" || l.k === "fly")?.mode ?? "plane") as RideKind])
                    : c.state === "stuck" && c.note === "fare"
                      ? "fare"
                      : !p.arrived && c.state !== "go"
                        ? c.state
                        : null,
              travelled: travelledText(copyTravelled(c, p.gone)),
            };
          }),
          ask: mirrorAsk
            ? { name: mirrorAsk.name, picked: mirrorAsk.picked, metres: mirrorAsk.metres === null ? null : Math.round(mirrorAsk.metres), finding: mirrorAsk.finding, trips: tripsView(mirrorAsk.trips, m, mirrorAsk.picked) }
            : null,
          vehicles: m.state.vehicles ?? [],
          energy: Math.floor(traveller.energy),
          coins: m.state.coins ?? 0,
          list: mirrorList,
          ending: mirrorEnding && endChoices ? { copies: endChoices } : null,
          busy: mirrorBusy,
        };
        setMirrorView((v) => (JSON.stringify(v) === JSON.stringify(view) ? v : view));
      }

      /** The rides on offer, for the window: the stops, about how long in all (road + wait + ride + walk), the fare. */
      function tripsView(trips: MirrorTrip[], m: { state: MirrorState; untilMs: number }, n: 1 | 2 | null) {
        const via = copyGround(m.state.copies?.find((c) => c.n === n), m.state);
        return trips.map((t) => {
          const s = Math.round((t.from.metres * 1.3) / mirrorSpeed(via) + t.waitS + t.rideS + (t.to.metres * 1.3) / mirrorSpeed("walk"));
          const short = (x: MirrorTrip["from"]) => (t.kind === "plane" ? (x.code ?? x.name) : x.name);
          return { kind: t.kind, from: short(t.from), to: short(t.to), line: t.line ?? null, fare: t.fare, seconds: s, reaches: serverMs() + s * 1000 <= m.untilMs, via };
        });
      }

      /** What a copy takes to the stop: the vehicle it is on already, else the fastest of the hunter's free ones, else on foot. */
      function copyGround(c: import("@/game/mirror").MirrorCopy | undefined, st: MirrorState): MirrorMode {
        return c && c.mode !== "walk" && !isRide(c.mode) ? c.mode : groundFor(st.vehicles ?? []);
      }

      /** The Mirror's time is up: with a copy standing apart, ask which of them stays (owner: "they decide to pick a user they want to turn to if all are not in the same location"). */
      function mirrorEnds() {
        const m = mirror;
        if (!m) return;
        mirrorEnding = true;
        const ask = mirrorAsk;
        mirrorAsk = null;
        mirrorList = false;
        ask?.go(); // (a place was being asked about: the hunter goes there)
        const here: [number, number] = [traveller.pos.lng, traveller.pos.lat];
        const apart = (m.state.copies ?? [])
          .filter((c) => !c.shattered && !isRide(c.mode))
          .map((c) => {
            const p = copyAt(c, m.untilMs, m.untilMs);
            return { n: c.n, metres: Math.round(geo.distanceM(here, [p.lng, p.lat])) };
          })
          .filter((c) => c.metres > 30);
        if (!apart.length) {
          void mirrorKeep(0);
          return;
        }
        endChoices = apart;
        cue("ding");
        mirrorShow();
      }

      /** Swapped into another body (become, or kept at the end): there, on what it travels by. */
      async function tookBody(r: MirrorSwap) {
        if (r.lng == null || r.lat == null) return;
        endDirections();
        if (traveller.mode !== "walk" && !rental) pocketAnim(traveller.mode as VehicleKind, false);
        placeAt(r.lng, r.lat);
        if (typeof r.energy === "number") traveller.energy = r.energy;
        traveller.mode = r.mode ?? "walk";
        await refreshVehicles();
        afterModeChange();
      }

      async function mirrorKeep(n: 0 | 1 | 2) {
        if (mirrorBusy) return;
        mirrorBusy = true;
        mirrorShow();
        traveller.v = 0;
        const { data } = await supabase.rpc("mirror_keep", { p_n: n, p_lng: traveller.pos.lng, p_lat: traveller.pos.lat });
        mirrorBusy = false;
        const r = data as MirrorSwap | null;
        if (disposed) return;
        if (r?.ok) {
          if (n) await tookBody(r);
          const wereApart = !!endChoices;
          mirrorGone();
          if (n) say(`🪞 The Mirror broke. You stay as Copy ${n}; the others are gone.`);
          else if (wereApart) say("🪞 The Mirror broke. You stay where you are; your copies are gone.");
          else say("🪞 The Mirror broke: your copies are gone.");
          return;
        }
        if (r?.reason === "not_over") {
          mirrorEnding = false; // (the clock was a little ahead)
          endChoices = null;
          mirrorAt = 0;
        } else if (r?.reason === "no_mirror") mirrorGone();
        else say(MIRROR_REFUSED[r?.reason ?? ""] ?? "Couldn't do that just now. Try again.", true);
        mirrorShow();
      }

      /** A road route for a copy (the game's own roads, else the routing service). */
      async function copyRoute(from: LngLat, to: LngLat, mode: MirrorMode): Promise<[number, number][] | null> {
        const own = await routeOnOwnRoads(from, to, mode).catch(() => null);
        if (own && own.path.length >= 2) return own.path as [number, number][];
        const got = await fetchRoute(from, to, mode).catch(() => null);
        return got && !got.fallback && got.route.coords.length >= 2 ? (got.route.coords as [number, number][]) : null;
      }
      const pathLength = (path: [number, number][]) => path.reduce((sum, p, i) => (i ? sum + geo.distanceM(path[i - 1], p) : 0), 0);

      /** A place entered while the Mirror lasts: ask who goes (a copy, or the hunter: `go`). False: no Mirror to ask about. */
      function mirrorOffer(to: LngLat, name: string, go: () => void) {
        const m = mirror;
        if (!m || mirrorEnding || mirrorBusy || serverMs() >= m.untilMs - 5000 || !(m.state.copies ?? []).some((c) => !c.shattered)) return false;
        mirrorAsk = { to, name, go, picked: null, metres: null, finding: false, trips: [] };
        mirrorList = false;
        mirrorShow();
        return true;
      }

      mirrorApiRef.current = {
        async choose(n) {
          const a = mirrorAsk;
          const c = mirror?.state.copies?.find((x) => x.n === n);
          if (!a || !c || !mirror || c.shattered) return;
          a.picked = n;
          a.metres = null;
          a.trips = [];
          a.finding = true;
          mirrorShow();
          const from = copyAt(c, mirror.untilMs, serverMs());
          // Across town a bus or a train, far away a flight: found while the road is
          const dist = geo.distanceM([from.lng, from.lat], [a.to.lng, a.to.lat]);
          const [way, trips] = await Promise.all([
            copyRoute(from, a.to, "walk"),
            dist > TRIP_FROM_M
              ? supabase.rpc("mirror_trips", { p_n: n, p_to_lng: a.to.lng, p_to_lat: a.to.lat }).then(
                  ({ data }) => {
                    const r = data as { ok: boolean; trips?: MirrorTrip[] } | null;
                    return (r?.ok ? (r.trips ?? []) : []).filter((t) => t.kind !== "plane" || dist > FLY_FROM_M);
                  },
                  () => [] as MirrorTrip[],
                )
              : Promise.resolve([] as MirrorTrip[]),
          ]);
          if (disposed || mirrorAsk !== a || a.picked !== n) return;
          a.finding = false;
          a.trips = trips;
          if (way) a.metres = pathLength(way) + geo.distanceM([from.lng, from.lat], way[0]);
          else if (!trips.length) {
            a.picked = null;
            say(`Couldn't find a way there by road for Copy ${n}.`, true);
          }
          mirrorShow();
        },
        myself() {
          const a = mirrorAsk;
          mirrorAsk = null;
          mirrorShow();
          a?.go();
        },
        cancel() {
          mirrorAsk = null;
          mirrorList = false;
          mirrorShow();
        },
        openList() {
          mirrorList = true;
          mirrorShow();
        },
        async send(mode) {
          const a = mirrorAsk;
          const p = a?.picked ? { n: a.picked, to: a.to } : null;
          const c = p && mirror?.state.copies?.find((x) => x.n === p.n);
          if (!p || !c || !mirror || mirrorBusy) return;
          mirrorBusy = true;
          mirrorShow();
          // From a little ahead of where it is now (it goes on while the way is found and sent)
          const from = copyAt(c, mirror.untilMs, serverMs() + 1500);
          let way = await copyRoute(from, p.to, mode);
          if (disposed) return;
          if (!way || !mirror) {
            mirrorBusy = false;
            if (mirror) say(`Couldn't find a way there ${mode === "walk" ? "on foot" : `by ${mode}`}. Try another way or spot.`, true);
            mirrorShow();
            return;
          }
          if (geo.distanceM(way[0], [from.lng, from.lat]) > 1) way = [[from.lng, from.lat], ...way];
          const { data } = await supabase.rpc("mirror_send", { p_n: p.n, p_path: thinMirrorPath(way, 1500), p_mode: mode });
          mirrorBusy = false;
          const r = data as { ok: boolean; reason?: string; seconds?: number; reaches?: boolean } | null;
          if (disposed) return;
          if (r?.ok) {
            mirrorAsk = null;
            const s = r.seconds ?? 0;
            const takes = s < 60 ? `${s} s` : `${Math.round(s / 60)} min`;
            say(`🪞 Copy ${p.n} is on its way: there in ${takes}${r.reaches === false ? ", but the Mirror breaks before it gets all the way" : ""}.`);
            if (mode !== "walk" || c.mode !== "walk") void refreshVehicles();
            mirrorAt = 0;
            void pullMirror();
          } else say(MIRROR_REFUSED[r?.reason ?? ""] ?? "Couldn't send it just now. Try again.", true);
          mirrorShow();
        },
        async trip(kind) {
          const a = mirrorAsk;
          const f = a?.trips.find((t) => t.kind === kind);
          const n = a?.picked;
          const c = n ? mirror?.state.copies?.find((x) => x.n === n) : null;
          if (!a || !f || !n || !c || !mirror || mirrorBusy) return;
          mirrorBusy = true;
          mirrorShow();
          const via = copyGround(c, mirror.state);
          const from = copyAt(c, mirror.untilMs, serverMs() + 1500);
          const stopA: [number, number] = [f.from.lng, f.from.lat];
          const stopB: [number, number] = [f.to.lng, f.to.lat];
          const toA = { lng: stopA[0], lat: stopA[1] };
          const atB = { lng: stopB[0], lat: stopB[1] };
          // To the stop (on its vehicle, else on foot), the bus's road, and from the last stop on foot to the place
          let mode: MirrorMode = via;
          let way1 = await copyRoute(from, toA, via);
          if (!way1 && via !== "walk") {
            mode = "walk";
            way1 = await copyRoute(from, toA, "walk");
          }
          const [way2, road] = await Promise.all([copyRoute(atB, a.to, "walk"), kind === "bus" ? copyRoute(toA, atB, "car") : Promise.resolve(null)]);
          if (disposed) return;
          if (!mirror || mirrorAsk !== a) {
            mirrorBusy = false;
            mirrorShow();
            return;
          }
          way1 = way1 ?? [[from.lng, from.lat], stopA];
          if (geo.distanceM(way1[0], [from.lng, from.lat]) > 1) way1 = [[from.lng, from.lat], ...way1];
          if (geo.distanceM(way1[way1.length - 1], stopA) > 1) way1 = [...way1, stopA];
          let after = way2 ?? [stopB, [a.to.lng, a.to.lat]];
          if (geo.distanceM(after[0], stopB) > 1) after = [stopB, ...after];
          const { data } = await supabase.rpc("mirror_send_trip", {
            p_n: n,
            p_kind: kind,
            p_path: thinMirrorPath(way1, 1500),
            p_mode: mode,
            p_from: f.from.id,
            p_to: f.to.id,
            p_ride: road ? thinMirrorPath(road, 1500) : null,
            p_after: thinMirrorPath(after, 1500),
          });
          mirrorBusy = false;
          const r = data as { ok: boolean; reason?: string; seconds?: number; reaches?: boolean; fare?: number } | null;
          if (disposed) return;
          if (r?.ok) {
            mirrorAsk = null;
            const mins = Math.max(1, Math.round((r.seconds ?? 0) / 60));
            const fare = r.fare ?? f.fare;
            const late = r.reaches === false ? ", but the Mirror may break before it gets all the way" : "";
            if (kind === "plane") say(`✈️ Copy ${n} heads to ${f.from.name} to fly to ${f.to.name}: there in about ${mins} min (${fare} coins at check-in)${late}.`);
            else if (kind === "bus") say(`🚌 Copy ${n} heads to the bus stop at ${f.from.name} for ${f.to.name}: there in about ${mins} min (${fare} coins fare)${late}.`);
            else say(`🚆 Copy ${n} heads to ${f.from.name} for the train to ${f.to.name}: there in about ${mins} min (${fare} coins ticket)${late}.`);
            void refreshVehicles();
            mirrorAt = 0;
            void pullMirror();
          } else say(MIRROR_REFUSED[r?.reason ?? ""] ?? "Couldn't send it just now. Try again.", true);
          mirrorShow();
        },
        async become(n) {
          if (!mirror || mirrorBusy) return;
          mirrorBusy = true;
          mirrorAsk = null;
          mirrorList = false;
          mirrorShow();
          traveller.v = 0;
          const { data } = await supabase.rpc("mirror_become", { p_n: n, p_lng: traveller.pos.lng, p_lat: traveller.pos.lat });
          mirrorBusy = false;
          const r = data as MirrorSwap | null;
          if (disposed) return;
          if (r?.ok) {
            // The body left behind stands there as that copy (until the server's word comes back)
            const c = mirror?.state.copies?.find((x) => x.n === n);
            if (c && r.left) Object.assign(c, { path: [[r.left.lng, r.left.lat]], pathM: 0, mode: r.left.mode, departedAt: new Date(serverMs()).toISOString(), lng: r.left.lng, lat: r.left.lat, arrived: true, goneM: 0, legEndM: 0, state: "go", stateUntil: null, note: null, travelledM: 0 });
            await tookBody(r);
            say(`🪞 You're Copy ${n} now. The body you left stands where you were, as Copy ${n}.`);
            mirrorAt = 0;
            void pullMirror();
          } else {
            say(MIRROR_REFUSED[r?.reason ?? ""] ?? "Couldn't swap just now. Try again.", true);
            if (r?.reason === "no_mirror") mirrorAt = 0;
          }
          mirrorShow();
        },
        keep: (n) => void mirrorKeep(n),
      };

      /** Each copy, to the hunters around it: once a second while one moves, else every 8 s (as the hunter is). */
      function announceCopies(now: number, sNow: number) {
        const m = mirror;
        if (!m) return;
        const at = (m.state.copies ?? []).filter((c) => !c.shattered && !isRide(c.mode)).map((c) => ({ c, p: copyAt(c, m.untilMs, sNow), mode: c.mode as MirrorMode }));
        if (now - copyAnnounceAt < (at.some((x) => x.p.moving) ? 1000 : 8000)) return;
        copyAnnounceAt = now;
        const want = new Set<string>();
        for (const { c, p, mode } of at) {
          const { ax, ay } = liveArea(p.lng, p.lat);
          const key = `${ax}_${ay}`;
          want.add(key);
          const channel = areaChannels.get(key) ?? copyChannel(key);
          if (channel?.state !== "joined") continue;
          const update: HunterUpdate = { id: `${playerId}:m${c.n}`, name: username, look: JSON.parse(lookKey) as AvatarLook, lng: p.lng, lat: p.lat, heading: p.heading, mode, moving: p.moving, t: Date.now() };
          void channel.send({ type: "broadcast", event: "pos", payload: update });
        }
        for (const [key, ch] of copyChannels) {
          if (want.has(key)) continue;
          void supabase.removeChannel(ch);
          copyChannels.delete(key);
        }
      }
      function copyChannel(key: string) {
        const known = copyChannels.get(key);
        if (known && known.state !== "closed" && known.state !== "errored") return known;
        copyChannels.delete(key);
        const ch = supabase.channel(`hunters:${key}`, { config: { private: true, broadcast: { self: false } } });
        if (ch.state !== "closed") return null; // (one of the hunter's own nine, still leaving: next time)
        try {
          ch.subscribe((status) => {
            if (status === "SUBSCRIBED") copyAnnounceAt = 0;
          });
        } catch {
          return null;
        }
        copyChannels.set(key, ch);
        return ch;
      }
      /** A copy gone (shattered, or the Mirror broke): off the maps around it straight away. */
      function copyBye(c: import("@/game/mirror").MirrorCopy) {
        if (!mirror) return;
        const p = copyAt(c, mirror.untilMs, serverMs());
        const { ax, ay } = liveArea(p.lng, p.lat);
        const ch = areaChannels.get(`${ax}_${ay}`) ?? copyChannels.get(`${ax}_${ay}`);
        if (ch?.state === "joined") void ch.send({ type: "broadcast", event: "bye", payload: { id: `${playerId}:m${c.n}` } });
      }

      map.on("click", (e) => {
        if (performance.now() - lookedAt < 400) return; // the end of a drag, not a tap
        // Only a tap on the map itself: never one meant for a card or a sheet closing over it (owner, 1 Nov 2026).
        if (e.originalEvent && e.originalEvent.target !== map.getCanvas()) return;
        const to = { lng: e.lngLat.lng, lat: e.lngLat.lat };
        if (mirrorOffer(to, "the marked spot", () => void planDirections(to, "the marked spot"))) return; // a Mirror: who goes?
        void planDirections(to, "the marked spot");
      });
      map.on("error", (e) => {
        if (/style|Failed to fetch/i.test(String(e.error?.message))) say("Couldn't load the map. Check your connection.", true);
      });

      // ---- Relics: using them, radar, and rain ------------------------------
      let radarUntil = 0;
      let radarSeen: { relic: Pointer | null; key: Pointer | null } = { relic: null, key: null };
      let lastRadarPing = 0;
      let lastEffects = 0;
      // The real weather where the hunter is (owner, 9 Nov 2026): asked every 5 minutes, and on reaching another ~10 km
      // square (at most every 20 s); rain or a storm starting is checked as an effect straight away.
      let weather: Weather | null = null;
      let weatherAt = 0;
      let weatherCellAt = "";
      let askingWeather = false;
      async function checkWeather(now: number) {
        if (askingWeather) return;
        askingWeather = true;
        weatherAt = now;
        weatherCellAt = weatherCell(traveller.pos.lng, traveller.pos.lat);
        try {
          await savePosition(); // the server looks where it last saw the hunter
          const res = await fetch("/api/world/weather", { method: "POST" });
          const w = res.ok ? ((await res.json()) as { weather: Weather | null }).weather : weather;
          if (disposed) return;
          const wasWet = weather?.kind === "rain" || weather?.kind === "storm";
          weather = w;
          setHud((h) => (JSON.stringify(h.weather) === JSON.stringify(w) ? h : { ...h, weather: w }));
          if ((w?.kind === "rain" || w?.kind === "storm") !== wasWet || w?.kind === "storm") lastEffects = 0;
          if (w?.kind === "fog" && !wasWet) say("🌫️ Fog here: it's hard to see far.");
        } finally {
          askingWeather = false;
        }
      }
      const effectsSeen = new Set<string>(); // effects already explained to the player

      const spendRelic = useRelic; // the same, by a plain name ("use…" reads as a React hook to the linter)
      async function useRelic(id: string): Promise<string> {
        await savePosition(); // rain falls where the server last saw the hunter
        const { data, error } = await supabase.rpc("use_relic", { p_relic: id });
        const r = data as { ok: boolean; reason?: string; relic?: RelicId; energy?: number | null; fuel?: number | null; until?: string | null } | null;
        if (error || !r) return "Couldn't use that relic. Please try again.";
        countRelics();
        if (!r.ok) {
          return (
            {
                            not_yet: "Use a Fast Pass while you're waiting for a bus, train, taxi or flight: book the ride (the bus button), then use it to skip the wait.",
              already: "This trip already has a Fast Pass on it.",
              no_vehicle: "Jerry Can fills your own motorbike or car. Get on it first (Vehicles), then use the can.",
              far: "Walk to your vehicle at the roadside first (the way is drawn), then use the Jerry Can beside it.",
              full: "Your tank has 65% or more: a jerry can won't fill it further. Keep it for when it runs dry.",
              gone: "That relic has no uses left.",
              position: "Move a little first, then try again.",
              no_hunt: "That relic works during a live hunt you've joined (a Lockdown Orb locks your current key's area; a Tracker finds the key holders).",
              final_key: "The Lockdown Orb can't be used on a hunt's final key.",
              dome_up: "A dome is already up in this hunt. Only one at a time.",
              armed: "You've already readied one of those for your next puzzle. It's used up when that puzzle starts.",
              in_hunt: "The Homeward Feather works in free roam only, not during a hunt you've joined.",
              no_home: "Set your home first, then the Feather knows where to take you.",
              at_home: "You're already home.",
              rental: "Return your rental first (vehicle button, then Get off): the Feather carries only you.",
              trip: "Finish your ride first.",
              hospital: "Not from the hospital bed: get well first.",
              jailed: "Not from a cell: serve your time or pay the bail first.",
              fainted: "You've fainted: call the ambulance first.",
            }[r.reason ?? ""] ?? "Couldn't use that relic."
          );
        }
        if (r.relic === "lockdown_orb" || r.relic === "rain_charm") strike(RELIC_ICON[r.relic], RELICS[r.relic].colour, true); // it reaches others
        if (r.relic === "lockdown_orb") {
          lastDomes = 0;
          return "Dome raised over your key area for 30 minutes! Hunters outside can't get in unless enough of them attack it together. The Orb now hides somewhere new.";
        }
        if (r.relic === "second_wind") {
          traveller.energy = Math.min(100, traveller.energy + (r.energy ?? 50));
          return "Second Wind: +50 energy.";
        }
        if (r.relic === "jerry_can" && r.fuel != null) {
          const kind = (r as { kind?: VehicleKind }).kind;
          if ((r as { remounted?: boolean }).remounted && kind) {
            // Back on the vehicle that stood at the roadside, and on the way you were going.
            traveller.mode = kind;
            saved = { ...traveller.pos };
            await refreshVehicles();
            afterModeChange();
            clearAdvice("fuel");
            warned.fuel = 100;
            const onTo = resumeGoing();
            return `Jerry Can poured: your ${vehicleName(kind)} has ${Math.round(r.fuel)}% fuel, and you're back on it${onTo ? `. On to ${onTo}` : ""}.`;
          }
          onFuel(r.fuel);
          return `Jerry Can: your tank is at ${Math.round(r.fuel)}%.`;
        }
        if (r.relic === "fast_pass") {
          // Used while waiting (owner, 26 Oct 2026): the trip leaves sooner, and a crowded bus's scramble is skipped.
          const trip = (r as { trip?: TransitTrip }).trip;
          if (trip && ride && ride.trip.id === trip.id) {
            ride.trip = trip;
            ride.offset = Date.parse(trip.now) - Date.now();
            ride.departs = Date.parse(trip.departsAt);
            ride.arrives = Date.parse(trip.arrivesAt);
            ride.way = null;
            clearCrowd();
            rush = null;
            busLeftAt = 0;
            setHud((h) => (h.rush ? { ...h, rush: null } : h));
            if ((trip.mode === "bus" && trip.metres <= BUS_RANGE_M) || trip.mode === "taxi") void planRideWay(ride);
          }
          if (trip?.mode === "plane") return "Fast Pass: straight past the check-in queue. You board sooner.";
          return `Fast Pass: no waiting. Your ${trip ? TRANSIT[trip.mode].label.toLowerCase() : "ride"} is here: off you go.`;
        }
        if (r.relic === "tracker" && r.until) {
          trackerUntil = new Date(r.until).getTime();
          trackerAt = 0;
          return "🎯 Tracker on for an hour: the hunt's key holders and where they are. Tap Chase on one and you set off after them; within 50 m, challenge them for a key: the challenge spends it. They'll know someone's tracking…";
        }
        if (r.relic === "radar" && r.until) {
          radarUntil = new Date(r.until).getTime();
          lastRadarPing = 0;
          return "Radar on for an hour: follow the arrow to the nearest relic (and, on a hunt's final approach, to the key).";
        }
        if (r.relic === "swift_sandals") {
          await refreshAids();
          return "👟 Swift Sandals on: you walk 50% faster for an hour.";
        }
        if (r.relic === "sands_of_time") sandsReady = true;
        if (r.relic === "owl_feather") owlReady = true;
        if (r.relic === "sands_of_time") return "⏳ Sands of Time readied: your next puzzle (a key, a quarter, the Djinn or a supply drop; not a duel) gets 30 extra seconds.";
        if (r.relic === "owl_feather") return "🦉 Owl Feather readied: on your next grammar or Lost Vowels puzzle you get an extra heart; on flags, logos or acronyms, each answer's first letters show.";
        if (r.relic === "home_feather") {
          const home = r as { lng?: number; lat?: number };
          if (home.lng != null && home.lat != null) {
            pocketed(); // the Feather carries only you; your vehicle rides in your pocket
            snapReachM = 3000; // set down at home: onto its nearest road
            placeAt(home.lng, home.lat);
            void refreshVehicles();
          }
          return "🪶 The Homeward Feather carries you home in a blink.";
        }
        if (r.relic === "rain_charm") {
          lastEffects = 0;
          return "Rain Charm: rain over 5 km for an hour. Walkers and bikes in it are slowed (a raised Shield protects them).";
        }
        if (r.relic === "shield") {
          lastEffects = 0;
          return "🛡️ Shield raised: for an hour, no rain or storm slows you.";
        }
        return "Used.";
      }

      // ---- Showdowns (owner, 14 Nov 2026: "if you have a key now. It should in the leaderboard, which means, others
      // know you have it, so there as to be a relic, that shows people your location. and when they are close to you. It
      // will be like a showdown"): the Tracker's scan, who's near enough to challenge, and the showdown under way (asked
      // every 4 s in a hunt, every second while one is on). See supabase/migrations/*_showdown.sql for the rules.
      let trackerUntil = 0;
      let trackerAt = 0;
      let targetsAt = 0;
      let targetsShown = false;
      let sdView: ShowdownView | null = null;
      let sdAt = 0;
      let sdAsking = false;
      let sdDismissed = 0;
      let sdSkew = 0;
      let sdProgressAt = 0;
      let trackedWarnAt = -Infinity;
      let trackerBearing = 0;
      let dropSeen: DropNews | null = null; // the supply drop now (set by the Wonder news)
      let lastTargets: ShowdownTarget[] = [];
      const sdLive = (v: ShowdownView | null) => !!v && (v.status === "challenged" || v.status === "running" || v.status === "fight");
      const sdShow = () => setShowdown(sdView && sdView.id !== sdDismissed ? { view: sdView, skew: sdSkew } : null);
      async function coinsNow() {
        const { data } = await supabase.from("profiles").select("coins").eq("id", playerId).maybeSingle();
        const c = (data as { coins?: number } | null)?.coins;
        if (c != null) setHud((h) => ({ ...h, coins: Number(c) }));
      }
      async function showdownPoll(now: number) {
        sdAsking = true;
        sdAt = now;
        const { data } = await supabase.rpc("showdown_mine");
        sdAsking = false;
        const r = data as { showdown: ShowdownView | null; tracked: boolean } | null;
        if (!r || disposed) return;
        if (r.tracked && performance.now() - trackedWarnAt > 180_000) {
          trackedWarnAt = performance.now();
          say("👁 Someone in the hunt has a Tracker out near you: they can see where you are, and they're after your key. Keep moving, or be ready for a showdown.", true);
        }
        const prev = sdView;
        const v = r.showdown;
        sdView = v;
        if (v) {
          sdSkew = Date.parse(v.now) - Date.now();
          if (v.role === "target" && v.status === "challenged" && prev?.id !== v.id) {
            cue("siren");
            say(v.dropId ? `⚔️ ${v.thief.name} challenges you to a duel at the supply drop!` : `⚔️ ${v.thief.name} challenges you to a showdown for your Key ${v.keyN}!`, true);
          }
          if (!sdLive(v) && (!prev || prev.id !== v.id || sdLive(prev))) {
            // How it ended: the keys moved (the hunt card), the coins, a thief that lost thrown 2 km away
            window.dispatchEvent(new Event("loota:hunt-changed"));
            void coinsNow();
            if (v.thrown && ((v.role === "thief" && v.status === "defended") || (v.role === "target" && v.status === "stolen" && v.dropId))) placeAt(v.thrown.lng, v.thrown.lat);
          }
        }
        sdShow();
      }
      // The Tracker's Chase (owner, 22 Dec 2026: "We do not drive ourselves so there is no way to follow the arrow. There
      // should be a button we click, so it starts moving towards their location, then it reroutes if they change till we
      // get to 50m where we can do a showdown"). The way is drawn to where they are and the hunter sets off; each scan
      // (4 s) draws it again if they've moved; within 45 m it stops, and the challenge button comes up.
      let lastHolders: TrackedHolder[] = [];
      let pursuit: { id: string; name: string; to: LngLat; at: LngLat; plannedAt: number; planId: number } | null = null;
      const PURSUIT_REACH_M = 45; // inside the 50 m a challenge needs
      function pursuitPlan(to: LngLat, name: string, quiet: boolean) {
        void planDirections(to, name, quiet);
        if (pursuit) {
          pursuit.to = to;
          pursuit.plannedAt = performance.now();
          pursuit.planId = planId; // (planDirections takes its number at once)
        }
      }
      function endPursuit(why?: string, alert = false) {
        if (!pursuit) return;
        pursuit = null;
        setChasing(null);
        if (why) say(why, alert);
      }
      function startPursuit(id: string) {
        const h = lastHolders.find((x) => x.id === id);
        if (!h || h.lng == null || h.lat == null) return say("They've slipped off the Tracker. Wait for the next scan.", true);
        if (ride || visit) return say("Finish your ride or visit first, then chase.", true);
        const at = { lng: h.lng, lat: h.lat };
        pursuit = { id, name: h.name, to: at, at, plannedAt: 0, planId: 0 };
        setChasing(id);
        pursuitPlan(at, h.name, false);
      }
      function pursuitTick() {
        if (!pursuit) return;
        const p = pursuit;
        if (trackerUntil <= Date.now()) return endPursuit("🎯 Your Tracker has run out: the chase is over.", true);
        if (geo.distanceM([traveller.pos.lng, traveller.pos.lat], [p.at.lng, p.at.lat]) <= PURSUIT_REACH_M) {
          endPursuit();
          endDirections();
          cue("siren");
          say(`🎯 You've caught up with ${p.name}! Challenge them now.`, true);
          void targetsPoll();
          return;
        }
        // The hunter chose otherwise: another place, the directions closed, or Stop
        const other = planId !== p.planId;
        const stopped = !!trip && !driving && performance.now() - p.plannedAt > 4000;
        if (other || stopped) endPursuit(`🎯 Chase stopped. Tap Chase on the Tracker to go after ${p.name} again.`);
      }
      async function trackerPoll(now: number) {
        trackerAt = now;
        const { data } = await supabase.rpc("tracker_scan");
        const r = data as { active: boolean; until?: string; holders?: TrackedHolder[] } | null;
        if (!r || disposed) return;
        if (!r.active) {
          trackerUntil = 0;
          lastHolders = [];
          setTracker(null);
          endPursuit();
          return;
        }
        if (r.until) trackerUntil = Date.parse(r.until);
        lastHolders = r.holders ?? [];
        setTracker({ holders: lastHolders, until: trackerUntil });
        if (pursuit) {
          const p = pursuit;
          const h = lastHolders.find((x) => x.id === p.id);
          if (!h || h.lng == null || h.lat == null) return endPursuit(`🎯 You've lost ${p.name}'s trail: they no longer hold the key you need, or they've gone offline.`, true);
          p.at = { lng: h.lng, lat: h.lat };
          // They've moved: the way drawn again to where they are now
          if (geo.distanceM([h.lng, h.lat], [p.to.lng, p.to.lat]) > 40 && performance.now() - p.plannedAt > 6000) pursuitPlan(p.at, h.name, true);
        }
      }
      async function targetsPoll() {
        // Rivals at the supply drop too (a duel there), when one is down
        const atDrop = !!dropSeen && !dropSeen.claimedBy && geo.distanceM([dropSeen.lng, dropSeen.lat], [traveller.pos.lng, traveller.pos.lat]) <= 80;
        const [{ data }, rivals] = await Promise.all([supabase.rpc("showdown_targets"), atDrop ? supabase.rpc("drop_targets") : Promise.resolve({ data: [] })]);
        if (disposed) return;
        const list = [...((rivals.data ?? []) as ShowdownTarget[]), ...((data ?? []) as ShowdownTarget[])];
        lastTargets = list;
        targetsShown = list.length > 0;
        setChallengeable(list);
      }
      function showdownTick(now: number) {
        if (!huntId || disposed) return;
        const live = sdLive(sdView);
        // Every second while one is on; between them every 6 s (was 4: owner, 21 Dec 2026, fewer questions to the server)
        if (!sdAsking && now - sdAt > (live ? 1000 : 6000)) void showdownPoll(now);
        if (trackerUntil > Date.now() && now - trackerAt > 4000) void trackerPoll(now);
        pursuitTick();
        if (trackerUntil) {
          const b = Math.round(map.getBearing());
          if (b !== trackerBearing) {
            trackerBearing = b;
            setMapBearing(b); // (the Tracker's arrows turn with the map)
          }
        }
        else if (trackerUntil && trackerUntil <= Date.now()) {
          trackerUntil = 0;
          setTracker(null);
        }
        // Someone with a key near enough to challenge: only asked when another hunter is about (heard within 70 m)
        if (now - targetsAt > 4000) {
          targetsAt = now;
          const near =
            !live &&
            !ride &&
            ([...heard.values()].some((h) => geo.distanceM([h.to.lng, h.to.lat], [traveller.pos.lng, traveller.pos.lat]) <= 70) ||
              // a key holder the Tracker sees within 70 m (the chase's end)
              (trackerUntil > Date.now() && lastHolders.some((h) => h.lng != null && h.lat != null && geo.distanceM([h.lng, h.lat], [traveller.pos.lng, traveller.pos.lat]) <= 70)));
          if (near) void targetsPoll();
          else if (targetsShown) {
            targetsShown = false;
            setChallengeable([]);
          }
        }
        // In the fight: standing still, both of them
        if (sdView?.status === "fight") {
          traveller.v = 0;
          stuckUntil = Math.max(stuckUntil, performance.now() + 1500);
        }
      }
      if (huntId) void trackerPoll(0); // a Tracker still on from before
      showdownApi.current = {
        challenge: async (id) => {
          await savePosition();
          const copy = /^copy:([0-9a-f-]{36}):([12])$/.exec(id);
          if (copy) {
            // A Mirror's copy (owner, 22 Dec 2026: "Copy shatters, no duel")
            const { data } = await supabase.rpc("mirror_shatter", { p_owner: copy[1], p_n: Number(copy[2]) });
            const r = data as { ok: boolean; reason?: string; name?: string } | null;
            lastTargets = lastTargets.filter((t) => t.id !== id);
            setChallengeable(lastTargets);
            const msg = r?.ok ? `🪞 It was a mirror image! ${r.name ?? "Their"} copy shattered. The real one is somewhere else.` : r?.reason === "far" ? "Get within 50 m of them first." : "They've gone.";
            say(msg, !r?.ok);
            if (r?.ok) cue("ding");
            return r?.ok ? null : msg;
          }
          const atDrop = lastTargets.find((t) => t.id === id)?.drop;
          const { data } = await supabase.rpc(atDrop ? "drop_challenge" : "showdown_challenge", { p_target: id });
          const r = data as { ok: boolean; reason?: string; stake?: number; showdown?: ShowdownView } | null;
          if (r?.ok && r.showdown) {
            sdView = r.showdown;
            sdSkew = Date.parse(r.showdown.now) - Date.now();
            sdShow();
            setChallengeable([]);
            targetsShown = false;
            if (!atDrop) {
              trackerUntil = 0; // the challenge spends the Tracker (owner, 22 Dec 2026)
              setTracker(null);
              endPursuit();
            }
            void coinsNow();
            cue("siren");
            return null;
          }
          const why: Record<string, string> = {
            far: "Get within 50 m of them first.",
            coins: `A showdown needs ${r?.stake ?? 50} coins at stake.`,
            limit: "You've had your five showdowns today.",
            busy_me: "Finish what you're doing first.",
            fresh_key: "They've only just won that key: it's safe for a few minutes.",
            shielded: "They're shielded after a showdown.",
            done: "You've already had your showdown with them in this hunt.",
            busy: "They're busy right now.",
            offline: "They're not playing right now.",
            no_key: "They have no key to take.",
            no_hunt: "Showdowns are for a live hunt you've joined.",
            no_drop: "The supply drop has gone.",
            not_in_hunt: "They're not racing in this hunt.",
          };
          const msg = why[r?.reason ?? ""] ?? "Couldn't challenge them just now.";
          say(msg, true);
          return msg;
        },
        reply: async (choice) => {
          if (!sdView) return;
          const { data } = await supabase.rpc("showdown_reply", { p_id: sdView.id, p_choice: choice });
          const r = data as { ok: boolean; showdown?: ShowdownView } | null;
          if (r?.showdown) {
            sdView = r.showdown;
            sdShow();
          }
        },
        puzzle: async () => {
          if (!sdView) return null;
          const res = await fetch("/api/showdown/puzzle", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ id: sdView.id }) });
          return res.ok ? ((await res.json()) as { kind: string; puzzle: unknown }) : null;
        },
        solve: async (answer) => {
          if (!sdView) return null;
          const res = await fetch("/api/showdown/solve", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ id: sdView.id, answer }) });
          const r = res.ok ? ((await res.json()) as { result?: string; triesLeft?: number; rightOf?: { right: number; of: number } | null; reason?: string }) : null;
          void showdownPoll(performance.now());
          return r;
        },
        progress: (share) => {
          const t = performance.now();
          if (!sdView || sdView.status !== "fight" || t - sdProgressAt < 1000) return;
          sdProgressAt = t;
          void supabase.rpc("showdown_progress", { p_id: sdView.id, p_progress: share }).then(() => undefined);
        },
        dismiss: () => {
          if (sdView) sdDismissed = sdView.id;
          sdShow();
        },
        chase: (id) => startPursuit(id),
        stopChase: () => {
          endPursuit("🎯 Chase stopped.");
          if (trip) stopDriving();
        },
      };

      async function pingRadar() {
        const { data } = await supabase.rpc("radar_ping");
        const p = data as { active: boolean; until?: string; relic?: Pointer | null; key?: Pointer | null } | null;
        if (!p || disposed) return;
        if (!p.active) {
          radarUntil = 0;
          return;
        }
        if (p.until) radarUntil = new Date(p.until).getTime();
        radarSeen = { relic: p.relic ?? null, key: p.key ?? null };
      }

      let effectsReady = false;
      async function checkEffects() {
        await savePosition();
        const { data } = await supabase.rpc("my_effects");
        const effects = (data ?? []) as { id: string; kind: "rain"; endsAt: string; outcome: "slowed" | "shielded" | "limit" | "exempt"; mine: boolean; weather?: "rain" | "storm" | null }[];
        if (disposed) return;
        const rain = effects.filter((e) => e.kind === "rain");
        const slowed = rain.some((e) => e.outcome === "slowed");
        const storm = rain.some((e) => e.weather === "storm");
        // A real storm slows walkers and bikes by 30%; rain (real, or a Rain Charm's) by 20%
        weatherFactor = slowed ? (rain.some((e) => e.outcome === "slowed" && e.weather === "storm") ? 0.7 : 0.8) : 1;
        applySpeed();
        setHud((h) => ({ ...h, rain: rain.length ? { slowed, storm } : null }));
        const effectsChecked = effectsReady; // rain already falling when the game opened is no news
        effectsReady = true;
        for (const e of rain) {
          if (effectsSeen.has(e.id)) continue;
          effectsSeen.add(e.id);
          if (e.weather) {
            // The real weather (MET Norway)
            const what = e.weather === "storm" ? "⛈️ A storm here" : "🌧️ It's raining here";
            if (e.outcome === "slowed") say(`${what}. Walkers and bikes are ${e.weather === "storm" ? 30 : 20}% slower in it: a car, bus or taxi isn't.`, true);
            else if (e.outcome === "shielded") say(`${what}, but your Shield keeps you at full speed.`, true);
            else if (e.outcome === "limit") say(`${what}, but you've been slowed enough this hour: full speed for you.`);
            else say(`${what}, but effects don't apply near a hunt key: full speed.`);
            continue;
          }
          if (!e.mine && effectsChecked) strike(RELIC_ICON.rain_charm, RELICS.rain_charm.colour, false);
          const minutes = Math.max(1, Math.round((new Date(e.endsAt).getTime() - Date.now()) / 60000));
          const who = e.mine ? "Your Rain Charm" : "Someone's Rain Charm";
          if (e.outcome === "slowed") say(`${who}: rain here for ${minutes} more min. Walkers and bikes are 20% slower in it.`, true);
          else if (e.outcome === "shielded") say(`${who}: rain here, but your Shield keeps you at full speed.`, true);
          else if (e.outcome === "limit") say("Rain here, but you've been slowed enough this hour: full speed for you.");
          else say("Rain here, but effects don't apply near a hunt key: full speed.");
        }
      }

      // Lockdown domes near the hunter (fetched every 10 s).
      type Dome = {
        id: string;
        lng: number;
        lat: number;
        radiusM: number;
        endsAt: string;
        needed: number;
        key: number;
        inside: boolean;
        mine: boolean;
        attackers: number;
        entity: import("@/game/ThreeMapLayer").MapEntity;
      };
      const domes = new Map<string, Dome>();
      let lastDomes = 0;
      let lastDomeWarning = 0;
      let lastSiegeHit = 0;

      let domesReady = false; // domes already up when the game opened are no news
      let domesAsking = false;
      async function refreshDomes() {
        domesAsking = true;
        const { data } = await supabase.rpc("domes_near").then((r) => r, () => ({ data: null }));
        domesAsking = false;
        // No answer (a slow server's time-out) is no news: never "every dome came down" (none is an empty list)
        if (disposed || !data) return;
        const list = data as Omit<Dome, "entity">[];
        const wasReady = domesReady;
        domesReady = true;
        if (container.current) container.current.dataset.domes = String(list.length); // for checking
        const seen = new Set(list.map((d) => d.id));
        for (const [id, d] of domes) {
          if (seen.has(id)) continue;
          layer.remove(d.entity);
          domes.delete(id);
          say("A Lockdown dome has come down.");
        }
        for (const d of list) {
          const known = domes.get(d.id);
          if (!known && !d.mine && wasReady) strike(RELIC_ICON.lockdown_orb, RELICS.lockdown_orb.colour, false);
          if (known) Object.assign(known, d);
          else domes.set(d.id, { ...d, entity: layer.add({ object: models.makeDome(d.radiusM), lng: d.lng, lat: d.lat, scale: 1 }) });
        }
      }

      /** Would moving from `a` to `b` take an outsider into a dome? */
      function domeInTheWay(a: LngLat, b: LngLat) {
        for (const d of domes.values()) {
          if (d.inside || new Date(d.endsAt).getTime() < Date.now()) continue;
          const before = geo.distanceM([a.lng, a.lat], [d.lng, d.lat]);
          const after = geo.distanceM([b.lng, b.lat], [d.lng, d.lat]);
          if (after <= d.radiusM && before > d.radiusM) return d;
        }
        return null;
      }

      /** The dome the hunter is nearest, for the display: inside it, or close enough to its edge to attack. */
      function domeStatus(): Hud["dome"] {
        let best: Dome | null = null;
        let bestGap = Infinity;
        for (const d of domes.values()) {
          const gap = geo.distanceM([traveller.pos.lng, traveller.pos.lat], [d.lng, d.lat]) - d.radiusM;
          if (gap < bestGap) {
            bestGap = gap;
            best = d;
          }
        }
        if (!best || bestGap > 1500) return null;
        const minutesLeft = Math.max(0, Math.ceil((new Date(best.endsAt).getTime() - Date.now()) / 60000));
        const atEdge = !best.inside && bestGap > -5 && bestGap <= 200;
        return {
          minutesLeft,
          key: best.key,
          inside: best.inside,
          mine: best.mine,
          siege: atEdge ? { attackers: best.attackers, needed: best.needed } : null,
        };
      }

      async function attackDome() {
        const now = performance.now();
        if (now - lastSiegeHit < 1000) return;
        lastSiegeHit = now;
        let target: Dome | null = null;
        for (const d of domes.values()) {
          const gap = geo.distanceM([traveller.pos.lng, traveller.pos.lat], [d.lng, d.lat]) - d.radiusM;
          if (!d.inside && gap <= 200) target = d;
        }
        if (!target) return;
        await savePosition(); // the server checks the attacker is at the edge
        const { data } = await supabase.rpc("siege_hit", { p_dome: target.id });
        const r = data as { ok: boolean; reason?: string; broken?: boolean; attackers?: number; needed?: number } | null;
        if (!r || disposed) return;
        if (!r.ok) {
          say(r.reason === "far" ? "Get to the edge of the dome to attack it." : "That dome is already down.");
          if (r.reason === "gone") void refreshDomes();
          return;
        }
        target.attackers = r.attackers ?? target.attackers;
        if (r.broken) {
          say("The dome is broken! The key area is open again.", true);
          void refreshDomes();
        } else {
          say(`Attacking the dome: ${r.attackers} of ${r.needed} hunters attacking together. Keep at it and call others over!`);
        }
      }

      /** Radar, weather and domes, checked now and then. */
      function relicTick(now: number) {
        // Every 10 s in a hunt (Lockdown Orbs only fall from its supply drops); in free roam every 30 s, for one left over
        // (owner, 21 Dec 2026: fewer questions to the server). Never a second while one is on its way.
        if (!domesAsking && now - lastDomes > (huntId || domes.size ? 10000 : 30000)) {
          lastDomes = now;
          void refreshDomes();
        }
        if (radarUntil > Date.now() && now - lastRadarPing > 5000) {
          lastRadarPing = now;
          void pingRadar();
        }
        if (now - lastEffects > 20000) {
          lastEffects = now;
          void checkEffects();
        }
        if (now - weatherAt > 5 * 60_000 || (now - weatherAt > 20_000 && weatherCell(traveller.pos.lng, traveller.pos.lat) !== weatherCellAt)) void checkWeather(now);
      }
      void pingRadar(); // a radar used earlier may still be running

      // ---- Other hunters, live --------------------------------------------
      // Each hunter announces where they are to their area's channel (about
      // once a second while moving, every 8 s standing still) and listens to
      // the areas around them. Positions shown here are for display only; the
      // server still checks every saved move.
      type OtherHunter = {
        entity: import("@/game/ThreeMapLayer").MapEntity;
        avatar: ReturnType<typeof models.buildAvatar>;
        to: { lng: number; lat: number; heading: number };
        mode: Mode;
        moving: boolean;
        seen: number;
        /** Stood on the same spot as others (or as us): drawn a step aside, in a ring, so no one hides another (metres east, north). */
        aside: { e: number; n: number };
      };
      // A crowd (owner, 14 Nov 2026: "in order not to over crowd the screen, we can add like 10 player on the screen at
      // once, then if they pass 10 indicate the count"): every hunter heard nearby is kept track of (`heard`), but only the
      // ten nearest are drawn (`others`; clanmates first), chosen again every second and a half as people move (one drawn
      // stays until three nearer ones pass it, so no one flickers); the chip says how many more there are.
      type HeardHunter = {
        name: string;
        look: AvatarLook;
        to: { lng: number; lat: number; heading: number };
        mode: Mode;
        moving: boolean;
        seen: number;
        /** The spots they sent, by their clock (Date.now() ms when sent), oldest first: drawn between them, a little behind. */
        trail: TrailSpot[];
        /** How long their last few took to arrive (our clock minus theirs): the smallest is their clock's offset. */
        lags: number[];
        lastSent: number;
        /** Our clock minus theirs, as drawn: eased towards the smallest lag, so a quick one doesn't make them lurch. */
        offset: number | null;
      };
      type TrailSpot = { t: number; lng: number; lat: number; heading: number };
      // Smooth, not jumping (owner, 23 Dec 2026: "when the other part moves, it is not smooth as me moving on my screen.
      // It skips, like jumping"): a hunter sends their spot about once a second, so the others are drawn this far in the
      // past, sliding at an even speed between the spots they sent (a late one doesn't make them stop and lurch).
      const OTHERS_DELAY_MS = 1300;
      function addSpot(h: HeardHunter, u: HunterUpdate, arrived: number) {
        // (an older app sends no time: its spots are timed as they arrive, and its offset is 0)
        const sent = typeof u.t === "number" && Number.isFinite(u.t) ? u.t : arrived;
        if (sent <= h.lastSent) return; // an older one, arriving late
        h.lastSent = sent;
        h.lags.push(arrived - sent);
        if (h.lags.length > 12) h.lags.shift();
        if (h.offset === null) h.offset = arrived - sent;
        let at = sent;
        const last = h.trail[h.trail.length - 1];
        // A jump (thrown 2 km, the end of a ride, back after a while): straight there, no slide across the map
        if (last && geo.distanceM([last.lng, last.lat], [u.lng, u.lat]) > 400) h.trail = [];
        const prev = h.trail[h.trail.length - 1];
        if (prev && at <= prev.t) at = prev.t + 1;
        h.trail.push({ t: at, lng: u.lng, lat: u.lat, heading: u.heading });
        while (h.trail.length > 2 && h.trail[1].t < sent - OTHERS_DELAY_MS - 4000) h.trail.shift();
      }
      /** Where a hunter is drawn at `rt` (their clock): between the two spots around it, or carried on a moment past the last. */
      function othersSpotAt(tr: TrailSpot[], rt: number): TrailSpot | null {
        if (!tr.length) return null;
        if (rt <= tr[0].t) return tr[0];
        for (let i = tr.length - 1; i > 0; i--) {
          const a = tr[i - 1];
          const b = tr[i];
          if (rt < a.t || rt > b.t) continue;
          const f = (rt - a.t) / Math.max(1, b.t - a.t);
          return { t: rt, lng: a.lng + (b.lng - a.lng) * f, lat: a.lat + (b.lat - a.lat) * f, heading: b.heading };
        }
        const b = tr[tr.length - 1];
        const a = tr[tr.length - 2];
        if (!a || b.t - a.t > 3000) return b;
        // Late: on along their way for up to 0.8 s more, then wait for them
        const f = Math.min(rt - b.t, 800) / Math.max(1, b.t - a.t);
        return { t: rt, lng: b.lng + (b.lng - a.lng) * f, lat: b.lat + (b.lat - a.lat) * f, heading: b.heading };
      }
      const heard = new Map<string, HeardHunter>();
      const others = new Map<string, OtherHunter>();
      const SHOW_MAX = 10;
      const HEARD_MAX = 300;
      let crowdAt = 0;
      // Clanmates (owner, 31 Oct 2026: "see each other on the map"): every one of them, wherever they are, as their own
      // hunter with a nameplate in the clan's colour (from the server every 20 s). One close enough to be seen live is
      // drawn by the live channel instead, and glides as they move.
      const clanmates = { colour: "", crest: "", ids: new Set<string>(), shown: new Map<string, import("@/game/ThreeMapLayer").MapEntity>() };
      async function pullClan() {
        const { data } = await supabase.rpc("clan_positions");
        const r = data as { ok: boolean; colour?: string; crest?: string; mates: { id: string; username: string; look: unknown; lng: number; lat: number }[] } | null;
        if (disposed || !r?.ok) return;
        clanmates.colour = r.colour ?? "";
        clanmates.crest = r.crest ?? "";
        clanmates.ids = new Set(r.mates.map((m) => m.id));
        setClan(r.colour ? { crest: r.crest ?? "🛡️", colour: r.colour } : null);
        for (const [id, entity] of clanmates.shown) {
          if (clanmates.ids.has(id) && !others.has(id)) continue;
          layer.remove(entity);
          clanmates.shown.delete(id);
        }
        for (const m of r.mates) {
          if (others.has(m.id)) continue;
          const known = clanmates.shown.get(m.id);
          if (known) {
            known.lng = m.lng;
            known.lat = m.lat;
            continue;
          }
          const avatar = models.buildAvatar(m.look ? normalizeLook(m.look) : lookForId(m.id));
          avatar.root.add(layer.billboard(models.makeNameplate(`${clanmates.crest} ${m.username}`.slice(0, 22), clanmates.colour)));
          clanmates.shown.set(m.id, layer.add({ object: avatar.root, lng: m.lng, lat: m.lat, heading: 0 }));
        }
      }
      void pullClan();
      const clanTimer = window.setInterval(() => void pullClan(), 20000);
      const areaChannels = new Map<string, import("@supabase/supabase-js").RealtimeChannel>();
      let myArea = "";
      let lastAnnounce = 0;

      function joinAreas(ax: number, ay: number) {
        const want = new Set<string>();
        for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) want.add(`${ax + dx}_${ay + dy}`);
        for (const [key, channel] of areaChannels) {
          if (want.has(key)) continue;
          void supabase.removeChannel(channel);
          areaChannels.delete(key);
        }
        for (const key of want) {
          if (areaChannels.has(key)) continue;
          const copied = copyChannels.get(key);
          if (copied) {
            // Already open for a Mirror copy: now one of the hunter's own nine, heard too
            copyChannels.delete(key);
            copied.on("broadcast", { event: "pos" }, ({ payload }) => seeHunter(payload as HunterUpdate));
            copied.on("broadcast", { event: "bye" }, ({ payload }) => dropHunter(String((payload as { id: string }).id)));
            areaChannels.set(key, copied);
            continue;
          }
          const channel = supabase.channel(`hunters:${key}`, { config: { private: true, broadcast: { self: false } } });
          channel.on("broadcast", { event: "pos" }, ({ payload }) => seeHunter(payload as HunterUpdate));
          channel.on("broadcast", { event: "bye" }, ({ payload }) => dropHunter(String((payload as { id: string }).id)));
          // Once connected, announce straight away (the first announcement may have gone out too early).
          channel.subscribe((status) => {
            if (status === "SUBSCRIBED" && key === myArea) lastAnnounce = 0;
          });
          areaChannels.set(key, channel);
        }
      }

      // Who's really near (security audit, 9 Nov 2026: anyone signed in could send a made-up hunter onto the maps around
      // them). A hunter heard on the live channel is drawn only if the server has them near (hunters_near), with the
      // name and look it has, within a kilometre and a half of where it last saw them; a Mirror's copies only while their
      // Mirror lasts. Asked when someone new is heard (at most every 4 s), and every 20 s while hunters are shown.
      type Confirmed = { name: string; look: AvatarLook; lng: number; lat: number; mirrored: boolean };
      let confirmed = new Map<string, Confirmed>();
      let confirmedAt = 0;
      let askingNear = false;
      async function confirmNear() {
        const now = performance.now();
        if (askingNear || now - confirmedAt < 4000) return;
        askingNear = true;
        confirmedAt = now;
        const { data } = await supabase.rpc("hunters_near");
        askingNear = false;
        const r = data as { ok: boolean; hunters?: { id: string; name: string; look: unknown; lng: number; lat: number; mirrored: boolean }[] } | null;
        if (disposed || !r?.ok || !r.hunters) return;
        confirmed = new Map(r.hunters.map((h) => [h.id, { name: h.name, look: normalizeLook(h.look), lng: h.lng, lat: h.lat, mirrored: h.mirrored }]));
        // Anyone shown the server doesn't have near (gone, cloaked, or never real): off the map
        for (const id of [...heard.keys()]) if (!confirmedFor(id)) dropHunter(id);
      }
      /** The server's word on a hunter heard (a Mirror's copy: by its own id, where the server walks it, while it lasts). */
      function confirmedFor(id: string) {
        const c = confirmed.get(id);
        return c && c.mirrored === /:m[12]$/.test(id) ? c : null;
      }

      function seeHunter(u: HunterUpdate) {
        if (disposed || !u || typeof u.id !== "string" || u.id === playerId || !Number.isFinite(u.lng) || !Number.isFinite(u.lat)) return;
        const c = confirmedFor(u.id);
        if (!c) {
          void confirmNear(); // someone new: ask the server (drawn from their next update if they're real)
          return;
        }
        if (geo.distanceM([c.lng, c.lat], [u.lng, u.lat]) > 1500) return; // not where the server has them
        u = { ...u, name: c.name, look: c.look, heading: Number.isFinite(u.heading) ? u.heading : 0 };
        const now = performance.now();
        const to = { lng: u.lng, lat: u.lat, heading: u.heading };
        const known = heard.get(u.id);
        if (known) {
          Object.assign(known, { to, mode: u.mode, moving: u.moving, seen: now });
          addSpot(known, u, Date.now());
          const o = others.get(u.id);
          if (o) Object.assign(o, { to, mode: u.mode, moving: u.moving, seen: now });
          return;
        }
        if (heard.size >= HEARD_MAX) return;
        const fresh: HeardHunter = { name: u.name, look: u.look, to, mode: u.mode, moving: u.moving, seen: now, trail: [], lags: [], lastSent: -Infinity, offset: null };
        addSpot(fresh, u, Date.now());
        heard.set(u.id, fresh);
        lastAnnounce = 0; // a newcomer: let them see us straight away too
        if (others.size < SHOW_MAX) drawHunter(u.id);
        else crowdAt = 0; // full: choose again (they may be nearer than someone drawn)
      }

      /** One of the hunters heard, drawn on the map. */
      function drawHunter(id: string) {
        const h = heard.get(id);
        if (!h || others.has(id)) return;
        const mate = clanmates.ids.has(id) && clanmates.colour;
        const far = clanmates.shown.get(id);
        if (far) {
          layer.remove(far);
          clanmates.shown.delete(id);
        }
        const avatar = models.buildAvatar(h.look);
        avatar.root.add(layer.billboard(models.makeNameplate(mate ? `${clanmates.crest} ${h.name}`.slice(0, 22) : String(h.name).slice(0, 20), mate || "#5B6475")));
        const entity = layer.add({ object: avatar.root, lng: h.to.lng, lat: h.to.lat, heading: h.to.heading });
        others.set(id, { entity, avatar, to: h.to, mode: h.mode, moving: h.moving, seen: h.seen, aside: { e: 0, n: 0 } });
      }
      /** Off the map, but still kept track of (one of the crowd beyond the nearest ten). */
      function undrawHunter(id: string) {
        const o = others.get(id);
        if (!o) return;
        layer.remove(o.entity);
        others.delete(id);
      }
      /** Gone (said bye, went quiet, or the server doesn't have them near). */
      function dropHunter(id: string) {
        undrawHunter(id);
        heard.delete(id);
      }

      /** Which ten are drawn: the nearest (clanmates first); and who stands where someone else does, a step aside. */
      function chooseCrowd() {
        const me = traveller.pos;
        const ranked = [...heard.entries()]
          .map(([id, h]) => ({ id, d: geo.distanceM([me.lng, me.lat], [h.to.lng, h.to.lat]) - (clanmates.ids.has(id) ? 1e7 : 0) }))
          .sort((a, b) => a.d - b.d);
        const keep = new Set(ranked.slice(0, SHOW_MAX + 3).map((r) => r.id)); // drawn ones stay a little longer
        for (const id of [...others.keys()]) if (!keep.has(id)) undrawHunter(id);
        // The nearest ten not drawn yet: into the room left, or in place of the furthest drawn one if clearly nearer than it
        // (15 m, or a tenth, nearer: two at about the same distance don't keep swapping)
        const want = ranked.slice(0, SHOW_MAX);
        const wanted = new Set(want.map((r) => r.id));
        const furthest = ranked.filter((r) => others.has(r.id) && !wanted.has(r.id)).reverse();
        for (const r of want) {
          if (others.has(r.id)) continue;
          if (others.size >= SHOW_MAX) {
            const f = furthest[0];
            if (!f || r.d > f.d - Math.max(15, Math.abs(f.d) * 0.1)) continue;
            furthest.shift();
            undrawHunter(f.id);
          }
          drawHunter(r.id);
        }
        // A step aside: anyone within a body's width of someone already placed (or of us) goes round them in a ring
        const step = 1.8 * layer.enlargement();
        const placed: { lng: number; lat: number }[] = [{ lng: me.lng, lat: me.lat }];
        const drawn = ranked.filter((r) => others.has(r.id));
        for (const r of drawn) {
          const o = others.get(r.id)!;
          const k = placed.filter((p) => geo.distanceM([p.lng, p.lat], [o.to.lng, o.to.lat]) < step).length;
          if (!k) o.aside = { e: 0, n: 0 };
          else {
            const ring = 1 + Math.floor((k - 1) / 6);
            const a = ((k - 1) % 6) * (Math.PI / 3) + (ring - 1) * (Math.PI / 6);
            o.aside = { e: Math.sin(a) * step * ring, n: Math.cos(a) * step * ring };
          }
          placed.push(o.to);
        }
      }

      // The Phantom Cloak keeps the hunter off everyone's map; the Mirror of Many shows three copies (Date.now() times).
      let cloakedUntil = 0;
      let mirroredUntil = 0;

      /**
       * Tell the hunters around (and the live show) where we are. `aboard`: on a bus, train, taxi or plane: only the show
       * hears it (owner, 3 Nov 2026: the broadcast's bus should be where the rider's own screen shows it); the hunters
       * around just see the hunter leave and arrive.
       */
      // ---- Motion for the broadcast (owner, 9 Nov 2026: "If a user picks a end location, we store that, and then travel
      // there on the broadcast… it is the action of the user on the frontend we use in the broadcast"; "We don't need frame
      // by frame, that makes it glitch"; "make sure this is not eating the supabase realtime usage"). As the original Loota
      // did (the route, when they set off, how long it takes, played by the same function on both screens): the way they
      // go along, stored once, and motion keyframes (when, by the server's clock; how far along it; the speed), written
      // only when going on at the last keyframe's speed would put them more than a metre off where they really are (as
      // multiplayer games do: setting off, a red light, a jam, sprint, slowing when tired) and every 10 s, saved in a
      // batch at most once a second by motion_put (no Realtime). The broadcast plays them a few seconds behind, between
      // keyframes it already has: smooth, and where they really were.
      // On a bus, train or plane, the way is the vehicle's own line and the keyframes how far along it the vehicle is (its
      // stops, lights and jams as on this screen: owner, 3 Nov 2026: "the bus on the broadcast is not like the bus in the
      // users"); `scale`: that line thinned for saving, against the full one the ride measures along.
      type MotionWay = { src: object; id: number; route: import("@/game/geo").Route; seg: number; sent: boolean; scale: number };
      let rideProgress: { s: number; at: number; v: number } | null = null; // the vehicle's speed, from its progress
      let motionWay: MotionWay | null = null;
      // [device ms, metres along, m/s, why slow: 0 nothing, 1 a red light, 2 slow traffic, 3 a go-slow], waiting to be saved
      // (owner, 9 Nov 2026: "so viewers can know the reason the slows down is because of the traffic or traffic light")
      let motionKeys: [number, number, number, number][] = [];
      let lastKey: { at: number; s: number; v: number; why: number } | null = null; // device ms
      let motionSaving = false;
      let motionSavedAt = 0;
      let motionOff = false; // the server has been told they're not on a way
      let motionAt = 0;
      // The server's ms − this device's ms: from the quickest of the first replies, then only nudged (2 ms a reply), so the
      // keyframes' times never jump (at a motorbike's pace on screen, 100 ms is 8 m)
      let serverSkew: number | null = null;
      let skewRtt = Infinity;
      let skewReplies = 0;
      async function motionSave(way: number | null, pts: [number, number][] | null, keys: [number, number, number, number][]) {
        motionSaving = true;
        const t0 = Date.now();
        const sent = serverSkew === null ? keys : keys.map(([t, m, v, why]) => [t + serverSkew!, m, v, why] as [number, number, number, number]);
        const { data } = await supabase.rpc("motion_put", { p_way: way, p_pts: pts, p_keys: sent, p_mode: traveller.mode });
        const t1 = Date.now();
        const r = data as { ok?: boolean; reason?: string; now?: number } | null;
        if (typeof r?.now === "number") {
          const sample = r.now - (t0 + t1) / 2;
          skewReplies++;
          if (serverSkew === null || (skewReplies <= 5 && t1 - t0 < skewRtt)) serverSkew = sample;
          else if (t1 - t0 < skewRtt * 1.5) serverSkew += Math.max(-2, Math.min(2, sample - serverSkew));
          skewRtt = Math.min(skewRtt, t1 - t0);
        }
        motionSaving = false;
        motionSavedAt = performance.now();
        return r;
      }
      // The clock first (and any way left from before cleared)
      if (huntId) void motionSave(null, null, []).then(() => (motionOff = true));
      function motionTick(now: number) {
        if (!huntId || now - motionAt < 100 || serverSkew === null) return;
        motionAt = now;
        const src: object | null = ride ?? (trip && !trip.straight ? trip : null);
        if (!src) {
          if (!motionOff && !motionSaving) {
            motionOff = true;
            motionWay = null;
            lastKey = null;
            motionKeys = [];
            void motionSave(null, null, []);
          }
          return;
        }
        if (!motionWay || motionWay.src !== src) {
          const full = ride ? (ride.trip.path as [number, number][]) : trip!.route.coords;
          // Thinned to keep it light (a long-distance bus's line is hundreds of km)
          let pts = thinPath(full, ride ? 2 : 0.5);
          for (let tol = 5; pts.length > 3500; tol *= 2) pts = thinPath(full, tol);
          pts = pts.map(([x, y]) => [Math.round(x * 1e6) / 1e6, Math.round(y * 1e6) / 1e6] as [number, number]);
          const route = geo.buildRoute(pts);
          const fullM = ride ? (ride.cum[ride.cum.length - 1] ?? 0) : 0;
          motionWay = { src, id: Math.floor(Math.random() * 1e15), route, seg: 0, sent: false, scale: ride && fullM > 0 ? route.total / fullM : 1 };
          lastKey = null;
          motionKeys = [];
          rideProgress = null;
        }
        const ms = Date.now();
        let along: number;
        let v: number;
        if (ride) {
          along = ride.s * motionWay.scale;
          // Its speed from its progress, smoothed (the ride moves it by its own timetable)
          const inst = rideProgress && ms > rideProgress.at ? (along - rideProgress.s) / ((ms - rideProgress.at) / 1000) : 0;
          v = rideProgress ? rideProgress.v + (inst - rideProgress.v) * 0.5 : 0;
          rideProgress = { s: along, at: ms, v };
        } else {
          const at = directions.progressOn(motionWay.route, traveller.pos, motionWay.seg);
          motionWay.seg = at.segment;
          if (at.off > 15) return; // off it for a moment (a new way comes when it's planned again)
          along = at.s;
          v = traveller.v;
        }
        // Where the broadcast will have them (on at the last keyframe's speed): a new one once that's a metre out
        const guess = lastKey ? lastKey.s + lastKey.v * ((ms - lastKey.at) / 1000) : 0;
        const why = ride ? 0 : redShown !== null ? 1 : jamHere === 2 ? 3 : jamHere === 1 ? 2 : 0;
        const changed =
          !lastKey ||
          (v < 0.3) !== (lastKey.v < 0.3) || // stopped, or moving again
          why !== lastKey.why ||
          Math.abs(along - guess) > 1 ||
          ms - lastKey.at > 10_000;
        // Stopping or moving on is saved at once (the broadcast must have it before it plays that moment); the rest at
        // most once a second
        const urgent = !!lastKey && ((v < 0.3) !== (lastKey.v < 0.3) || why !== lastKey.why);
        if (changed) {
          motionKeys.push([ms, Math.round(along * 10) / 10, Math.round(v * 10) / 10, why]);
          lastKey = { at: ms, s: along, v, why };
        }
        if (motionSaving || !motionKeys.length) return;
        if (!motionWay.sent || urgent || now - motionSavedAt > 1000) {
          const way = motionWay;
          const keys = motionKeys;
          motionKeys = [];
          motionOff = false;
          void motionSave(way.id, way.sent ? null : (way.route.coords as [number, number][]), keys).then((r) => {
            if (r?.ok) way.sent = true;
            else if (r?.reason === "way") way.sent = false; // the server lost it: the way again with the next ones
          });
        }
      }

      // ---- Scenes for the broadcast (owner, 9 Nov 2026: "how do we handle the road side event, like the police, or random
      // user stopping users… do we display the scene if user agrees either pumping a flat, refueling etc"). Each scene
      // gone into is saved (scene_start, scene_update; no Realtime): when it starts and ends, by the server's clock; how
      // it's built (the model maker and what it was given, where it stands and faces, who stands where); and what's
      // said, line by line, as EventScene says it. The broadcast builds the same scene a few seconds behind, the words as
      // captions.
      let sceneModel: { make: string; args: unknown[] } | null = null;
      /** A scene's model, built and noted (the broadcast builds the same one). */
      function built<A extends unknown[], R>(make: string, fn: (...args: A) => R, ...args: A): R {
        sceneModel = { make, args };
        return fn(...args);
      }
      // Lines: [ms, "them" | "you", what's said], and how it's played: [ms, "ask", the replies on offer (JSON)], [ms, "pick",
      // the reply picked], [ms, "game" | "move" | "result", JSON] (a roadside game)
      type SceneRec = {
        id: number | null;
        queue: [number, string, string][];
        said: number;
        asked: string;
        meta: object | null;
        ended: number | null;
        saving: boolean;
        /** The key's place, or a supply drop's puzzles: its puzzle lines are taken (worldTalk). */
        world: boolean;
        /** The scene's own token (a supply drop's), so an end sent for it never closes a newer one. */
        token: string | null;
        track: [number, number, number, number, number][];
        trackSaving: boolean;
        trackAt: number;
        /** The key's place: the last boards' answers, [server ms, the puzzle's box, the answers] (kept in its data). */
        board: [number, number, unknown][];
        /** A place's people and vehicle, as last saved ("pose" lines): placeStep. */
        pose: string;
        poseFlags: string;
        poseAt: number;
      };
      let sceneRec: SceneRec | null = null;
      const serverMs = () => Math.round(Date.now() + (serverSkew ?? 0));
      function sceneStarted(data: object) {
        if (!huntId || serverSkew === null) return;
        const kind = (data as { kind?: string }).kind;
        const rec: SceneRec = { id: null, queue: [], said: 0, asked: "", meta: null, ended: null, saving: true, world: kind === "keyworld" || kind === "drop", token: (data as { token?: string }).token ?? null, track: [], trackSaving: false, trackAt: 0, board: [], pose: "", poseFlags: "", poseAt: -Infinity };
        sceneRec = rec;
        void supabase.rpc("scene_start", { p_ms: serverMs(), p_data: data }).then(({ data: r }) => {
          rec.saving = false;
          rec.id = (r as { id?: number } | null)?.id ?? null;
          sceneFlush(rec);
        });
      }
      function sceneFlush(rec: SceneRec) {
        if (rec.id === null || rec.saving || (!rec.queue.length && !rec.meta && rec.ended === null)) return;
        rec.saving = true;
        const lines = rec.queue.splice(0, 50);
        const meta = rec.meta;
        rec.meta = null;
        const ended = rec.queue.length ? null : rec.ended; // the end after the last lines
        void supabase.rpc("scene_update", { p_id: rec.id, p_lines: lines.length ? lines : null, p_meta: meta, p_end: ended }).then(() => {
          rec.saving = false;
          if (ended === null) sceneFlush(rec);
          else rec.ended = null;
        });
      }
      const sceneTalk = (ev: Event) => {
        const rec = sceneRec;
        if (!rec) return;
        const d = (ev as CustomEvent<{ title: string; sign: string; them: string; lines: SceneLine[]; choices: string[] }>).detail;
        if (d.lines.length < rec.said) rec.said = 0; // a new conversation in the same place
        for (const l of d.lines.slice(rec.said)) rec.queue.push([serverMs(), l.who, l.text]);
        rec.said = d.lines.length;
        // The replies on offer, when there's a choice to make (not a lone "Go on")
        const asked = d.choices.length > 1 ? JSON.stringify(d.choices) : "";
        if (asked && asked !== rec.asked) rec.queue.push([serverMs(), "ask", asked]);
        rec.asked = asked;
        rec.meta = { title: d.title, sign: d.sign, keeperName: d.them };
        sceneFlush(rec);
      };
      window.addEventListener("loota:scene-talk", sceneTalk);
      const scenePick = (ev: Event) => {
        if (!sceneRec) return;
        sceneRec.queue.push([serverMs(), "pick", (ev as CustomEvent<{ label: string }>).detail.label]);
        sceneFlush(sceneRec);
      };
      const sceneMomentShown = (ev: Event) => {
        if (!sceneRec) return;
        const d = (ev as CustomEvent<{ type: string; data: unknown }>).detail;
        sceneRec.queue.push([serverMs(), d.type, typeof d.data === "string" ? d.data : JSON.stringify(d.data)]);
        sceneFlush(sceneRec);
      };
      window.addEventListener("loota:scene-pick", scenePick);
      // The key's place (QuarterScene, owner, 9 Nov 2026: step 3): a scene of its own (no model: the broadcast builds the
      // hunter's own arrangement of it), where they walk as its track, what they're told, the puzzles they open
      function trackFlush(rec: SceneRec) {
        if (rec.id === null || rec.trackSaving || !rec.track.length || performance.now() - rec.trackAt < 1000) return;
        rec.trackSaving = true;
        rec.trackAt = performance.now();
        const batch = rec.track.splice(0, 80);
        void supabase.rpc("scene_track", { p_id: rec.id, p_track: batch }).then(() => {
          rec.trackSaving = false;
        });
      }
      const worldTalk = (ev: Event) => {
        const d = (ev as CustomEvent<{ type: string; data?: unknown }>).detail;
        if (d.type === "start") {
          sceneEnded();
          sceneModel = null;
          sceneStarted(d.data as object);
          return;
        }
        const rec = sceneRec;
        if (!rec?.world) return;
        if (d.type === "end") {
          const token = (d.data as { token?: string } | undefined)?.token;
          if (token && token !== rec.token) return; // a supply drop's end, sent late: its scene is already over
          return sceneEnded();
        }
        if (d.type === "answers") {
          // The last ten (a few seconds: as far as the broadcast plays behind), in its data, replaced each time
          const b = d.data as { n: number; a: unknown };
          rec.board = [...rec.board, [serverMs(), b.n, b.a] as [number, number, unknown]].slice(-10);
          rec.meta = { board: rec.board };
          return sceneFlush(rec);
        }
        if (d.type === "at") {
          const a = d.data as { x: number; z: number; r: number; in: boolean };
          rec.track.push([serverMs(), a.x, a.z, a.r, a.in ? 1 : 0]);
          return trackFlush(rec);
        }
        rec.queue.push([serverMs(), d.type, typeof d.data === "string" ? d.data : JSON.stringify(d.data ?? null)]);
        sceneFlush(rec);
      };
      window.addEventListener("loota:world", worldTalk);
      window.addEventListener("loota:scene-moment", sceneMomentShown);
      function sceneEnded() {
        const rec = sceneRec;
        if (!rec) return;
        sceneRec = null;
        rec.ended = serverMs();
        sceneFlush(rec);
      }

      function announce(now: number, aboard = false) {
        if (Date.now() < cloakedUntil) return;
        const moving = aboard || traveller.v > 0.5;
        // The hunters around: once a second while moving (the live show reads the hunter's motion instead: motionTick).
        const toArea = !aboard && now - lastAnnounce >= (moving ? 1000 : 8000);
        if (!toArea) return;
        lastAnnounce = now;
        const { ax, ay } = liveArea(traveller.pos.lng, traveller.pos.lat);
        const key = `${ax}_${ay}`;
        if (key !== myArea) {
          myArea = key;
          joinAreas(ax, ay);
        }
        const update: HunterUpdate = {
          id: playerId,
          name: username,
          look: JSON.parse(lookKey) as AvatarLook,
          lng: traveller.pos.lng,
          lat: traveller.pos.lat,
          heading: traveller.heading,
          mode: traveller.mode,
          moving,
          sid: device.current ?? undefined,
          t: Date.now(),
        };
        // Only over the open connection: a channel still joining would send each update as a web request of its own
        const area = areaChannels.get(key);
        if (area?.state !== "joined") return;
        void area.send({ type: "broadcast", event: "pos", payload: update });
      }

      // Closing the tab or leaving the app: tell the others straight away (otherwise
      // they drop us after 15 s of silence). Coming back re-announces.
      const sayBye = () => void areaChannels.get(myArea)?.send({ type: "broadcast", event: "bye", payload: { id: playerId } });
      const leaving = () => {
        if (document.visibilityState === "hidden") sayBye();
        else lastAnnounce = 0;
      };
      window.addEventListener("pagehide", sayBye);
      document.addEventListener("visibilitychange", leaving);

      /** Glide other hunters towards their latest announced spot; drop ones gone quiet. */
      function moveOthers(now: number, dt: number, t: number) {
        if (heard.size && now - confirmedAt > 20000) void confirmNear();
        for (const [id, h] of heard) if (now - h.seen > 15000) dropHunter(id);
        if (now - crowdAt > 1500) {
          crowdAt = now;
          chooseCrowd();
        }
        // Drawn a little behind, between the spots they sent (othersSpotAt); the quick ease only softens small corrections.
        // Their clock against ours drifts towards the smallest lag seen at a tenth of real time at most (their speed on
        // screen changes by 10% at most while it does), or jumps if it's a second out.
        for (const h of heard.values()) {
          if (h.offset === null || !h.lags.length) continue;
          const want = Math.min(...h.lags);
          const gap = want - h.offset;
          h.offset = Math.abs(gap) > 1000 ? want : h.offset + Math.max(-100 * dt, Math.min(100 * dt, gap));
        }
        const k = Math.min(1, 10 * dt);
        for (const [id, o] of others) {
          const before = { lng: o.entity.lng, lat: o.entity.lat };
          const h = heard.get(id);
          const at = (h && h.offset !== null ? othersSpotAt(h.trail, Date.now() - h.offset - OTHERS_DELAY_MS) : null) ?? o.to;
          const toLng = at.lng + o.aside.e / (111320 * Math.cos((at.lat * Math.PI) / 180));
          const toLat = at.lat + o.aside.n / 110574;
          o.entity.lng += (toLng - o.entity.lng) * k;
          o.entity.lat += (toLat - o.entity.lat) * k;
          o.entity.heading = geo.turnTowards(o.entity.heading ?? at.heading, at.heading, Math.min(1, 6 * dt));
          const moved = geo.distanceM([before.lng, before.lat], [o.entity.lng, o.entity.lat]);
          // Legs going while they're really moving on screen (their own "moving" is 1.3 s ahead of where they're drawn)
          const going = dt > 0 && moved / dt > 0.4;
          models.animateAvatar(
            o.avatar,
            { mode: o.mode, phase: "idle", moving: going || (o.moving && moved > 0) ? 1 : 0, distance: moved / layer.enlargement() },
            dt,
            t,
          );
        }
      }

      // ---- Bus, train and plane --------------------------------------------
      // A trip is paid for on the server (start_trip), which also decides when it
      // leaves and arrives. Until it leaves, the hunter waits at the stop (and can
      // cancel); on the way the vehicle carries them along its path and the player
      // can't steer; at the end finish_trip puts them at the destination, on foot.
      /** A bus stop the bus passes, and what happens there (seeded by the trip, so a reload plays it the same). */
      type WayStop = {
        name: string;
        s: number; // metres along the path
        on: number; // passengers getting on
        off: number; // and off
        dwell: number; // ms stopped (0: drives straight past)
        at: number; // ms after leaving when the bus pulls in
        spawned: boolean;
      };
      /** Someone getting on or off at a stop. */
      type Rider = {
        entity: import("@/game/ThreeMapLayer").MapEntity;
        avatar: ReturnType<typeof models.buildAvatar>;
        from: LngLat;
        to: LngLat;
        walkFrom: number; // ms after leaving: walking between these times
        walkTo: number;
        gone: number; // removed after this
        hideAtEnd: boolean; // got on the bus
      };
      type Ride = {
        trip: TransitTrip;
        label: string; // where the player asked to go (a bus drops them at the stop nearest it)
        then: Place | null; // where they're headed after getting off: directions are mapped again on arrival
        way: { stops: WayStop[]; plan: RideSchedule } | null; // a bus's stops, and the jams and red lights on the way (bus or taxi), once loaded
        riders: Rider[];
        cum: number[];
        offset: number; // the server's clock minus this device's, in ms
        departs: number; // server-clock ms
        arrives: number;
        s: number; // metres along the path
        parts: import("@/game/ThreeMapLayer").MapEntity[]; // the bus, the train's carriages, or the plane
        plane: ReturnType<typeof models.makePlane> | null;
        finishing: boolean;
        lastTry: number;
        /** The Loota boat: metres along its way to the water's edge, where it waits while the hunter walks down (0: others). */
        shoreM: number;
      };
      let ride: Ride | null = null;
      // The rush for a crowded bus: the people waiting at the stop, and the questions under way.
      type CrowdMember = {
        entity: import("@/game/ThreeMapLayer").MapEntity;
        avatar: ReturnType<typeof models.buildAvatar>;
        spot: LngLat;
        door: LngLat;
        walk: number | null; // performance ms: squeezing onto the bus from then
      };
      type Rush = {
        id: number;
        questions: { q: string; choices: number[] }[];
        answers: number[]; // the choice's place, or -1 (too slow)
        marks: ("right" | "wrong" | "late" | "done")[];
        asked: number; // performance ms the current question was asked
        sending: boolean;
        outcome: NonNullable<Hud["rush"]>["outcome"];
        outcomeAt: number;
      };
      const RUSH_PER_S = 6;
      let crowd: CrowdMember[] = [];
      let rush: Rush | null = null;
      let lastRushTry = 0;
      let busLeftAt = 0; // performance ms: a full bus pulling off without the player
      let lastRushHud = "";
      const TRAIN_SCALE = 0.8;
      // A phone's narrow screen: the plane smaller, or it fills the view (owner, 28 Oct 2026: "the plane is too big on
      // mobile"; then, at 0.3 and 0.75, "too small"): halfway.
      const PLANE_GROUND_SCALE = small ? 0.38 : 0.45; // at the gate and on the runway, next to the hunter
      const PLANE_AIR_SCALE = small ? 1.05 : 1.4; // at cruising height, seen from far above

      function showRide(status: string, canCancel: boolean) {
        if (!ride) return;
        const info = TRANSIT[ride.trip.mode];
        const title = `${info.label} ${ride.trip.mode === "bus" ? "towards" : "to"} ${ride.label}`;
        const pass = canCancel && !!fastPassRelicId && !ride.trip.fastPass; // still waiting, and a Fast Pass in the bag
        // The distance left, counting down once moving (owner, 28 Oct 2026: "add the km countdown in the icon for travel").
        const metres = ride.s > 0 ? Math.max(0, ride.cum[ride.cum.length - 1] - ride.s) : null;
        const toGo =
          metres === null ? null : metres >= 10_000 ? `${Math.round(metres / 1000)} km` : metres >= 1000 ? `${(metres / 1000).toFixed(1)} km` : `${Math.round(metres / 50) * 50} m`;
        const to = ride.label;
        setHud((h) =>
          h.ride?.status === status && h.ride.canCancel === canCancel && h.ride.pass === pass && h.ride.title === title && h.ride.toGo === toGo && h.ride.to === to
            ? h
            : { ...h, ride: { icon: info.icon, title, status, canCancel, pass, toGo, to } },
        );
      }

      // Where the player was really headed (a bus drops them at the stop nearest it), kept per trip
      // on this device so a reload mid-ride still maps the rest of the way when they get off.
      const rideNoteKey = (tripId: string) => `loota:ride:${tripId}`;
      function rememberRide(tripId: string, label: string, then: Place | null) {
        try {
          localStorage.setItem(rideNoteKey(tripId), JSON.stringify({ label, then }));
        } catch {
          // private window or storage blocked: only a reload mid-ride loses the way on
        }
      }
      function recallRide(tripId: string): { label: string; then: Place | null } | null {
        try {
          const note = localStorage.getItem(rideNoteKey(tripId));
          return note ? (JSON.parse(note) as { label: string; then: Place | null }) : null;
        } catch {
          return null;
        }
      }
      function forgetRide(tripId: string) {
        try {
          localStorage.removeItem(rideNoteKey(tripId));
        } catch {
          // nothing to tidy
        }
      }

      function startRide(next: TransitTrip, label = next.to, then: Place | null = null) {
        endRide();
        // Resuming after a reload: what this device remembered about the trip.
        const note = then ? null : recallRide(next.id);
        if (note) {
          label = note.label;
          then = note.then;
        } else {
          rememberRide(next.id, label, then);
        }
        const at = { lng: next.path[0][0], lat: next.path[0][1] };
        const parts: import("@/game/ThreeMapLayer").MapEntity[] = [];
        let plane: Ride["plane"] = null;
        if (next.mode === "bus") parts.push(layer.add({ object: models.makeBus(), ...at, heading: 0 }));
        else if (next.mode === "taxi") parts.push(layer.add({ object: models.makeTaxi(), ...at, heading: 0 }));
        else if (next.mode === "boat") parts.push(layer.add({ object: models.makeBoat(), ...at, heading: 0 }));
        else if (next.mode === "train") {
          for (let i = 0; i < TRAIN_CARS; i++) parts.push(layer.add({ object: models.makeTrainCar(i === 0), ...at, heading: 0, scaleBy: TRAIN_SCALE }));
        } else {
          plane = models.makePlane();
          parts.push(layer.add({ object: plane.group, ...at, heading: 0, scaleBy: PLANE_GROUND_SCALE }));
        }
        for (const p of parts) p.object.visible = false;
        ride = {
          trip: next,
          label,
          then,
          way: null,
          riders: [],
          cum: cumulativeOf(next.path),
          offset: Date.parse(next.now) - Date.now(),
          departs: Date.parse(next.departsAt),
          arrives: Date.parse(next.arrivesAt),
          s: 0,
          parts,
          plane,
          finishing: false,
          lastTry: 0,
          shoreM: 0,
        };
        if (next.mode === "boat" && next.path.length >= 3) {
          // A way over the water: its first leg is the walk down to the boat, which waits at the second point
          ride.shoreM = Math.max(0, ride.cum[1] - 10);
        } else if (next.mode === "boat") {
          // (straight across, an older trip) Where the water starts on its way: the boat waits there
          const r = ride;
          const ends: [[number, number], [number, number]] = [next.path[0], next.path[next.path.length - 1]];
          void waterAlong(ends[0], ends[1])
            .then((w) => {
              const c = crossing(w, ends[0], ends[1]);
              if (ride === r && c.ok) r.shoreM = Math.max(0, c.shoreM - 10);
            })
            .catch(() => undefined);
        }
        traveller.v = 0;
        controls.current.go = false;
        setHud((h) => (h.stopHere ? { ...h, stopHere: null } : h));
        if ((next.mode === "bus" && next.metres <= BUS_RANGE_M) || next.mode === "taxi") void planRideWay(ride); // long-distance buses run express
      }

      // ---- The bus stops on the way: some passengers get off, others get on.
      /** A repeatable random sequence for one trip. */
      function seededRandom(text: string) {
        let h = 2166136261;
        for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
        return () => {
          h = Math.imul(h ^ (h >>> 15), 2246822507);
          h = Math.imul(h ^ (h >>> 13), 3266489909);
          h ^= h >>> 16;
          return (h >>> 0) / 4294967296;
        };
      }

      /**
       * A city bus's stops within 30 m of its path (not the first or last 150 m), in order; then for a bus or a
       * taxi, how it spends the ride: crawling through jams, waiting at stops and red lights.
       */
      async function planRideWay(r: Ride) {
        if (r.trip.mode === "taxi") {
          const plan = await trafficPlan(r, []);
          if (!disposed && ride === r) r.way = { stops: [], plan };
          return;
        }
        const path = r.trip.path;
        const lngs = path.map((p) => p[0]);
        const lats = path.map((p) => p[1]);
        const pad = 0.001;
        const { data } = await supabase
          .from("transit_stops")
          .select("name, lng, lat")
          .eq("kind", "bus")
          .gte("lng", Math.min(...lngs) - pad)
          .lte("lng", Math.max(...lngs) + pad)
          .gte("lat", Math.min(...lats) - pad)
          .lte("lat", Math.max(...lats) + pad)
          .limit(2000);
        if (disposed || ride !== r || !data) return;
        const total = r.cum[r.cum.length - 1];
        const k = 111320 * Math.cos((path[0][1] * Math.PI) / 180);
        const found: { name: string; s: number }[] = [];
        for (const st of data as { name: string; lng: number; lat: number }[]) {
          let best = { off: Infinity, s: 0 };
          for (let i = 1; i < path.length; i++) {
            const ax = path[i - 1][0] * k, ay = path[i - 1][1] * 110574;
            const bx = path[i][0] * k, by = path[i][1] * 110574;
            const px = st.lng * k, py = st.lat * 110574;
            const len2 = (bx - ax) ** 2 + (by - ay) ** 2 || 1e-9;
            const f = Math.max(0, Math.min(1, ((px - ax) * (bx - ax) + (py - ay) * (by - ay)) / len2));
            const off = Math.hypot(ax + f * (bx - ax) - px, ay + f * (by - ay) - py);
            if (off < best.off) best = { off, s: r.cum[i - 1] + f * (r.cum[i] - r.cum[i - 1]) };
          }
          if (best.off < 30 && best.s > 150 && best.s < total - 150) found.push({ name: st.name, s: best.s });
        }
        found.sort((a, b) => a.s - b.s);
        const stops: WayStop[] = [];
        const random = seededRandom(r.trip.id);
        const crowd = [0, 0, 1, 1, 1, 2, 2, 3];
        for (const st of found) {
          if (stops.length && st.s - stops[stops.length - 1].s < 150) continue; // the same stop on both sides of the road
          const on = crowd[Math.floor(random() * crowd.length)];
          const off = crowd[Math.floor(random() * crowd.length)];
          stops.push({ name: st.name, s: st.s, on, off, dwell: on + off ? 2500 + 700 * (on + off) : 0, at: 0, spawned: false });
        }
        // Stopping takes at most a third of the ride (the server fixed when it arrives): skip some stops if needed.
        const rideMs = r.arrives - r.departs;
        let stopped = stops.reduce((sum, st) => sum + st.dwell, 0);
        for (const st of [...stops].sort(() => random() - 0.5)) {
          if (stopped <= rideMs / 3) break;
          stopped -= st.dwell;
          st.dwell = 0;
          st.on = st.off = 0;
        }
        const plan = await trafficPlan(r, stops);
        if (disposed || ride !== r) return;
        for (const h of plan.holds) if (h.kind === "stop") stops[h.ref].at = h.at;
        r.way = { stops, plan };
      }

      /** The jams (as the map draws them) and the traffic lights along a ride, and the timings they make. */
      async function trafficPlan(r: Ride, stops: WayStop[]) {
        const path = r.trip.path as [number, number][];
        const keys = [...new Set(path.map(([lng, lat]) => roadCellKey(Math.floor(lng / ROAD_CELL_DEG), Math.floor(lat / ROAD_CELL_DEG))))];
        await Promise.all(keys.map((k) => ensureSquare(k)));
        const cells = keys.map((k) => roadSquares.get(k)).filter((c): c is RoadCellData => typeof c === "object");
        const total = r.cum[r.cum.length - 1] || 1;
        const rideMs = r.arrives - r.departs;
        const leaves = r.departs - r.offset; // on this device's clock, which the lights and jams follow
        const jams = jamsAlongPath(cells, path, r.cum, (s) => leaves + (s / total) * rideMs);
        const lights = signalsOnPath(await loadSignals(), path, r.cum).map((x) => ({ s: x.s, id: x.signal.group }));
        return planRide(r.cum, jams, stops.map((st) => ({ s: st.s, dwell: st.dwell })), lights, waitForGreen, leaves, rideMs);
      }

      /** Where the bus or taxi is `elapsed` ms after leaving: the stop or red light it's at, the next stop, the jam it's in. */
      function busAt(r: Ride, elapsed: number): { s: number; at: WayStop | null; next: WayStop | null; light: Hold | null; jam: number } {
        const way = r.way!;
        const p = rideAt(way.plan, r.cum, elapsed);
        const stop = (h: Hold | null) => (h?.kind === "stop" ? way.stops[h.ref] : null);
        return { s: p.s, at: stop(p.at), next: stop(p.nextStop), light: p.at?.kind === "signal" ? p.at : null, jam: p.jam };
      }

      /** A point `right` metres to the bus's right (the kerb) and `ahead` metres forward of `p`. */
      function besideBus(p: LngLat, heading: number, right: number, ahead: number): LngLat {
        const east = -Math.cos(heading) * right + Math.sin(heading) * ahead;
        const north = -Math.sin(heading) * right - Math.cos(heading) * ahead;
        return { lng: p.lng + east / (111320 * Math.cos((p.lat * Math.PI) / 180)), lat: p.lat + north / 110574 };
      }

      /** Passengers waiting at the kerb walk to the door and get on; those getting off walk away. */
      function moveRiders(r: Ride, elapsed: number, dt: number, t: number) {
        const way = r.way;
        if (!way) return;
        const enlarge = layer.enlargement();
        const path = r.trip.path;
        for (const st of way.stops) {
          if (!st.dwell || st.spawned || elapsed < st.at - 8000) continue;
          st.spawned = true;
          const { pos, segment } = alongPath(path, r.cum, st.s);
          const heading = geo.headingOf(path[segment - 1], path[segment]);
          const stop = { lng: pos[0], lat: pos[1] };
          const door = besideBus(stop, heading, 1.6 * enlarge, 1.5 * enlarge);
          const add = (look: string, from: LngLat, to: LngLat, walkFrom: number, walkTo: number, gone: number, hideAtEnd: boolean) => {
            const avatar = models.buildAvatar(lookForId(look));
            const entity = layer.add({ object: avatar.root, lng: from.lng, lat: from.lat, heading: geo.headingOf([from.lng, from.lat], [to.lng, to.lat]) });
            r.riders.push({ entity, avatar, from, to, walkFrom, walkTo, gone, hideAtEnd });
          };
          for (let i = 0; i < st.on; i++) {
            const kerb = besideBus(stop, heading, (3.2 + 0.9 * (i % 2)) * enlarge, (i - 1) * 1.4 * enlarge);
            const go = st.at + 300 + i * 500;
            add(`${r.trip.id}:${st.s}:on${i}`, kerb, door, go, go + Math.min(st.dwell * 0.6, 1800), go + Math.min(st.dwell * 0.6, 1800), true);
          }
          for (let i = 0; i < st.off; i++) {
            const away = besideBus(stop, heading, (5 + 1.2 * i) * enlarge, (i % 2 ? 2.5 : -2.5) * (1 + i) * enlarge);
            const go = st.at + 400 + i * 450;
            add(`${r.trip.id}:${st.s}:off${i}`, door, away, go, go + 2600, st.at + st.dwell + 6000, false);
          }
        }
        r.riders = r.riders.filter((rider) => {
          if (elapsed > rider.gone) {
            layer.remove(rider.entity);
            return false;
          }
          const f = Math.max(0, Math.min(1, (elapsed - rider.walkFrom) / Math.max(1, rider.walkTo - rider.walkFrom)));
          const walking = f > 0 && f < 1;
          const before = { lng: rider.entity.lng, lat: rider.entity.lat };
          rider.entity.lng = rider.from.lng + (rider.to.lng - rider.from.lng) * f;
          rider.entity.lat = rider.from.lat + (rider.to.lat - rider.from.lat) * f;
          // Those getting off only appear as they step out of the door.
          rider.entity.object.visible = rider.hideAtEnd ? f < 1 : elapsed >= rider.walkFrom;
          const stepM = geo.distanceM([before.lng, before.lat], [rider.entity.lng, rider.entity.lat]);
          models.animateAvatar(rider.avatar, { mode: "walk", phase: "idle", moving: walking ? 1 : 0, distance: stepM / enlarge }, dt, t);
          return true;
        });
      }

      function endRide() {
        if (!ride) return;
        for (const p of ride.parts) layer.remove(p);
        for (const rider of ride.riders) layer.remove(rider.entity);
        clearCrowd();
        rush = null;
        busLeftAt = 0;
        setHud((h) => (h.rush ? { ...h, rush: null } : h));
        ride = null;
        lampStale = true; // the lamp rested on the way: it looks around where you got off
        setHud((h) => (h.lounge ? { ...h, lounge: null } : h));
        me.object.visible = true;
        map.setMinZoom(GAME_ZOOM); // back to the one zoom players play at
        setHud((h) => ({ ...h, ride: null }));
      }

      /** Put the vehicle (each carriage of a train) `s` metres along its path. */
      function placeRide(r: Ride, s: number, dt: number, jump: boolean) {
        const path = r.trip.path;
        const spacing = models.TRAIN_CAR_SPACING * layer.enlargement() * TRAIN_SCALE;
        if (r.parts.length > 1) {
          // A train (owner, 8 Nov 2026: "the coaches are disjointed when it does"): every carriage on the track, end to
          // end (at the station too, not one on top of the other), each lined up with the track under it, from its back
          // to its front; turning a carriage a little each frame left them pointing off the track on the bends.
          const total = r.cum[r.cum.length - 1];
          const length = Math.min(total, (r.parts.length - 1) * spacing);
          const lead = length + (Math.min(total, s) / Math.max(1, total)) * (total - length);
          const half = Math.min(spacing / 2, total / 2);
          r.parts.forEach((part, i) => {
            const at = Math.max(0, lead - i * spacing);
            const pos = alongPath(path, r.cum, at).pos;
            const back = alongPath(path, r.cum, Math.max(0, at - half)).pos;
            const front = alongPath(path, r.cum, Math.min(total, at + half)).pos;
            part.lng = pos[0];
            part.lat = pos[1];
            if (back[0] !== front[0] || back[1] !== front[1]) part.heading = geo.headingOf(back, front);
          });
          return;
        }
        r.parts.forEach((part, i) => {
          const { pos, segment } = alongPath(path, r.cum, Math.max(0, s - i * spacing));
          const heading = geo.headingOf(path[segment - 1], path[segment]);
          part.lng = pos[0];
          part.lat = pos[1];
          part.heading = jump || part.heading === undefined ? heading : geo.turnTowards(part.heading, heading, Math.min(1, 6 * dt));
        });
      }

      /** The map's water layers (sea, lagoons, rivers drawn as areas), found once. */
      let waterLayers: string[] | null = null;
      /**
       * For the waves round the Loota boat: whether a spot round it, in the boat's own units, is over water on the map
       * (so no foam is drawn on the shore).
       */
      function overWater(boat: import("@/game/ThreeMapLayer").MapEntity) {
        if (!waterLayers) waterLayers = (map.getStyle()?.layers ?? []).filter((l) => l.type === "fill" && "source-layer" in l && l["source-layer"] === "water").map((l) => l.id);
        const layers = waterLayers;
        if (!layers.length) return undefined; // (can't tell: the foam shows)
        const h = boat.heading ?? 0;
        const k = layer.enlargement() * (boat.scaleBy ?? 1); // metres a unit
        return (x: number, z: number) => {
          // The layer turns a model by its heading about the up axis; +x east, +z south
          const east = (x * Math.cos(h) + z * Math.sin(h)) * k;
          const south = (-x * Math.sin(h) + z * Math.cos(h)) * k;
          const lat = boat.lat - south / 110574;
          const lng = boat.lng + east / (111320 * Math.cos((boat.lat * Math.PI) / 180));
          const p = map.project([lng, lat]);
          const c = map.getCanvas();
          if (p.x < 0 || p.y < 0 || p.x > c.clientWidth || p.y > c.clientHeight) return false;
          return map.queryRenderedFeatures([p.x, p.y], { layers }).length > 0;
        };
      }

      /** One frame of a trip. True while the vehicle is on its way (the hunter is aboard). */
      function rideStep(now: number, dt: number) {
        const r = ride!;
        const info = TRANSIT[r.trip.mode];
        const serverNow = Date.now() + r.offset;
        const total = r.cum[r.cum.length - 1];
        rushTick(now);
        const rushing = r.trip.mode === "bus" && r.trip.rush === "pending";
        if (serverNow < r.departs || rushing) {
          // Waiting at the stop (or checking in). The bus or train pulls in for the last few seconds; the plane waits at the gate.
          const left = (r.departs - serverNow) / 1000;
          if (rushing && !crowd.length && !rush) spawnCrowd(r);
          if (busLeftAt && now - busLeftAt < 4000) {
            // The full bus pulls off without the player.
            placeRide(r, ((now - busLeftAt) / 4000) ** 2 * Math.min(200, total), dt, false);
            for (const p of r.parts) p.object.visible = true;
          } else {
            busLeftAt = 0;
            placeRide(r, r.shoreM, dt, true); // (a boat at the water's edge)
            if (r.trip.mode === "boat") models.boatSwell(r.parts[0].object, now / 1000, false, overWater(r.parts[0]));
            // The bus or train pulls in for the last few seconds; the plane is at the gate for the last 20 (boarding).
            for (const p of r.parts) p.object.visible = left < (r.trip.mode === "plane" ? 20 : 6) || (rushing && left <= 0);
          }
          crowdStep(now, dt, now / 1000);
          if (rushing && left <= 3 && !rush && !busLeftAt && now - lastRushTry > 1500) void beginRush(r, now);
          if (r.trip.mode === "plane") {
            const lounge: LoungeView = { id: r.trip.id, from: r.trip.from, to: r.trip.to, left: Math.max(0, Math.ceil(left)) };
            setHud((h) => (h.lounge?.id === lounge.id && h.lounge.left === lounge.left ? h : { ...h, lounge }));
          }
          showRide(
            rushing
              ? left > 0
                ? `A crowd is waiting for this bus · it comes in ${clock(left)}: get ready to push!`
                : "The bus is here: push through the crowd!"
              : `${r.trip.mode === "plane" ? "Check-in and boarding" : info.wait} · leaves in ${clock(left)}`,
            true,
          );
          return false;
        }
        if (r.s === 0) {
          clearCrowd(); // the rest squeezed on too
          setHud((h) => (h.lounge ? { ...h, lounge: null } : h)); // boarded: off to the plane
          // Leaving: the camera may pull back for a fast trip (the player still can't zoom), and street names stop.
          map.setMinZoom(8);
          setHud((h) => ({ ...h, street: null, services: { fuel: null, food: null } }));
        }
        const f = Math.min(1, (serverNow - r.departs) / Math.max(1, r.arrives - r.departs));
        const bus = r.way ? busAt(r, serverNow - r.departs) : null;
        r.s = Math.max(1e-6, bus ? bus.s : (r.trip.mode === "train" ? trainAlong(f) : f) * total);
        if (bus) moveRiders(r, serverNow - r.departs, dt, now / 1000);
        // The Loota boat waits at the water's edge while the hunter walks down to it
        const toBoat = r.s < r.shoreM;
        placeRide(r, Math.max(r.s, r.shoreM), dt, false);
        for (const p of r.parts) p.object.visible = true;
        me.object.visible = toBoat;
        if (r.trip.mode === "boat") models.boatSwell(r.parts[0].object, now / 1000, !toBoat && r.s < total, overWater(r.parts[0])); // waves on the water
        const lead = r.parts[0];
        if (toBoat) {
          const { pos, segment } = alongPath(r.trip.path, r.cum, r.s);
          traveller.pos = { lng: pos[0], lat: pos[1] };
          traveller.heading = geo.headingOf(r.trip.path[segment - 1], r.trip.path[segment]);
        } else {
          traveller.pos = { lng: lead.lng, lat: lead.lat };
          traveller.heading = lead.heading ?? traveller.heading;
        }
        if (r.plane) {
          // Climb after take-off and descend to land, nose up then down.
          const edge = Math.min(r.s, total - r.s);
          const height = Math.min(1, edge / 20000);
          r.plane.body.position.y = 1.6 + 8 * height * height * (3 - 2 * height);
          // Bigger as the camera pulls back, so it stays easy to see.
          const k = Math.min(1, edge / 40000);
          lead.scaleBy = PLANE_GROUND_SCALE + (PLANE_AIR_SCALE - PLANE_GROUND_SCALE) * k * k * (3 - 2 * k);
          r.plane.body.rotation.x = height < 1 ? (r.s < total / 2 ? -0.12 : 0.1) : 0;
        }
        // Through many red lights a bus or taxi may get there a little after the server's time (never before).
        const endsAt = r.departs + Math.max(r.arrives - r.departs, r.way?.plan.ends ?? 0);
        const left = clock((endsAt - serverNow) / 1000);
        // Held up: a red light, or a jam on this stretch.
        const traffic = bus?.light ? "🚦 Red light · " : bus?.jam === 2 ? "Go-slow · " : bus?.jam === 1 ? "Slow traffic · " : "";
        if (bus?.at) {
          const { name, off, on } = bus.at;
          showRide(`Stopped at ${name} · ${off} getting off, ${on} getting on`, false);
        } else if (r.trip.mode === "bus") {
          showRide(`${traffic}${bus?.next && !traffic ? `Next stop: ${bus.next.name} · ` : ""}you get off at ${r.trip.to} in ${left}`, false);
        } else {
          showRide(`${traffic}${r.trip.mode === "plane" ? "Lands" : "Arrives"} in ${left} · ${geo.formatDistance(total - r.s)} to go`, false);
        }
        if (f >= 1 && serverNow >= endsAt && !r.finishing && now - r.lastTry > 2000) void finishRide(now);
        return true;
      }

      // ---- The bus rush (night, rush hour): the crowd, quick questions, the surge to the door ----
      /** People waiting at the kerb for the same bus (more at night), facing the road. */
      function spawnCrowd(r: Ride) {
        const path = r.trip.path;
        const stop = { lng: path[0][0], lat: path[0][1] };
        const heading = geo.headingOf(path[0], path[1]);
        const enlarge = layer.enlargement();
        const tries = r.trip.rushTries ?? 0;
        const random = seededRandom(`${r.trip.id}:crowd:${tries}`);
        const count = (isNight(Date.now(), stop.lng, stop.lat) ? 7 : 5) + Math.floor(random() * 4);
        const door = besideBus(stop, heading, 1.6 * enlarge, 1.5 * enlarge); // (the player waits among them: busKerb)
        for (let i = 0; i < count; i++) {
          const spot = besideBus(stop, heading, (2.8 + random() * 2.6) * enlarge, (random() * 10 - 5) * enlarge);
          const avatar = models.buildAvatar(lookForId(`${r.trip.id}:crowd:${tries}:${i}`));
          const entity = layer.add({ object: avatar.root, lng: spot.lng, lat: spot.lat, heading: geo.headingOf([spot.lng, spot.lat], [door.lng, door.lat]) });
          crowd.push({ entity, avatar, spot, door, walk: null });
        }
      }

      function clearCrowd() {
        for (const c of crowd) layer.remove(c.entity);
        crowd = [];
      }

      /** Idle at the kerb, or squeezing to the door and in. */
      function crowdStep(now: number, dt: number, t: number) {
        const enlarge = layer.enlargement();
        crowd = crowd.filter((c) => {
          let moving = 0;
          let stepM = 0;
          if (c.walk !== null && now >= c.walk) {
            const f = Math.min(1, (now - c.walk) / 1300);
            const before: [number, number] = [c.entity.lng, c.entity.lat];
            c.entity.lng = c.spot.lng + (c.door.lng - c.spot.lng) * f;
            c.entity.lat = c.spot.lat + (c.door.lat - c.spot.lat) * f;
            if (f >= 1) {
              layer.remove(c.entity);
              return false;
            }
            moving = 1.4; // pushing
            stepM = geo.distanceM(before, [c.entity.lng, c.entity.lat]);
          }
          models.animateAvatar(c.avatar, { mode: "walk", phase: "idle", moving, distance: stepM / enlarge }, dt, t);
          return true;
        });
      }

      /** `n` more of the crowd squeeze onto the bus, one after another. */
      function surge(n: number, now: number) {
        let k = 0;
        for (const c of crowd) {
          if (k >= n) break;
          if (c.walk !== null) continue;
          c.walk = now + k * 350;
          k++;
        }
      }

      /** The answer to a rush question, worked out from it (the server checks the real one). */
      function rushAnswerOf(q: string): number | null {
        let m = /^(\d+) \+ (\d+)$/.exec(q);
        if (m) return +m[1] + +m[2];
        m = /^(\d+) − (\d+)$/.exec(q);
        if (m) return +m[1] - +m[2];
        m = /^(\d+) × (\d+)$/.exec(q);
        if (m) return +m[1] * +m[2];
        m = /^Half of (\d+)$/.exec(q);
        if (m) return +m[1] / 2;
        m = /^(\d+), (\d+), (\d+), (\d+), \?$/.exec(q);
        if (m) return +m[4] + (+m[4] - +m[3]);
        return null;
      }

      async function beginRush(r: Ride, now: number) {
        lastRushTry = now;
        const { data } = await supabase.rpc("bus_rush_start");
        const res = data as {
          ok: boolean;
          reason?: string;
          rush?: { id: number; questions: { q: string; choices: number[] }[] };
        } | null;
        if (disposed || ride !== r || rush) return;
        if (!res?.ok || !res.rush) {
          if (res?.reason === "no_rush") r.trip = { ...r.trip, rush: null }; // nothing to push for: on you get
          return; // not yet (clocks differ): again shortly
        }
        rush = { id: res.rush.id, questions: res.rush.questions, answers: [], marks: [], asked: performance.now(), sending: false, outcome: null, outcomeAt: 0 };
      }

      function rushAnswer(choice: number) {
        const ru = rush;
        if (!ru || ru.sending || ru.outcome || ru.answers.length >= ru.questions.length) return;
        const now = performance.now();
        const q = ru.questions[ru.answers.length];
        ru.answers.push(choice);
        const expected = rushAnswerOf(q.q);
        const mark = choice < 0 ? "late" : expected === null ? "done" : q.choices[choice] === expected ? "right" : "wrong";
        ru.marks.push(mark);
        // The crowd surges: a right answer, you hold your place; a wrong or late one, more cut in ahead of you.
        surge(mark === "right" ? 1 : 2, now);
        ru.asked = now;
        if (ru.answers.length >= ru.questions.length) void sendRush(ru);
      }

      async function sendRush(ru: Rush) {
        ru.sending = true;
        const r = ride;
        const { data } = await supabase.rpc("bus_rush_answer", { p_rush: ru.id, p_choices: ru.answers });
        const res = data as { ok: boolean; reason?: string; boarded?: boolean; score?: number; of?: number; trip?: TransitTrip } | null;
        if (disposed || !r || ride !== r || rush !== ru) return;
        const now = performance.now();
        if (!res?.ok || !res.trip) {
          rush = null; // the bus went (another tab), or a hiccup: a new rush for the next one
          return;
        }
        r.trip = res.trip;
        r.offset = Date.parse(res.trip.now) - Date.now();
        r.departs = Date.parse(res.trip.departsAt);
        r.arrives = Date.parse(res.trip.arrivesAt);
        r.way = null;
        void planRideWay(r); // its stops, jams and lights at the new time
        const next = res.boarded ? null : Math.max(0, Math.round((r.departs - (Date.now() + r.offset)) / 1000));
        ru.outcome = { boarded: !!res.boarded, score: res.score ?? 0, of: res.of ?? ru.questions.length, next };
        ru.outcomeAt = now;
        if (res.boarded) {
          surge(crowd.length, now); // the rest pile in behind you
          say(`You squeezed in! (${res.score} of ${res.of}). Off you go.`);
        } else {
          busLeftAt = now; // the full bus pulls off
          clearCrowd();
          say(`The bus filled up before you got to the door (${res.score} of ${res.of}). Next bus in ${clock(next ?? 0)}: you'll have to push again.`, true);
        }
      }

      /** The rush's clock: each question 6 s; the strip on screen; the outcome shown for a few seconds. */
      function rushTick(now: number) {
        const ru = rush;
        if (!ru) return;
        let view: Hud["rush"];
        if (ru.outcome) {
          if (now - ru.outcomeAt > 4000) {
            rush = null;
            lastRushHud = "";
            setHud((h) => ({ ...h, rush: null }));
            return;
          }
          view = { q: "", choices: [], index: ru.questions.length, total: ru.questions.length, left: 0, per: RUSH_PER_S, marks: ru.marks, outcome: ru.outcome };
        } else {
          const index = ru.answers.length;
          if (index < ru.questions.length && (now - ru.asked) / 1000 >= RUSH_PER_S) {
            rushAnswer(-1); // too slow
            return;
          }
          const q = ru.questions[Math.min(index, ru.questions.length - 1)];
          const left = index < ru.questions.length ? Math.max(0, Math.round((RUSH_PER_S - (now - ru.asked) / 1000) * 10) / 10) : 0;
          view = { q: q.q, choices: q.choices, index, total: ru.questions.length, left, per: RUSH_PER_S, marks: ru.marks, outcome: null };
        }
        const key = JSON.stringify(view);
        if (key === lastRushHud) return;
        lastRushHud = key;
        setHud((h) => ({ ...h, rush: view }));
      }

      /** How close the camera is during a trip: as in play for a bus, further back for a train, high above for a flight. */
      function rideZoom() {
        if (ride?.trip.mode === "taxi") return GAME_ZOOM; // a taxi: as close as driving your own car (owner, 14 Nov 2026: "normal speed like the person is driving a car")
        if (ride && ride.trip.mode === "bus") {
          // Pulled back as far as its speed between stops needs: a steady pace on the screen (owner, 9 Nov 2026)
          const rideMs = ride.arrives - ride.departs;
          const plan = ride.way?.plan;
          // (a long-distance bus runs express, at an even speed; a city bus or taxi not yet planned: about half again its average)
          const cruise = plan ? plan.perMs * 1000 : ((ride.cum[ride.cum.length - 1] ?? 0) / Math.max(1, rideMs / 1000)) * (ride.trip.metres > BUS_RANGE_M ? 1 : 1.5);
          const elapsed = Date.now() - (ride.departs - ride.offset);
          return busZoom(cruise, elapsed, (plan?.ends ?? rideMs) - elapsed, traveller.pos.lat, GAME_ZOOM);
        }
        if (!ride || ride.s === 0) return GAME_ZOOM;
        // Pulled back as far as its speed needs, a steady pace on the screen (owner, 8 Nov 2026: "It moves too fast").
        if (ride.trip.mode === "train") return trainZoom(ride.cum[ride.cum.length - 1], (ride.arrives - ride.departs) / 1000, ride.s, traveller.pos.lat, GAME_ZOOM - 1);
        const total = ride.cum[ride.cum.length - 1];
        const k = Math.min(1, Math.min(ride.s, total - ride.s) / 40000);
        return GAME_ZOOM - 7 * k * k * (3 - 2 * k);
      }

      async function finishRide(now: number) {
        const r = ride;
        if (!r) return;
        r.finishing = true;
        r.lastTry = now;
        const { data } = await supabase.rpc("finish_trip");
        if (disposed || ride !== r) return;
        const result = data as { ok: boolean; reason?: string; lng?: number; lat?: number; name?: string } | null;
        if (result?.ok) arrive(result.lng!, result.lat!, result.name!, r.trip.mode, r.then);
        else if (result?.reason === "no_trip") arrive(r.trip.toLng, r.trip.toLat, r.trip.to, r.trip.mode, r.then); // ended elsewhere (another tab)
        else r.finishing = false; // not quite yet (clocks differ) or a network hiccup: try again shortly
      }

      function arrive(lng: number, lat: number, name: string, mode: TransitTrip["mode"], then: Place | null) {
        if (ride) forgetRide(ride.trip.id);
        endRide();
        traveller.pos = { lng, lat };
        traveller.v = 0;
        saved = { lng, lat };
        // (The server allows the hop from the stop onto the nearest road: save_position, trip_arrival_hop.)
        // New surroundings: their roads, finds and stops.
        network = null;
        onRoad = null;
        builtFrom = "";
        lastNetworkCheck = 0;
        if (mode === "plane") {
          snapReachM = 3000; // the server allows this hop too (save_position)
          landedUntil = performance.now() + 45_000;
        }
        buildRoads();
        lastSync = performance.now();
        void syncWorld();
        void refreshNear();
        const getOff = `${mode === "plane" ? "Landed" : mode === "bus" ? "Off the bus" : mode === "boat" ? "Ashore" : "You've arrived"} at ${name}.`;
        const onFoot = then ? geo.distanceM([lng, lat], [then.lng, then.lat]) : 0;
        if (then && onFoot > 30) {
          // The rest of the way, on foot: mapped once the hunter is on a road that leads somewhere (owner, 11 Nov 2026,
          // landed at Agra: "a random line was drawn that the avatar cannot even pass… use the path around the airport
          // that leads to the main road"). Mapped from where they were set down (a plane's: the middle of the airfield),
          // it began across the runways, then they were put out on the public road, off it, and paced to and fro.
          say(`${getOff} ${then.name} is ${geo.formatDistance(onFoot)} away on foot: follow the blue line.`);
          restOfTheWay = { to: { lng: then.lng, lat: then.lat }, name: then.name, since: performance.now() };
        } else {
          say(`${getOff} You're on foot again.`);
        }
      }

      /** The rest of the way after getting off, waiting for the hunter to be on a road that leads somewhere (or 30 s). */
      let restOfTheWay: { to: LngLat; name: string; since: number } | null = null;
      function mapTheRestOfTheWay(now: number) {
        const r = restOfTheWay;
        if (!r) return;
        const out = !!network && !!onRoad && !roads.cutOffEdges(network)[onRoad.edge];
        if (!out && now - r.since < 30_000) return;
        restOfTheWay = null;
        void planDirections(r.to, r.name, true);
      }

      async function resumeTrip() {
        const { data } = await supabase.rpc("my_trip");
        if (!disposed && data && !ride) startRide(data as TransitTrip);
      }
      void resumeTrip();

      async function cancelTrip() {
        if (!ride) return;
        const { data } = await supabase.rpc("cancel_trip");
        const result = data as { ok: boolean; reason?: string; balance?: number } | null;
        if (disposed || !result) return;
        if (result.ok) {
          endRide();
          setHud((h) => ({ ...h, coins: result.balance ?? h.coins }));
          say("Trip cancelled. Your fare has been refunded.");
          void refreshNear();
        } else if (result.reason === "left") {
          say("Too late: it has already left.");
        } else if (result.reason === "no_trip") {
          endRide();
        }
      }

      // Stops near the hunter: what the transport button offers, refreshed as they move.
      let near: TransitNear | null = null;
      let nearAt = -Infinity;
      let nearFrom: LngLat | null = null;
      let nearSafeM = 20; // how far the hunter can go before a stop could come within reach (see nearTick)
      let nearAsking = 0;
      async function refreshNear(): Promise<TransitNear | null> {
        const from = { ...traveller.pos };
        nearAt = performance.now();
        nearFrom = from;
        nearAsking++;
        const [{ data }, { data: parks }, { data: stations }] = await Promise.all([
          supabase.rpc("transit_near", { p_lng: from.lng, p_lat: from.lat }),
          supabase
            .from("transit_stops")
            .select("id, kind, name, lng, lat, line_id, code, park, city, country")
            .eq("kind", "bus")
            .eq("park", true)
            .gte("lng", from.lng - 0.5)
            .lte("lng", from.lng + 0.5)
            .gte("lat", from.lat - 0.5)
            .lte("lat", from.lat + 0.5),
          supabase.rpc("stops_near", { p_kind: "train", p_lng: from.lng, p_lat: from.lat, p_limit: 20 }),
        ]).finally(() => nearAsking--);
        if (disposed || !data) return near;
        near = data as TransitNear;
        // Only what's within reach of here: in the United States the nearest train was a Nigerian one, 12,457 km off
        // (owner, 27 Oct 2026: "the bus, train should work according to the country not showing nigeria").
        if ((near.nearest.train?.metres ?? 0) > 100_000) delete near.nearest.train;
        if ((near.nearest.bus?.metres ?? 0) > 50_000) delete near.nearest.bus;
        near.parkWord = words().park;
        const here: [number, number] = [from.lng, from.lat];
        const withMetres = ((parks ?? []) as Omit<TransitStop, "metres" | "line">[]).map((p) => ({ ...p, line: null, metres: Math.round(geo.distanceM(here, [p.lng, p.lat])) }));
        near.park = withMetres.sort((a, b) => a.metres - b.metres)[0] ?? null;
        const lines = new Map<string, TransitStop>();
        for (const st of (stations ?? []) as TransitStop[]) if (st.line_id && st.metres < 100_000 && !lines.has(st.line_id)) lines.set(st.line_id, st);
        near.lines = [...lines.values()];
        nearSafeM = transitSafeM(near, from);
        const at = (["plane", "train", "bus"] as const).map((k) => near!.here.find((st) => st.kind === k)).find(Boolean);
        stopChip = at ? { icon: TRANSIT[at.kind].icon, label: at.kind === "plane" ? "Fly from here" : `Take a ${at.kind}` } : null;
        showStopChip();
        return near;
      }
      /**
       * How far from `from` the hunter can go before any stop could come within the server's reach of them (transit_near:
       * a bus stop 40 m, a motor park or a train station 150 m, an airport 2 km, a ticket desk 60 m). Every stop of a kind
       * is at least as far as the nearest of it, so the nearest of each kind sets it. At a stop already: 20 m, as before,
       * so its button goes as soon as they walk off. At most 400 m, so the panel's distances stay near the truth.
       */
      function transitSafeM(n: TransitNear, from: LngLat) {
        if (n.here.length) return 20;
        const reach: Record<string, number> = { bus: 40, train: 150, plane: 2000 };
        let safe = 400;
        // The nearest motor park (a bus stop reached from 150 m), wherever it is among the bus stops
        if (n.park) safe = Math.min(safe, n.park.metres - 150);
        for (const st of Object.values(n.nearest)) {
          if (!st) continue;
          safe = Math.min(safe, st.metres - (st.park ? 150 : (reach[st.kind] ?? 2000)));
          if (st.desk_lng != null && st.desk_lat != null) safe = Math.min(safe, geo.distanceM([from.lng, from.lat], [st.desk_lng, st.desk_lat]) - 60);
        }
        return Math.max(20, safe);
      }
      function nearTick(now: number) {
        if (ride || now - nearAt < 3000) return;
        const moved = nearFrom ? geo.distanceM([nearFrom.lng, nearFrom.lat], [traveller.pos.lng, traveller.pos.lat]) : Infinity;
        // Asked again only once a stop could be within reach (stops don't move): the same buttons as asking every 20 m,
        // with far fewer questions; never a second while one is on its way (owner, 21 Dec 2026: the server froze).
        if (!nearAsking && (moved > nearSafeM || now - nearAt > 90_000)) void refreshNear();
        countryTick();
      }

      // ---- The country the hunter is in: its words, people's names and radio (src/game/locale.ts) ------------------
      let countryFrom: LngLat | null = null;
      let countryAsking = false;
      function countryTick() {
        const here = traveller.pos;
        if (countryAsking || (countryFrom && geo.distanceM([countryFrom.lng, countryFrom.lat], [here.lng, here.lat]) < 20_000)) return;
        countryAsking = true;
        if (!countryFrom) setCountry(inNigeria(here) ? "NG" : "ZZ"); // until the answer: Nigeria's flavour only in Nigeria
        countryFrom = { ...here };
        void fetch(`/api/world/country?lng=${here.lng}&lat=${here.lat}`)
          .then((r) => (r.ok ? (r.json() as Promise<{ code: string | null }>) : null))
          .then((c) => {
            if (c && !disposed) {
              setCountry(c.code ?? (inNigeria(here) ? "NG" : "ZZ")); // the open sea: no country's in particular
              // …and the server, for the lamp's Detours: told and asked as this country would (owner, 12 Nov 2026)
              if (c.code) void supabase.rpc("note_country", { p_code: c.code }).then(() => undefined); // (a query only goes when awaited)
              void refreshNear(); // its words (a motor park or a bus station)
            }
          })
          .catch(() => {
            countryFrom = null; // try again shortly
          })
          .finally(() => {
            countryAsking = false;
          });
      }

      const stopTitle = (st: TransitStop) => (st.kind === "plane" ? `${st.name} (${st.code})` : st.kind === "train" ? `${st.name} station` : st.name);

      /** A bus from this stop to the bus stop nearest a place, along the roads a car would take. */
      async function quoteBus(from: TransitStop, place: Place): Promise<TransitQuote | string> {
        // Abroad, the place's stops come in first if they aren't yet (a few seconds).
        const pending = await lookUpArea(place);
        const far = geo.distanceM([from.lng, from.lat], [place.lng, place.lat]) > BUS_RANGE_M;
        let to: TransitStop | undefined;
        if (!far) {
          const { data } = await supabase.rpc("stops_near", { p_kind: "bus", p_lng: place.lng, p_lat: place.lat, p_limit: 1 });
          to = (data as TransitStop[] | null)?.[0];
          if (!to || to.metres > 2000) {
            if (pending) return `The bus stops around ${place.name} are still being looked up: try again in a moment.`;
            return `There's no bus stop within 2 km of ${place.name}.`;
          }
        } else {
          // Another city: a long-distance bus, motor park to motor park.
          if (!from.park) {
            const park = near?.park;
            return `Buses to other cities leave from ${near?.parkWord ?? "motor park"}s.${park ? ` The nearest is ${park.name}, ${geo.formatDistance(park.metres)} away (Directions in this panel).` : ""}`;
          }
          const { data } = await supabase
            .from("transit_stops")
            .select("id, kind, name, lng, lat, line_id, code, park")
            .eq("kind", "bus")
            .eq("park", true)
            .gte("lng", place.lng - 0.25)
            .lte("lng", place.lng + 0.25)
            .gte("lat", place.lat - 0.25)
            .lte("lat", place.lat + 0.25);
          to = ((data ?? []) as Omit<TransitStop, "metres" | "line">[])
            .map((p) => ({ ...p, line: null, metres: Math.round(geo.distanceM([place.lng, place.lat], [p.lng, p.lat])) }))
            .sort((a, b) => a.metres - b.metres)[0];
          if (!to) {
            if (pending) return `The bus stations around ${place.name} are still being looked up: try again in a moment.`;
            return `There's no ${inNigeria(place) ? "motor park" : "bus station"} within 25 km of ${place.name}, so no long-distance bus goes there.`;
          }
        }
        const straight = geo.distanceM([from.lng, from.lat], [to.lng, to.lat]);
        if (to.id === from.id || straight < 300) return `${place.name} is within walking distance of this stop.`;
        if (straight > COACH_RANGE_M) return "That's too far for a bus. Take a plane.";
        // City trips on our own roads, long ones on our main-road network; the routing service if those fail.
        let path: import("@/game/geo").Coord[] | null = null;
        if (far && inNigeria(from) && inNigeria(to)) {
          // Our main-road network is Nigeria's: elsewhere it took Calgary to Red Deer by way of Nigeria (21,311 km), so
          // a long way abroad goes by the routing service below.
          const highways = await loadHighways(`${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public`);
          path = highways ? highwayRoute(highways, [from.lng, from.lat], [to.lng, to.lat]) : null;
        } else if (!far) {
          path = (await routeOnOwnRoads({ lng: from.lng, lat: from.lat }, { lng: to.lng, lat: to.lat }, "car"))?.path ?? null;
        }
        if (!path) {
          const { route, fallback } = await fetchRoute(from, to, "car");
          if (!fallback) path = route.coords;
        }
        if (!path) return "Couldn't work out the bus's way there just now. Try again in a moment.";
        const full = thinPath([[from.lng, from.lat], ...path, [to.lng, to.lat]], far ? 25 : 4);
        const metres = Math.max(cumulativeOf(full).at(-1)!, straight);
        const night = isNight(Date.now(), from.lng, from.lat);
        const wait = transitWaitS("bus", false) * (night ? NIGHT_BUS_WAIT : 1);
        const slow = metres <= BUS_RANGE_M ? trafficFactor(Date.now(), from.lng, from.lat) : 1;
        return {
          mode: "bus",
          from,
          to: { id: to.id, name: to.name, code: null },
          label: place.name,
          then: place,
          walkAfter: to.metres,
          metres,
          fare: transitFare("bus", metres),
          seconds: wait + (metres / transitSpeedFor("bus", metres)) * slow,
          waitSeconds: wait,
          path: full,
          note: [night ? "🌙 Night: buses come less often." : "", slow >= 1.5 ? "🚦 Rush hour: the bus is slow in traffic." : ""].filter(Boolean).join(" ") || undefined,
        };
      }

      /** A train along the line to another station, or a flight to another airport. */
      async function quoteTo(from: TransitStop, to: import("@/game/transit").TransitDestination): Promise<TransitQuote | string> {
        let path: import("@/game/geo").Coord[];
        if (from.kind === "train") {
          const [{ data: line }, { data: stops }] = await Promise.all([
            supabase.from("transit_lines").select("path").eq("id", from.line_id ?? "").single(),
            supabase.from("transit_stops").select("id, along_m").in("id", [from.id, to.id]),
          ]);
          const along = new Map(((stops ?? []) as { id: number; along_m: number }[]).map((st) => [st.id, st.along_m]));
          if (!line || along.size < 2) return "Couldn't load the line just now. Try again in a moment.";
          path = sliceLine(line.path as import("@/game/geo").Coord[], along.get(from.id)!, along.get(to.id)!);
        } else {
          path = flightPath([from.lng, from.lat], [to.lng, to.lat]);
        }
        return { mode: from.kind, from, to: { id: to.id, name: to.name, code: to.code }, label: to.name, metres: to.metres, fare: to.fare, seconds: to.seconds, waitSeconds: transitWaitS(from.kind, false), path: thinPath(path, 2) };
      }

      async function board(quote: TransitQuote, fastPass: boolean): Promise<string | null> {
        if (ride) return "You're already on a trip.";
        if (rental) return "Return your rental first (vehicle button, then Get off), then board.";
        await savePosition(); // the server checks you're at the stop
        const { data, error } = await supabase.rpc("start_trip", { p_from: quote.from.id, p_to: quote.to.id, p_path: quote.path, p_fast_pass: fastPass });
        if (error || !data) return fastPass ? "Your Fast Pass couldn't be used. Try again without it." : "Something went wrong. Try again.";
        const result = data as { ok: boolean; reason?: string; fare?: number; balance?: number; trip?: TransitTrip };
        if (!result.ok) {
          const why: Record<string, string> = {
            coins: `You need ${result.fare ?? quote.fare} coins for this fare.`,
            far: `Get to ${stopTitle(quote.from)} first: you need to be at the stop.`,
            desk:
              quote.from.kind === "plane"
                ? `Check in at ${stopTitle(quote.from)}'s desk: you need to be at it.`
                : `Buy your ticket at ${stopTitle(quote.from)}'s ticket office: you need to be at its counter.`,
            vehicle: "Return your rental first (vehicle button, then Get off), then board.",
            dome: "A Lockdown dome covers that stop. Pick somewhere else.",
            path: "Couldn't plan that route. Try another stop.",
            route: "Nothing goes there from here.",
            on_trip: "You're already on a trip.",
            arrested: "You've been arrested: the police are taking you to the station.",
            chased: "Not with the police after you! Lose them first.",
          };
          return why[result.reason ?? ""] ?? "Couldn't board just now. Try again.";
        }
        setHud((h) => ({ ...h, coins: result.balance ?? h.coins }));
        // Where to after getting off: the bus's place, or (a train or plane) wherever the player's directions led,
        // unless they only led to this station or airport.
        const fromStop: [number, number] = [quote.from.lng, quote.from.lat];
        const headed = trip && geo.distanceM(fromStop, [trip.to.lng, trip.to.lat]) > 300 ? { name: trip.name, detail: "", lng: trip.to.lng, lat: trip.to.lat } : null;
        endDirections(); // the old route is done with: the bus, train or plane takes over
        pocketed();
        startRide(result.trip!, quote.label, quote.then ?? headed);
        if (fastPass) countRelics();
        say(
          quote.mode === "plane"
            ? `Ticket booked to ${quote.to.name}. Check-in and boarding take ${clock(transitWaitS("plane", fastPass))}.`
            : `Fare paid. You're on your way to ${quote.label}; sit back, the ${quote.mode} does the driving.`,
        );
        return null;
      }

      setTransitActions({
        near: refreshNear,
        destinations: async (stop) => {
          const { data } = await supabase.rpc("transit_destinations", { p_stop: stop.id });
          return (data ?? []) as import("@/game/transit").TransitDestination[];
        },
        searchAirports: async (from, query) => {
          const { data } = await supabase.rpc("search_airports", { p_query: query, p_from: from.id });
          return (data ?? []) as import("@/game/transit").TransitDestination[];
        },
        quoteTaxi,
        callTaxi,
        quoteBoat,
        takeBoat,
        boatOffer: () => (boatAhead ? { name: boatAhead.name, detail: "", lng: boatAhead.to.lng, lat: boatAhead.to.lat } : null),
        quoteBus,
        quoteTo,
        board,
        ticketOffice,
        directionsTo: (stop) => void planDirections({ lng: stop.lng, lat: stop.lat }, stopTitle(stop)),
        heading: () => (trip ? { name: trip.name, detail: "", lng: trip.to.lng, lat: trip.to.lat } : null),
        fastPasses: async () => {
          const { data } = await supabase.from("player_relics").select("charges, expires_at").eq("relic", "fast_pass").gt("charges", 0);
          const now = Date.now();
          return ((data ?? []) as { charges: number; expires_at: string }[]).filter((r) => Date.parse(r.expires_at) > now).reduce((n, r) => n + r.charges, 0);
        },
        where: () => ({ ...traveller.pos }),
      });

      // ---- Limits: energy, fuel, tyres, engines; fainting and the ambulance --------
      // The server keeps the truth (save_position counts energy and wear; see the
      // travel_restraints migration). The game warns early, points to the nearest
      // place that helps, and offers what can be done where the player stands.
      type Spot = { id: number; kind: "fuel" | "hospital" | "eat" | "rest" | "tyres" | "mechanic" | "office" | "store"; name: string; lng: number; lat: number; metres: number };
      const SPOT_HERE_M = 60; // the server allows 80
      let spots: Spot[] = [];
      let spotsAt = -Infinity;
      let spotsFrom: LngLat | null = null;
      let keg: { fuel: number; usesLeft: number } | null = null;
      const warned = { energy: 100, fuel: 100, tyre: 100, engine: 100, motorTyre: 100 }; // the level last warned at (100: not warned)
      let advicePlace: { name: string; lng: number; lat: number } | null = null;
      let adviceKey = "";

      /** The places around the hunter (for "you're at a petrol station" and the like). */
      // How far the list surely reaches around where it was fetched: it holds the nearest 20 (the server's most), so
      // every place nearer than its farthest is in it; fewer than 20 is all there is in the server's box (0.3°, 30 km+).
      let spotsReachM = 0;
      let spotsAsking = false;
      async function refreshSpots() {
        if (spotsAsking) return; // one at a time: a slow server is never sent a pile of them (owner, 21 Dec 2026)
        spotsAsking = true;
        const from = { ...traveller.pos };
        spotsAt = performance.now();
        spotsFrom = from;
        const { data } = await supabase.rpc("places_near", {
          p_kinds: ["fuel", "eat", "rest", "tyres", "mechanic", "hospital", "office", "store"],
          p_lng: from.lng,
          p_lat: from.lat,
          p_limit: 20,
        }).then((r) => r, () => ({ data: null }));
        spotsAsking = false;
        if (disposed || !data) return;
        spots = data as Spot[];
        spotsReachM = spots.length >= 20 ? Math.max(...spots.map((sp) => sp.metres)) : 30_000;
        computeActions();
        void shopsAround(); // (something still needed: this square's licensing offices and shops, once)
      }
      function spotsTick(now: number) {
        if (ride || visit || now - spotsAt < 3000) return;
        const moved = spotsFrom ? geo.distanceM([spotsFrom.lng, spotsFrom.lat], [traveller.pos.lng, traveller.pos.lat]) : Infinity;
        // Asked again only once the hunter could be at a place the list doesn't hold (within SPOT_HERE_M of one beyond its
        // reach): places don't move, so the buttons are the same as asking every 25 m, with far fewer questions
        // (owner, 21 Dec 2026: the server froze under the game's questions; "make sure this won't cause any lagging").
        const safeM = Math.min(250, Math.max(25, spotsReachM - SPOT_HERE_M));
        if (moved > safeM || now - spotsAt > 90_000) void refreshSpots();
      }
      /**
       * How near a place counts as being at it: the road's nearest point to it, plus a few metres. A place with its own
       * driveway or side street is reached down that road, not from the main road it lies off (owner, 3 Nov 2026: "there
       * is a road that actually leads to this location, so the user should go down the road"); one right on a main road
       * is reached from the main road.
       */
      const SPOT_AT_M = 20;
      const spotReach = new Map<number, { net: unknown; m: number }>();
      function reachOf(sp: Spot) {
        if (!network) return SPOT_HERE_M;
        const known = spotReach.get(sp.id);
        if (known?.net === network) return known.m;
        const rp = roads.snapToNetwork(network, sp, 0, roads.cutOffEdges(network));
        const road = rp ? roads.positionOf(network, rp) : null;
        const m = road ? Math.min(SPOT_HERE_M, Math.max(SPOT_AT_M, geo.distanceM([road.lng, road.lat], [sp.lng, sp.lat]) + SPOT_AT_M)) : SPOT_HERE_M;
        spotReach.set(sp.id, { net: network, m });
        return m;
      }
      /** The place of these kinds the hunter is at, if any. */
      function spotHere(kinds: Spot["kind"][]) {
        const at: [number, number] = [traveller.pos.lng, traveller.pos.lat];
        let best: Spot | null = null;
        let bestM = SPOT_HERE_M;
        for (const sp of spots) {
          if (!kinds.includes(sp.kind)) continue;
          const m = geo.distanceM(at, [sp.lng, sp.lat]);
          if (m < bestM && m <= reachOf(sp)) {
            bestM = m;
            best = sp;
          }
        }
        return best;
      }
      /**
       * The nearest place of these kinds ahead of the hunter (never one they've passed):
       * along their directions if they have some, otherwise in front of them. `behind`
       * when nothing is ahead and the nearest one overall is offered instead.
       */
      /** How far along a route the point nearest `p` is, and how far `p` is from it (the whole route searched). */
      function whereOnRoute(route: import("@/game/geo").Route, p: LngLat) {
        const k = 111320 * Math.cos((p.lat * Math.PI) / 180);
        let best = { s: 0, off: Infinity };
        for (let i = 0; i < route.coords.length - 1; i++) {
          const ax = (route.coords[i][0] - p.lng) * k, ay = (route.coords[i][1] - p.lat) * 110574;
          const bx = (route.coords[i + 1][0] - p.lng) * k, by = (route.coords[i + 1][1] - p.lat) * 110574;
          const dx = bx - ax, dy = by - ay;
          const t = Math.max(0, Math.min(1, -(ax * dx + ay * dy) / (dx * dx + dy * dy || 1e-9)));
          const off = Math.hypot(ax + dx * t, ay + dy * t);
          if (off < best.off) best = { s: route.cum[i] + t * (route.cum[i + 1] - route.cum[i]), off };
        }
        return best;
      }

      async function spotAhead(kinds: Spot["kind"][], closest = false, maxM = Infinity): Promise<{ spot: Spot; behind: boolean; nearest?: boolean } | null> {
        const at = { ...traveller.pos };
        if (closest) {
          // The nearest of them, whichever way (on foot, e.g. from a dry tank).
          const { data } = await supabase.rpc("places_near", { p_kinds: kinds, p_lng: at.lng, p_lat: at.lat, p_limit: 20 });
          const list = ((data ?? []) as Spot[]).map((sp) => ({ ...sp, metres: Math.round(geo.distanceM([at.lng, at.lat], [sp.lng, sp.lat])) }));
          if (disposed || !list.length) return null;
          return { spot: list.sort((a, b) => a.metres - b.metres)[0], behind: false, nearest: true };
        }
        const route = trip?.route ?? null;
        const k = 111320 * Math.cos((at.lat * Math.PI) / 180);
        // Look around the hunter and further on, so places ahead are found even where many lie behind.
        const forward = { x: Math.sin(traveller.heading), y: -Math.cos(traveller.heading) }; // east, north
        const nowS = route ? directions.progressOn(route, at, trip!.segment).s : 0;
        const onAhead = (m: number) => {
          if (route) {
            const { pos } = alongPath(route.coords, route.cum, Math.min(route.total, nowS + m));
            return { lng: pos[0], lat: pos[1] };
          }
          return { lng: at.lng + (forward.x * m) / k, lat: at.lat + (forward.y * m) / 110574 };
        };
        const searches = [at, onAhead(1000), onAhead(2500)].map((p) =>
          supabase.rpc("places_near", { p_kinds: kinds, p_lng: p.lng, p_lat: p.lat, p_limit: 20 }).then(({ data }) => (data ?? []) as Spot[]),
        );
        const found = new Map<number, Spot>();
        for (const list of await Promise.all(searches)) for (const sp of list) found.set(sp.id, sp);
        if (disposed || !found.size) return null;
        // Only places within reach: one ahead but too far mustn't hide a near one behind (owner, 7 Nov 2026).
        const spots = [...found.values()].map((sp) => ({ ...sp, metres: Math.round(geo.distanceM([at.lng, at.lat], [sp.lng, sp.lat])) })).filter((sp) => sp.metres <= maxM);
        if (!spots.length) return null;
        let best: { spot: Spot; cost: number } | null = null;
        for (const sp of spots) {
          let cost: number;
          if (route) {
            // Along the way: further on the route, and not far off it (a detour counts double).
            const on = whereOnRoute(route, sp);
            if (on.s < nowS + 20 || on.off > 400) continue;
            cost = on.s - nowS + 2 * on.off;
          } else {
            // In front: within 70° of the way the hunter faces.
            const dx = (sp.lng - at.lng) * k;
            const dy = (sp.lat - at.lat) * 110574;
            const len = Math.hypot(dx, dy) || 1;
            if ((dx * forward.x + dy * forward.y) / len < Math.cos((70 * Math.PI) / 180)) continue;
            cost = sp.metres;
          }
          if (!best || cost < best.cost) best = { spot: sp, cost };
        }
        if (best) return { spot: best.spot, behind: false };
        const nearest = spots.sort((a, b) => a.metres - b.metres)[0];
        return { spot: nearest, behind: true };
      }

      /** Show a warning with directions to the nearest place of these kinds. */
      /**
       * `none`: what to say instead when no such place is within `maxM` (e.g. "rest where you are").
       */
      async function advise(
        key: string,
        title: string,
        text: string,
        kinds: Spot["kind"][] | null,
        maxM = Infinity,
        none?: { text: string; where: string },
        nearest = false,
      ) {
        strandAdvice = false; // adviseFuelWalk marks its own
        let found = kinds ? await spotAhead(kinds, nearest, maxM) : null;
        if (disposed) return;
        if (found && found.spot.metres > maxM) found = null;
        const spot = found?.spot ?? null;
        const full = found
          ? `${text} ${found.nearest ? "The nearest" : found.behind ? "None ahead; the nearest is back the way you came" : trip ? "Next on your way" : "Next ahead"}: ${found.spot.name}, ${geo.formatDistance(found.spot.metres)}.`
          : none?.text ?? text;
        adviceKey = key;
        advicePlace = spot ? { name: spot.name, lng: spot.lng, lat: spot.lat } : null;
        const where = found ? `${found.spot.name} · ${geo.formatDistance(found.spot.metres)}${found.behind ? " back" : ""}` : (none?.where ?? null);
        setHud((h) => ({ ...h, advice: { key, title, text: full, where, place: advicePlace } }));
        say(full, true);
      }
      function clearAdvice(key: string) {
        if (adviceKey !== key) return;
        if (key === "fuel") strandAdvice = false;
        adviceKey = "";
        advicePlace = null;
        setHud((h) => (h.advice?.key === key ? { ...h, advice: null } : h));
      }

      /**
       * How far it's worth going for a chill spot: under 40% of what the hunter's
       * energy would carry them, and no more than 800 m on foot (2 km by bicycle).
       */
      function chillReachM() {
        const perMetre = movement.MODES[traveller.mode].drain / movement.baseSpeed(traveller.mode);
        const cap = traveller.mode === "bicycle" ? 2000 : 800;
        return perMetre > 0 ? Math.min(cap, (0.4 * traveller.energy) / perMetre) : cap;
      }

      /** Warnings as energy, fuel, tyres and engines run down (once per level, again after recovering). */
      function checkLimits() {
        if (visit || ride) return;
        const energy = traveller.energy;
        if (traveller.mode === "motorbike" || traveller.mode === "car") {
          // Riding or driving a long time (owner, 26 Oct 2026): time for a break.
          const what = traveller.mode === "car" ? "driving" : "riding";
          if (energy <= 0 && warned.energy > 0) {
            warned.energy = 0;
            void advise("energy", "Too tired to go on", `You're too tired to keep ${what}. Pull over and rest (Rest here), or take a break at a park, a mall or a place to eat.`, ["rest", "eat"], 2000, {
              text: `You're too tired to keep ${what}. Pull over and rest right here (Rest here) until you've got your energy back.`,
              where: "Rest here",
            });
          } else if (energy < 25 && warned.energy > 25) {
            warned.energy = 25;
            void advise("energy", "Pull over and rest", `You've been ${what} too long and you're worn out: pull over and rest now, or you'll soon be too tired to go on.`, ["rest", "eat"], 2000, {
              text: `You've been ${what} too long and you're worn out. Pull over and rest right here (Rest here).`,
              where: "Rest here",
            });
          } else if (energy < 50 && warned.energy > 50) {
            warned.energy = 50;
            void advise("energy", "Time for a break", `You've been ${what} a while. Take a break at a chill spot (a park, a mall or a place to eat): energy comes back fast there.`, ["rest", "eat"], 2000, {
              text: `You've been ${what} a while. Pull over for a break (Rest here) when you can.`,
              where: "Rest here",
            });
          }
        } else if (traveller.mode === "walk" || traveller.mode === "bicycle") {
          if (energy < 25 && warned.energy > 25) {
            warned.energy = 25;
            void advise("energy", "Exhausted: rest now", "You're exhausted! Rest now or you'll faint and need an ambulance: sit down at a park, a mall or a place to eat, or have a meal.", ["rest", "eat"], chillReachM(), {
              text: "You're exhausted! There's no chill spot close by: sit down and rest right where you are (Rest here), or you'll faint and need an ambulance.",
              where: "No chill spot near: rest here",
            });
          } else if (energy < 50 && warned.energy > 50) {
            warned.energy = 50;
            void advise("energy", "Getting tired", "You're getting tired. Take a break at a chill spot (a park, a mall or a place to eat): energy comes back fast there.", ["rest", "eat"], chillReachM(), {
              text: "You're getting tired, and there's no chill spot close by. Take a break right where you are (Rest here): energy comes back while you sit.",
              where: "No chill spot near: rest here",
            });
          }
        }
        if (energy > 60 && warned.energy < 100) {
          warned.energy = 100;
          clearAdvice("energy");
        }
        const mine = ownInUse();
        if (mine && mine.kind !== "bicycle") {
          if (mine.fuel < 10 && warned.fuel > 10) {
            warned.fuel = 10;
            void advise("fuel", "Fuel almost gone", `Fuel almost gone! If the tank runs dry your ${vehicleName(mine.kind)} stops at the roadside, and you walk to a petrol station and back with a jerry can.`, ["fuel"]);
          } else if (mine.fuel < 25 && warned.fuel > 25) {
            warned.fuel = 25;
            void advise("fuel", "Fuel low", "Fuel is getting low. Fill up at a petrol station.", ["fuel"]);
          }
          if (mine.fuel > 40 && warned.fuel < 100) {
            warned.fuel = 100;
            clearAdvice("fuel");
          }
          if (mine.engine < 30 && warned.engine > 30) {
            warned.engine = 30;
            void advise("engine", "Engine needs a service", `Your ${vehicleName(mine.kind)}'s engine needs a service: worn engines break down. A mechanic can service it (60 coins).`, ["mechanic"]);
          }
          if (mine.engine > 50 && warned.engine < 100) {
            warned.engine = 100;
            clearAdvice("engine");
          }
          // Worn tyres (13 Nov 2026): only worn ones can go flat; a service gives new ones
          if (mine.tyre > 0 && mine.tyre < 40 && warned.motorTyre > 40) {
            warned.motorTyre = 40;
            void advise("motor_tyre", "Tyres worn", `Your ${vehicleName(mine.kind)}'s tyres are worn: worn tyres can go flat. A mechanic's service gives you new ones (60 coins).`, ["mechanic"]);
          }
          if (mine.tyre > 60 && warned.motorTyre < 100) {
            warned.motorTyre = 100;
            clearAdvice("motor_tyre");
          }
        }
        if (mine?.kind === "bicycle") {
          if (mine.tyre <= 0 && warned.tyre > 0) {
            warned.tyre = 0;
            void advise("tyre", "Flat tyre", `Flat tyre! You're pushing your bicycle at walking pace. A ${words().tyres} or petrol station can fix it (20 coins).`, ["tyres", "fuel"]);
          } else if (mine.tyre < 40 && warned.tyre > 40) {
            warned.tyre = 40;
            void advise("tyre", "Soft tyres", `Your tyres are getting soft. Pump them at a ${words().tyres} or petrol station (5 coins).`, ["tyres", "fuel"]);
          }
          if (mine.tyre > 60 && warned.tyre < 100) {
            warned.tyre = 100;
            clearAdvice("tyre");
          }
        }
      }

      /** The motorbike or car a petrol station would fill: the one ridden, or an empty one in the pocket. */
      function thirstyVehicle() {
        const riding = ownInUse();
        if (riding && riding.kind !== "bicycle" && riding.fuel < 99) return riding;
        return owned.find((v) => !v.in_use && !v.stranded_at && v.kind !== "bicycle" && v.fuel <= 0) ?? null;
      }

      /**
       * A stop on the way (owner, 7 Nov 2026: "When going to the key location… and I needed to rest or eat, the journey
       * plotted was going, no where to resume"): following a warning's directions to a place to eat, rest or refuel keeps
       * the way the hunter was going. At the stop a card offers it back, and it's drawn again once they move on (60 m).
       */
      let detour: { stop: LngLat; back: { to: LngLat; name: string } | null; arrived: boolean } | null = null;
      const samePlace = (a: LngLat, b: LngLat) => geo.distanceM([a.lng, a.lat], [b.lng, b.lat]) < 30;
      function dropDetour() {
        detour = null;
        clearAdvice("resume");
      }
      function atDetourStop(name: string) {
        if (!detour) return;
        detour.arrived = true;
        const onTo = journey ? journey.journey.place.name : detour.back?.name;
        if (!onTo) {
          detour = null;
          say(`You've arrived at ${name}.`, true);
          return;
        }
        const to = journey ? detour.stop : detour.back!.to;
        adviceKey = "resume";
        advicePlace = { name: onTo, lng: to.lng, lat: to.lat };
        const text = `You've arrived at ${name}. When you're done here, tap the arrow to carry on to ${onTo}.`;
        setHud((h) => ({ ...h, advice: { key: "resume", title: `Then on to ${onTo}`, text, where: onTo, place: advicePlace } }));
        say(text, true);
      }
      function resumeDetour() {
        const d = detour;
        dropDetour();
        if (!d) return;
        if (journey) journeyWay();
        else if (d.back) {
          say(`🧭 Back on your way to ${d.back.name}.`);
          void planDirections(d.back.to, d.back.name, true);
        }
      }
      /** Leaving the stop: the way on, drawn again. */
      function detourTick() {
        if (!detour?.arrived || trip || inWorld || visit || ride) return;
        if (geo.distanceM([traveller.pos.lng, traveller.pos.lat], [detour.stop.lng, detour.stop.lat]) > 60) resumeDetour();
      }

      /** The place the drive last stopped at (it doesn't stop there again until the hunter has left it). */
      let cruiseStopId: number | null = null;

      /** What can be done here: by the place the hunter is at, and the vehicles next to them. */
      function computeActions() {
        const list: { id: LimitAction; icon: string; short: string; label: string }[] = [];
        if (!visit && !ride && traveller.phase === "idle") {
          // Buttons for the vehicle being ridden; one in the pocket only when it can't be ridden until seen to
          // (an empty tank, a breakdown). The server picks the same vehicle.
          const riding = ownInUse();
          const motorRidden = riding && riding.kind !== "bicycle" ? riding : null;
          const pocketed = (want: (v: VehicleRow) => boolean) => owned.find((v) => !v.in_use && !v.stranded_at && v.kind !== "bicycle" && want(v)) ?? null;
          const stranded = strandedVehicle();
          const atStranded = !!stranded && metresTo(stranded) <= 25;
          // A motorbike or car with a flat (on foot, or come back on the bicycle). Beside it: your jack and spare, or
          // the wheel off to roll to a vulcanizer, or (back with it) on again, or (back with them) the vulcanizer
          // changes it. At a vulcanizer: the wheel patched, or the vulcanizer brought back (owner, 3 Nov 2026).
          const left = leftVehicle();
          // Up to 55 m (owner, 25 Dec 2026; the server allows 60): a bike the police parked on a motorway ramp, where
          // walkers can't go, was out of reach at 25
          if (left && metresTo(left) <= 55 && !ownInUse() && !underArrest) list.push({ id: "get_back_on", icon: "🅿️", short: "Get on", label: `Get back on your ${vehicleName(left.kind)}` });
          const flat = flatVehicle();
          if (flat) {
            const name = vehicleName(flat.kind);
            const beside = metresTo(flat) <= 25;
            if (beside && flat.flat_helper) list.push({ id: "flat", icon: "🛞", short: "Fix flat", label: `${flat.flat_helper} changes your ${name}'s tyre · ${FLAT_FIX_PRICE} coins` });
            else if (beside && flat.flat_wheel === "fixed") list.push({ id: "wheel_on", icon: "🛞", short: "Wheel on", label: `Put the patched wheel back on your ${name}` });
            else if (beside && !flat.flat_wheel) {
              if (flat.jack) list.push({ id: "flat", icon: "🔧", short: "Jack · free", label: `Change it with your jack and spare · free` });
              list.push({ id: "wheel_off", icon: "🛞", short: "Wheel off", label: `Take the wheel off, to roll it to a vulcanizer` });
            }
            const tyreMan = spotHere(["tyres", "fuel"]);
            if (tyreMan && flat.flat_wheel === "off") {
              list.push({ id: "fix_wheel", icon: "🛞", short: `Fix tyre · ${WHEEL_FIX_PRICE}`, label: `Get the wheel patched at ${tyreMan.name} · ${WHEEL_FIX_PRICE} coins` });
            }
            if (tyreMan && !beside && !flat.flat_wheel && !flat.flat_helper) {
              list.push({ id: "bring_vulcanizer", icon: "🧰", short: `Vulcanizer · ${FLAT_FIX_PRICE}`, label: `Bring the vulcanizer back to your ${name}: ${FLAT_FIX_PRICE} coins when it's done` });
            }
          }
          // At a licensing office or a shop with something still needed: its counter (owner, 22 Dec 2026)
          const office = spotHere(["office"]);
          const store = spotHere(["store"]);
          const mechanic = !!spotHere(["mechanic"]);
          const atShops = { office: office?.name ?? null, store: store?.name ?? null, mechanic };
          setHud((h) => (h.atShops.office === atShops.office && h.atShops.store === atShops.store && h.atShops.mechanic === mechanic ? h : { ...h, atShops }));
          const need = stillNeeded();
          if (office && need.some((n) => n.at === "office")) list.push({ id: "counter", icon: "🏛", short: "Papers", label: `Get your papers at ${office.name}` });
          else if ((store && need.some((n) => n.at === "store")) || (mechanic && need.some((n) => n.id === "jack"))) {
            list.push({ id: "counter", icon: "🏪", short: "Shop", label: `Buy your gear at ${store?.name ?? "the mechanic"}` });
          }
          const eatSpot = spotHere(["eat"]);
          if (eatSpot && traveller.energy < 95) list.push({ id: "eat", icon: "🍲", short: `Eat · ${MEAL_PRICE}`, label: `Eat at ${eatSpot.name} · ${MEAL_PRICE} coins` });
          const chill = spotHere(["rest", "eat"]);
          // Resting: on foot, by your bicycle, or pulled over on a motorbike or in a car (they tire you too).
          const driving = traveller.mode === "motorbike" || traveller.mode === "car";
          if (chill && (traveller.mode === "walk" || driving) && traveller.energy < 90 && !traveller.resting) list.push({ id: "rest", icon: "🪑", short: "Rest", label: `Rest at ${chill.name}` });
          if (!chill && traveller.energy < 60 && !traveller.resting) {
            list.push({ id: "rest_here", icon: "🧘", short: "Rest here", label: driving ? "Pull over and rest right here (slower than at a chill spot)" : "Sit down and rest right here (slower than at a chill spot)" });
          }
          const station = spotHere(["fuel"]);
          const thirsty = thirstyVehicle();
          if (station && thirsty) {
            list.push({
              id: "refuel",
              icon: "⛽",
              short: "Refuel",
              label: thirsty.in_use ? `Refuel at ${station.name}` : `Fill your ${vehicleName(thirsty.kind)}'s tank (in your pocket) at ${station.name}`,
            });
          } else if (station && stranded && !(keg && keg.fuel >= KEG_CAPACITY)) {
            // The vehicle is back at the roadside: the attendant fills a jerry can to carry to it.
            list.push({ id: "refuel", icon: "⛽", short: "Jerry can", label: `Fuel in a jerry can for your ${vehicleName(stranded.kind)}` });
          }
          const lowOnFuel = (motorRidden && motorRidden.fuel < 40) || !!pocketed((v) => v.fuel <= 0);
          // A jerry can (the attendant sells and fills one for a vehicle at the roadside: the Jerry can button above).
          const canFill = keg ? 2 * (KEG_CAPACITY - Math.floor(keg.fuel)) : 0;
          if (station && !stranded && !keg && lowOnFuel) list.push({ id: "buy_keg", icon: "🛢", short: `Jerry can · ${KEG_PRICE}`, label: `Buy a jerry can · ${KEG_PRICE} coins` });
          if (station && !stranded && keg && keg.fuel < KEG_CAPACITY) list.push({ id: "fill_keg", icon: "🛢", short: `Fill can · ${canFill}`, label: `Fill your jerry can · ${canFill} coins` });
          // Pour it only when a tank has run dry (owner, 26 Oct 2026: "remove the jerry can totally… not needed… except
          // when fuel finishes"): by the vehicle at the roadside, or into an empty one in your pocket.
          const dry = atStranded ? stranded : pocketed((v) => v.fuel <= 0 && !v.broken_at);
          pourTarget = keg && keg.fuel > 0 && dry ? dry : null;
          if (keg && keg.fuel > 0 && dry) list.push({ id: "pour_keg", icon: "🛢", short: "Pour can", label: `Pour the jerry can into your ${vehicleName(dry.kind)}` });
          // Beside the vehicle that ran dry, with no fuel in a can but a Jerry Can relic: use that.
          if (atStranded && stranded && !(keg && keg.fuel > 0) && jerryRelicId) {
            list.push({ id: "jerry_relic", icon: "⛽", short: "Jerry Can", label: `Use your Jerry Can relic: your ${vehicleName(stranded.kind)}'s tank to ${KEG_CAPACITY}%` });
          }
          const bike = riding?.kind === "bicycle" ? riding : null; // pumping is for the bicycle you're on
          // A tyre kit fixes it anywhere (at a vulcanizer, the vulcanizer does).
          if (bike && bike.tyre < 95 && tyreKits > 0 && !spotHere(["tyres", "fuel"])) {
            list.push({ id: "tyre_kit", icon: "🛠", short: bike.tyre <= 0 ? "Tyre kit: flat" : "Tyre kit", label: "Fix your tyres with your tyre kit" });
          }
          if (spotHere(["tyres", "fuel"]) && bike && bike.tyre < 95) {
            list.push(bike.tyre <= 0 ? { id: "pump", icon: "🛞", short: "Fix flat · 20", label: "Fix the flat · 20 coins" } : { id: "pump", icon: "🛞", short: "Pump · 5", label: "Pump the tyres · 5 coins" });
          }
          const motor = motorRidden && (motorRidden.engine < 90 || motorRidden.tyre < 60) ? motorRidden : pocketed((v) => !!v.broken_at);
          if (spotHere(["mechanic"]) && motor) {
            list.push({ id: "service", icon: "🔧", short: "Service · 60", label: `Service your ${vehicleName(motor.kind)} · 60 coins` });
          }
          const broken = owned.find((v) => !!v.broken_at && !v.repair_ready_at) ?? null; // the mechanic comes to you
          if (broken) {
            const fee = CALL_OUT_PRICE[broken.kind];
            list.push({ id: "mechanic", icon: "🔧", short: `Mechanic · ${fee}`, label: `Call a mechanic for your ${vehicleName(broken.kind)} · ${fee} coins` });
          }
        }
        // Cruise stops at a place the hunter needs (owner, 7 Nov 2026: "when using cruise, and I get to a rest or gas station
        // or key location. the cruise does not stop"): a petrol station when the tank is under half or a warning points
        // there, a place to eat or rest when energy is under 60 or a warning points there.
        if (!visit && !ride) {
          const pointed = (sp: Spot | null) => !!sp && !!advicePlace && samePlace(sp, advicePlace);
          const station = spotHere(["fuel"]);
          const chill = spotHere(["rest", "eat"]);
          const thirsty = thirstyVehicle();
          const fuelStop = station && list.some((a) => a.id === "refuel") && ((thirsty?.fuel ?? 100) < 50 || !!strandedVehicle() || pointed(station)) ? station : null;
          const chillStop = chill && list.some((a) => a.id === "rest" || a.id === "eat") && (traveller.energy < 60 || pointed(chill)) ? chill : null;
          const stop = fuelStop ?? chillStop;
          if (!station && !chill) cruiseStopId = null;
          if (stop && driving && trip && stop.id !== cruiseStopId) {
            cruiseStopId = stop.id;
            stopDriving(`${fuelStop ? "⛽" : "🪑"} Stopped at ${stop.name}, so you can ${fuelStop ? "refuel" : "eat or rest"}. Tap Go to carry on.`);
          }
        }
        setHud((h) => (JSON.stringify(h.actions) === JSON.stringify(list) ? h : { ...h, actions: list }));
      }

      const showKeg = () => setHud((h) => ({ ...h, keg: keg ? { ...keg } : null }));

      setFuelActions({ fill: () => refuelHere(true), buyKeg: () => act("buy_keg"), fillKeg: () => fillKegHere() });
      setPumpActions({ pump: () => act(pumpForWheel ? "fix_wheel" : "pump", true) });
      setPourActions({
        pour: async () => {
          lastPour = null;
          const ok = await act("pour_keg", true);
          return ok ? lastPour : null;
        },
      });
      // Changing a flat (FlatScene): start it (the wait), then finish it: the tyre changed, and back on the vehicle.
      setFlatActions({
        start: async (how) => {
          await savePosition();
          const { data } = await supabase.rpc("start_flat_fix", { p_how: how });
          const r = data as { ok: boolean; reason?: string; seconds?: number } | null;
          return r ?? { ok: false, reason: "error" };
        },
        finish: async () => {
          const { data } = await supabase.rpc("finish_flat_fix");
          const r = data as { ok: boolean; reason?: string; kind?: VehicleKind; price?: number; balance?: number; remounted?: boolean } | null;
          if (disposed || !r) return { ok: false, reason: "error" };
          if (!r.ok) return r;
          const balance = r.balance;
          if (balance != null) setHud((h) => ({ ...h, coins: balance }));
          if (r.remounted && r.kind) {
            // Back on it, and on the way the player was going.
            traveller.mode = r.kind;
            saved = { ...traveller.pos };
          }
          await refreshVehicles();
          clearAdvice("flat");
          if (r.remounted) {
            afterModeChange();
            const onTo = resumeGoing();
            say(`New tyre on${r.price ? ` (${r.price} coins)` : ""}: you're back on your ${vehicleName(r.kind ?? "motorbike")}${onTo ? `. On to ${onTo}` : ""}.`, true);
          }
          computeActions();
          return r;
        },
      });
      setServiceActions({ service: () => act("service", true) });
      setMealActions({
        eat: async () => {
          const place = spotHere(["eat"]);
          return place ? eatHere(place.name, true) : { ok: false, reason: "not_here" };
        },
      });

      /** The vulcanizer's scene is patching a rolled wheel (fix_wheel), not pumping the bicycle. */
      let pumpForWheel = false;

      /** A flat's wheel off, patched or on again, or the vulcanizer brought back (owner, 3 Nov 2026). */
      async function wheelAct(id: "wheel_off" | "fix_wheel" | "wheel_on" | "bring_vulcanizer"): Promise<boolean> {
        setBusy(true);
        try {
          await savePosition(); // the server checks where the player is
          const spot = spotHere(["tyres", "fuel"]);
          const { data } =
            id === "bring_vulcanizer"
              ? await supabase.rpc("bring_vulcanizer", { p_name: spot ? nameFor("vulcanizer", String(spot.id)) : "" })
              : await supabase.rpc({ wheel_off: "take_wheel_off", fix_wheel: "fix_wheel", wheel_on: "put_wheel_on" }[id]);
          const r = data as { ok: boolean; reason?: string; kind?: VehicleKind; balance?: number; remounted?: boolean; metres?: number } | null;
          if (disposed) return false;
          if (!r?.ok) {
            const why: Record<string, string> = {
              far: "Go back to it first: it's further down the road.",
              not_here: "You need to be right at the vulcanizer for that.",
              coins: `Not enough coins (${id === "fix_wheel" ? WHEEL_FIX_PRICE : FLAT_FIX_PRICE}).`,
              wheel: "The wheel is already off: roll it to a vulcanizer.",
              helper: "The vulcanizer is with you: they change it here.",
            };
            say(why[r?.reason ?? ""] ?? "Couldn't do that just now.", true);
            return false;
          }
          if (r.balance != null) {
            const balance = r.balance;
            setHud((h) => ({ ...h, coins: balance }));
          }
          if (id === "wheel_on" && r.remounted && r.kind) {
            traveller.mode = r.kind;
            saved = { ...traveller.pos };
          }
          await refreshVehicles();
          const v = owned.find((o) => o.kind === r.kind) ?? null;
          const name = vehicleName(r.kind ?? "car");
          if (id === "wheel_off") {
            say(`You loosen the nuts and take the wheel off. Roll it to a vulcanizer: the way to the nearest is drawn.`, true);
            if (v) adviseVulcanizer(v);
          } else if (id === "fix_wheel") {
            if (v) adviseFlatBack(v);
          } else if (id === "bring_vulcanizer") {
            if (v) adviseFlatBack(v, `${v.flat_helper ?? "The vulcanizer"} picks up the tools: "Lead the way!" `);
          } else {
            clearAdvice("flat");
            if (r.remounted) {
              afterModeChange();
              const onTo = resumeGoing();
              say(`The wheel is back on, nuts tight: you're back on your ${name}${onTo ? `. On to ${onTo}` : ""}.`, true);
            } else say(`The wheel is back on your ${name}. Its tank is empty: bring it fuel in a jerry can.`, true);
          }
          return true;
        } finally {
          setBusy(false);
          computeActions();
        }
      }

      /** The vehicle the jerry can would go into (computeActions), and how the last pour went. */
      let pourTarget: { kind: VehicleKind; fuel: number } | null = null;
      let lastPour: { tank: number; can: number; usesLeft: number; spoilt: boolean } | null = null;
      async function act(id: LimitAction, direct = false): Promise<boolean> {
        if (busy) return false;
        if (id === "counter") {
          // The counter: the bag's gear and papers, with "+ Buy here" on what this place sells
          setBagOwned(actions.current?.vehicles() ?? []);
          setBagOpen(true);
          clearAdvice("shop");
          return true;
        }
        if (id === "get_back_on") {
          const v = underArrest ? null : leftVehicle();
          if (v) await chooseVehicle(v.kind, "own");
          return !!v;
        }
        if (id === "pour_keg" && !direct) {
          // The pour as a scene (owner, 26 Oct 2026): the hunter gets off and tips the can in; both gauges move.
          const v = pourTarget;
          if (!v || !keg || v.kind === "bicycle") return false;
          traveller.v = 0;
          sceneHold = true;
          setPourOpen({ kind: v.kind, tank: v.fuel, can: Math.min(1, keg.fuel / KEG_CAPACITY), usesLeft: keg.usesLeft });
          return true;
        }
        if (id === "wheel_off" || id === "wheel_on" || id === "bring_vulcanizer" || (id === "fix_wheel" && direct)) return wheelAct(id);
        if (id === "fix_wheel") {
          // The rolled wheel at the vulcanizer's (PumpScene): found, patched and pumped (20 s), paid at the end.
          const spot = spotHere(["tyres", "fuel"]);
          const v = owned.find((o) => o.flat_wheel === "off");
          if (!spot || !v || v.kind === "bicycle") return false;
          const place = spot.kind === "fuel" ? `${spot.name}: air and tyres` : spot.name;
          const offer: PumpOffer = { place, keeper: nameFor("vulcanizer", String(spot.id)), flat: true, price: WHEEL_FIX_PRICE, seconds: WHEEL_FIX_SECONDS, wheel: v.kind };
          pumpForWheel = true;
          openPumpPlace(offer, spot);
          setPumpOpen(offer);
          return true;
        }
        if (id === "flat") {
          // The flat by the roadside (FlatScene): the vulcanizer you brought, or your own jack.
          const v = flatVehicle();
          if (!v || v.kind === "bicycle" || metresTo(v) > 25 || v.flat_wheel || !(v.flat_helper || v.jack)) return false;
          await savePosition(); // the server checks you're beside it
          const offer: FlatOffer = {
            kind: v.kind,
            mechanic: v.flat_helper ?? nameFor("mechanic", `${v.lng.toFixed(4)},${v.lat.toFixed(4)}`),
            jack: v.jack,
            helper: !!v.flat_helper,
          };
          openFlatPlace(offer, v);
          setFlatOpen(offer);
          return true;
        }
        if (id === "jerry_relic" || id === "tyre_kit") {
          setBusy(true);
          try {
            if (id === "jerry_relic" && jerryRelicId) await savePosition(); // the server checks you're beside it
            const said = id === "jerry_relic" ? ((jerryRelicId && (await actions.current?.useRelic(jerryRelicId))) ?? "") : await applyItem("tyre_kit");
            if (said) say(said, true);
            return true;
          } finally {
            setBusy(false);
            computeActions();
          }
        }
        if (id === "service" && !direct) {
          // The mechanic (ServiceScene): 20 s for a light service, up to 45 s for a worn-out or broken engine.
          const spot = spotHere(["mechanic"]);
          const riding = ownInUse();
          const v = riding && riding.kind !== "bicycle" && riding.engine < 90 ? riding : owned.find((o) => !o.in_use && o.kind !== "bicycle" && !!o.broken_at) ?? null;
          if (!spot || !v || v.kind === "bicycle") return false;
          const offer: ServiceOffer = {
            place: spot.name,
            mechanic: nameFor("mechanic", String(spot.id)),
            kind: v.kind,
            engine: v.engine,
            broken: !!v.broken_at,
            price: 60,
            seconds: v.broken_at ? 45 : Math.min(45, Math.max(20, Math.round(20 + (90 - v.engine) * 0.5))),
          };
          openServicePlace(offer, spot);
          setServiceOpen(offer);
          return true;
        }
        if (id === "pump" && !direct) {
          // The vulcanizer (PumpScene): soft tyres pumped (8 s), or a flat patched and pumped (20 s).
          const spot = spotHere(["tyres", "fuel"]);
          const bike = ownInUse();
          if (!spot || bike?.kind !== "bicycle") return false;
          pumpForWheel = false;
          const flat = bike.tyre <= 0;
          const place = spot.kind === "fuel" ? `${spot.name}: air and tyres` : spot.name;
          const offer = { place, keeper: nameFor("vulcanizer", String(spot.id)), flat, price: flat ? 20 : 5, seconds: flat ? 20 : 8 };
          openPumpPlace(offer, spot);
          setPumpOpen(offer);
          return true;
        }
        if (id === "eat") {
          // Sit down with the cook (MealScene).
          const place = spotHere(["eat"]);
          if (place) {
            const offer = { place: place.name, cook: nameFor("cook", String(place.id)), id: place.id, price: MEAL_PRICE, energy: MEAL_ENERGY };
            openMealPlace(offer, todaysMenu(place.id).map((d) => d.board), place);
            setMealOpen(offer);
          }
          return !!place;
        }
        if (id === "refuel") {
          // The pump attendant (FuelScene).
          const station = spotHere(["fuel"]);
          const thirsty = thirstyVehicle();
          const s = thirsty ? null : strandedVehicle(); // back at the roadside: a jerry can to carry to it
          const v = thirsty ?? s;
          if (station && v && v.kind !== "bicycle") {
            const offer = {
              station: station.name,
              attendant: nameFor("attendant", String(station.id)),
              kind: v.kind,
              fuel: v.fuel,
              pocket: !v.in_use,
              hasKeg: !!keg,
              kegFuel: keg?.fuel ?? 0,
              stranded: s ? { metres: Math.round(metresTo(s)) } : null,
            };
            openFuelPlace(offer, station, station.id);
            setFuelOpen(offer);
          }
          return !!station && !!v;
        }
        setBusy(true);
        try {
          await savePosition(); // the server checks where the player is
          const rpc: Record<Exclude<LimitAction, "counter" | "get_back_on" | "eat" | "refuel" | "jerry_relic" | "tyre_kit" | "flat" | "wheel_off" | "fix_wheel" | "wheel_on" | "bring_vulcanizer">, string> = {
            rest: "start_rest",
            rest_here: "rest_here",
            buy_keg: "buy_keg",
            fill_keg: "fill_keg",
            pour_keg: "pour_keg",
            pump: "pump_tyres",
            service: "service_vehicle",
            mechanic: "call_mechanic",
          };
          const { data } = await supabase.rpc(rpc[id]);
          const r = data as {
            ok: boolean;
            reason?: string;
            balance?: number;
            place?: string;
            fuel?: number;
            cost?: number;
            usesLeft?: number;
            spoilt?: boolean;
            kind?: VehicleKind;
            kegFuel?: number;
            remounted?: boolean;
            /** Poured into a vehicle at the roadside with a flat: you stay on foot until the tyre is changed. */
            flat?: boolean;
            lng?: number;
            lat?: number;
          } | null;
          if (disposed) return false;
          if (!r?.ok && r?.reason === "far") {
            const s = strandedVehicle();
            say(`Carry the jerry can to your ${s ? vehicleName(s.kind) : "vehicle"} first: it's ${s ? geo.formatDistance(metresTo(s)) : "back"} away at the roadside.`, true);
            return false;
          }
          if (!r?.ok) {
            const why: Record<string, string> = {
              not_here: "You need to be right at the place for that.",
              coins: "Not enough coins for that.",
              have_one: "You already have a jerry can.",
              full: "It's already full.",
              no_vehicle: "None of your vehicles needs that.",
              no_keg: "Buy a jerry can first.",
              empty: "Your jerry can is empty: fill it at a petrol station.",
            };
            say(why[r?.reason ?? ""] ?? "Couldn't do that just now.", true);
            return false;
          }
          const balance = r.balance;
          if (balance != null) setHud((h) => ({ ...h, coins: balance }));
          if (id === "rest") {
            traveller.resting = true;
            traveller.restRate = movement.REST_REGEN;
            say(`Resting at ${r.place}. Energy comes back fast; walk on when you're ready.`);
          } else if (id === "rest_here") {
            traveller.resting = true;
            traveller.restRate = movement.ROADSIDE_REGEN;
            say(
              traveller.mode === "motorbike" || traveller.mode === "car"
                ? `You pull over and rest by your ${vehicleName(traveller.mode)}. Energy comes back while you rest (faster at a park or a place to eat); go on when you're ready.`
                : `You sit down ${traveller.mode === "bicycle" ? "by your bicycle" : "by the road"}. Energy comes back while you rest (faster at a park or a place to eat); move on when you're ready.`,
            );
          } else if (id === "buy_keg") {
            keg = { fuel: 0, usesLeft: r.usesLeft ?? 50 };
            say(`You bought a jerry can (good for 50 trips). Fill it here: it carries enough for ${KEG_CAPACITY}% of a tank.`);
          } else if (id === "fill_keg") {
            keg = { fuel: r.fuel ?? KEG_CAPACITY, usesLeft: keg?.usesLeft ?? 50 };
            say(`Jerry can filled: ${Math.round(r.fuel ?? KEG_CAPACITY)}% of a tank for ${r.cost} coins. Pour it in when the tank runs dry.`);
            adviseCarryBack();
          } else if (id === "pour_keg") {
            keg = r.spoilt ? null : { fuel: r.kegFuel ?? 0, usesLeft: r.usesLeft ?? 0 };
            lastPour = { tank: r.fuel ?? 0, can: Math.min(1, (r.kegFuel ?? 0) / KEG_CAPACITY), usesLeft: r.usesLeft ?? 0, spoilt: !!r.spoilt };
            const name = r.kind ? vehicleName(r.kind) : "vehicle";
            let onTo: string | null = null;
            if (r.remounted && r.kind) {
              // Back on the vehicle that stood at the roadside.
              traveller.mode = r.kind;
              saved = { ...traveller.pos };
            }
            await refreshVehicles();
            if (r.remounted) {
              afterModeChange();
              clearAdvice("fuel");
              onTo = resumeGoing(); // the way the player was going before the tank ran dry
            }
            warned.fuel = 100;
            say(
              r.remounted
                ? `Poured: your ${name} has ${Math.round(r.fuel ?? 0)}% fuel, and you're back on it${onTo ? `. On to ${onTo}` : ""}. A jerry can only goes so far: fill up at a petrol station.`
                : `Poured: your ${name} has ${Math.round(r.fuel ?? 0)}% fuel.${r.flat ? " It still has a flat: see to that to ride on (a vulcanizer, or your jack)." : ""}${r.spoilt ? " That was your jerry can's last use: it's worn out." : ` Your jerry can has ${r.usesLeft} uses left.`}`,
              true,
            );
            clearAdvice("fuel");
          } else if (id === "pump") {
            await refreshVehicles();
            say(r.cost === 20 ? "Flat fixed: your tyres are as good as new." : "Tyres pumped up.");
            warned.tyre = 100;
            clearAdvice("tyre");
          } else if (id === "service") {
            await refreshVehicles();
            say(`Serviced: your ${r.kind ? vehicleName(r.kind) : "vehicle"} runs like new, on new tyres.`);
            warned.engine = 100;
            warned.motorTyre = 100;
            clearAdvice("engine");
            clearAdvice("motor_tyre");
          } else if (id === "mechanic") {
            await refreshVehicles();
            say(`A mechanic is on the way to you: your ${r.kind ? vehicleName(r.kind) : "vehicle"} will be ready again in about 45 seconds. Then take it out with the vehicle button.`);
            clearAdvice("engine");
            clearAdvice("bike");
          }
          showKeg();
          return true;
        } finally {
          setBusy(false);
          computeActions();
        }
      }

      /** After a save: the server's energy, wear, and whether the vehicle stopped or the hunter fainted. */
      function onSaved(result: SaveResult) {
        if (typeof result.energy === "number") {
          if (traveller.phase === "fainted" && !result.fainted && !visit) {
            // The server counted a little more energy than this device (it measures straight lines between saves):
            // the collapse this device saw stands, if the server's count is low too.
            void confirmCollapse();
          } else traveller.energy = result.energy;
        }
        const mine = ownInUse();
        if (mine) {
          if (typeof result.fuel === "number") mine.fuel = result.fuel;
          if (typeof result.tyre === "number") mine.tyre = result.tyre;
          if (typeof result.engine === "number") mine.engine = result.engine;
          showVehicle();
        }
        if (result.stopped) vehicleStopped(result.stopped);
        if (result.fainted) faint();
      }

      /** An empty tank, a flat or a breakdown: the vehicle stays where it stopped; the hunter is on foot. */
      function vehicleStopped(why: "fuel" | "broken" | "flat") {
        const kind = traveller.mode === "walk" ? null : (traveller.mode as VehicleKind);
        if (kind && why === "broken") pocketAnim(kind, false); // out of fuel, it stays at the roadside (showParked)
        traveller.mode = "walk";
        traveller.v = 0;
        void refreshVehicles().then(() => {
          afterModeChange();
          computeActions();
        });
        const name = kind ? vehicleName(kind) : "vehicle";
        if (why === "flat") {
          // Right beside it (where the server saw it stop: the phone may have ridden on a few seconds more), to change
          // the tyre here, then on the way again.
          placeAt(saved.lng, saved.lat);
          if (trip) setGoing({ lng: trip.to.lng, lat: trip.to.lat, name: trip.name });
          endDirections();
          void refreshVehicles().then(() => {
            const v = flatVehicle();
            if (!v) return;
            if (v.jack) say(`💥 Flat tyre! ${flatHowTo(v)}`, true); // the jack is right here: no need to go anywhere
            else adviseVulcanizer(v, true);
          });
          return;
        }
        if (why === "fuel") {
          if (fuelInHand()) {
            if (trip) setGoing({ lng: trip.to.lng, lat: trip.to.lat, name: trip.name });
            endDirections();
            say(
              keg && keg.fuel > 0
                ? `Out of fuel! Your ${name} stands at the roadside. Pour in your jerry can (the gold button).`
                : `Out of fuel! Your ${name} stands at the roadside. You have a Jerry Can relic: use it right here (the gold button).`,
              true,
            );
          } else {
            // On foot to the nearest petrol station, by road, with (or for) a jerry can, and back. The way the player was
            // going waits until then.
            if (trip) setGoing({ lng: trip.to.lng, lat: trip.to.lat, name: trip.name });
            endDirections();
            nextStrandGuide = performance.now() + 20000;
            adviseFuelWalk(name, true);
          }
        } else {
          say(`Your ${name} has broken down and goes into your pocket. Take it to a repair shop nearby, or call a mechanic to you.`, true);
          if (kind) void findRepairShop(kind, false);
        }
      }

      // ---- Fainting, the ambulance and the hospital
      type VisitJson = {
        hospital: string;
        lng: number;
        lat: number;
        approach: import("@/game/geo").Coord[] | null;
        route: import("@/game/geo").Coord[] | null;
        bill: number;
        calledAt: string;
        pickedAt: string;
        arrivesAt: string;
        dischargedAt: string;
        now: string;
      };
      type Visit = {
        v: VisitJson;
        offset: number; // the server's clock minus this device's, in ms
        called: number;
        picked: number;
        arrives: number;
        discharged: number;
        approachCum: number[] | null;
        routeCum: number[] | null;
        van: import("@/game/ThreeMapLayer").MapEntity;
        light: import("three").Object3D;
        leaving: boolean;
        lastTry: number;
        /** The ward (or the roadside) opened for the treatment. */
        treated: boolean;
      };
      let visit: Visit | null = null;
      let fainting = false;

      function showCare(icon: string, title: string, status: string) {
        setHud((h) => (h.care?.title === title && h.care.status === status ? h : { ...h, care: { icon, title, status } }));
      }

      /**
       * This device saw the hunter collapse (0 energy on foot or a bicycle) but the server's save didn't: the server
       * takes its word when its own count is low too (owner, 27 Oct 2026: "the avatar just looks like falling, and then
       * continue moving"). Only well short of 0 by the server's count do they get up again.
       */
      let confirming = false;
      async function confirmCollapse() {
        if (confirming || visit) return;
        confirming = true;
        const { data } = await supabase.rpc("collapse");
        confirming = false;
        if (disposed) return;
        const r = data as { ok: boolean; reason?: string; energy?: number } | null;
        if (r?.ok) return faint();
        if (r?.reason === "busy") return;
        traveller.phase = "idle";
        if (typeof r?.energy === "number") traveller.energy = r.energy;
        say("You're about to collapse: rest now!", true);
      }

      /** Collapsed: lie down where you are, and call the ambulance (once the server agrees). */
      function faint() {
        if (visit || fainting) return;
        fainting = true;
        traveller.phase = "fainted";
        traveller.phaseUntil = Infinity;
        traveller.v = 0;
        traveller.energy = 0;
        traveller.resting = false;
        controls.current.go = false;
        say("You fainted from exhaustion! An ambulance is on its way.", true);
        void callAmbulance().finally(() => {
          fainting = false;
        });
      }

      /** The nearest hospital (within 15 km) by road; with none, paramedics treat the hunter where they fell. */
      async function callAmbulance() {
        const at = { ...traveller.pos };
        const { data: near } = await supabase.rpc("places_near", { p_kinds: ["hospital"], p_lng: at.lng, p_lat: at.lat, p_limit: 3 });
        const hospital = ((near ?? []) as Spot[]).find((h) => h.metres <= 15000) ?? null;
        let route: import("@/game/geo").Coord[] | null = null;
        let approach: import("@/game/geo").Coord[] | null = null;
        if (hospital) {
          // Our own roads, or (abroad, where we have none) the routing service, as for a taxi.
          const byRoad = async (from: LngLat, to: LngLat) => {
            const own = (await routeOnOwnRoads(from, to, "car"))?.path ?? null;
            if (own) return own;
            const { route: r, fallback } = await fetchRoute(from, to, "car");
            return fallback ? null : r.coords;
          };
          const way = await byRoad(at, hospital);
          if (way) route = thinPath([[at.lng, at.lat], ...way, [hospital.lng, hospital.lat]]);
          // The ambulance comes from 1–2 km away, along the roads.
          for (let i = 0; i < 4 && route && !approach; i++) {
            const angle = Math.random() * 2 * Math.PI;
            const m = 1000 + Math.random() * 1000;
            const start = {
              lng: at.lng + (Math.sin(angle) * m) / (111320 * Math.cos((at.lat * Math.PI) / 180)),
              lat: at.lat + (Math.cos(angle) * m) / 110574,
            };
            const found = await byRoad(start, at);
            if (found && cumulativeOf(found).at(-1)! > 300) approach = thinPath([...found, [at.lng, at.lat]]);
          }
        }
        let { data } = await supabase.rpc("call_ambulance", {
          p_hospital: hospital?.name ?? null,
          p_lng: hospital?.lng ?? null,
          p_lat: hospital?.lat ?? null,
          p_approach: route ? approach : null,
          p_route: route,
        });
        if ((data as { reason?: string } | null)?.reason === "route") {
          // The hospital or the way there wasn't accepted: paramedics come instead.
          ({ data } = await supabase.rpc("call_ambulance", { p_hospital: null, p_lng: null, p_lat: null, p_approach: null, p_route: null }));
        }
        if (disposed) return;
        const r = data as {
          ok: boolean;
          reason?: string;
          visit?: VisitJson;
          rentedLost?: { kind: VehicleKind; paid: number } | null;
          damaged?: VehicleKind | null;
        } | null;
        if (r?.ok && r.visit) {
          startVisit(r.visit);
          const paid = r.visit.bill + (r.rentedLost?.paid ?? 0);
          setHud((h) => ({ ...h, coins: Math.max(0, h.coins - paid) }));
          if (r.rentedLost) {
            say(
              `You collapsed on the rented ${vehicleName(r.rentedLost.kind)}: it was damaged in the fall and stolen while you were out, so you've paid ${r.rentedLost.paid} coins for it.`,
              true,
            );
          } else if (r.damaged === "bicycle") {
            say("You collapsed on your bicycle: it's damaged. Once you're out of hospital, a repair shop nearby can fix it.", true);
          }
        } else if (r?.reason === "not_fainted") {
          traveller.phase = "idle";
        }
      }

      function startVisit(v: VisitJson) {
        endVisit();
        const ambulance = models.makeAmbulance();
        const first = v.approach?.[0] ?? v.route?.[0] ?? [traveller.pos.lng, traveller.pos.lat];
        const van = layer.add({ object: ambulance.group, lng: first[0], lat: first[1], heading: 0 });
        van.object.visible = !!v.approach;
        visit = {
          v,
          offset: Date.parse(v.now) - Date.now(),
          called: Date.parse(v.calledAt),
          picked: Date.parse(v.pickedAt),
          arrives: Date.parse(v.arrivesAt),
          discharged: Date.parse(v.dischargedAt),
          approachCum: v.approach ? cumulativeOf(v.approach) : null,
          routeCum: v.route ? cumulativeOf(v.route) : null,
          van,
          light: ambulance.light,
          leaving: false,
          lastTry: 0,
          treated: false,
        };
        traveller.phase = "fainted";
        traveller.phaseUntil = Infinity;
        traveller.v = 0;
        traveller.mode = "walk"; // off whatever they were riding (the server says so too)
        controls.current.go = false;
        clearAdvice("energy");
        void refreshVehicles();
        computeActions();
      }

      function endVisit() {
        if (!visit) return;
        layer.remove(visit.van);
        visit = null;
        me.object.visible = true;
        setHud((h) => ({ ...h, care: null }));
      }

      /** Move the ambulance \`f\` (0–1) of the way along a path. */
      function placeVan(vs: Visit, path: import("@/game/geo").Coord[], cum: number[], f: number, dt: number) {
        const { pos, segment } = alongPath(path, cum, f * cum[cum.length - 1]);
        const heading = geo.headingOf(path[segment - 1], path[segment]);
        vs.van.lng = pos[0];
        vs.van.lat = pos[1];
        vs.van.heading = vs.van.heading === undefined ? heading : geo.turnTowards(vs.van.heading, heading, Math.min(1, 6 * dt));
      }

      /** One frame of a hospital visit. True while the hunter is in the ambulance or the hospital. */
      function visitStep(now: number, dt: number) {
        const vs = visit!;
        const serverNow = Date.now() + vs.offset;
        vs.light.visible = Math.floor(now / 250) % 2 === 0; // the flashing light
        const left = (until: number) => clock((until - serverNow) / 1000);
        if (serverNow < vs.picked) {
          // Lying where they fell while the ambulance (or the paramedics) come.
          if (vs.v.approach && vs.approachCum) {
            vs.van.object.visible = true;
            placeVan(vs, vs.v.approach, vs.approachCum, Math.max(0, (serverNow - vs.called) / Math.max(1, vs.picked - vs.called)), dt);
          }
          showCare("🚑", vs.v.route ? "Ambulance on its way" : "Paramedics on their way", `You fainted. Help arrives in ${left(vs.picked)}`);
          return false;
        }
        if (vs.v.route && vs.routeCum && serverNow < vs.arrives) {
          // In the ambulance, on the way to hospital.
          vs.van.object.visible = true;
          placeVan(vs, vs.v.route, vs.routeCum, (serverNow - vs.picked) / Math.max(1, vs.arrives - vs.picked), dt);
          me.object.visible = false;
          traveller.pos = { lng: vs.van.lng, lat: vs.van.lat };
          traveller.heading = vs.van.heading ?? traveller.heading;
          setHud((h) => (h.street ? { ...h, street: null } : h)); // no street names from inside the ambulance
          showCare("🚑", `To ${vs.v.hospital}`, `Arrives in ${left(vs.arrives)}`);
          return true;
        }
        if (serverNow < vs.discharged) {
          if (!vs.treated) startTreatment(vs, serverNow);
          if (vs.v.route) {
            me.object.visible = false; // inside, being treated
            traveller.pos = { lng: vs.van.lng, lat: vs.van.lat };
          } else {
            vs.van.object.visible = false;
          }
          if (inWorld?.treating) setHud((h) => (h.care ? { ...h, care: null } : h)); // the ward shows it (the time left, the bill)
          else showCare("🏥", vs.v.route ? `Being treated at ${vs.v.hospital}` : "Paramedics are treating you", `Out in ${left(vs.discharged)} · bill ${vs.v.bill} coins`);
          return !!vs.v.route;
        }
        if (!vs.leaving && now - vs.lastTry > 2000) void leaveHospital(now);
        return !!vs.v.route;
      }

      /**
       * The ambulance has stopped at the hospital (or the paramedics have reached the hunter): onto the bed, the nurse
       * beside it, until discharged (owner, 2 Nov 2026: "immediately the ambulance stops there, the scene should appear,
       * you lying on the bed receiving treatments").
       */
      function startTreatment(vs: Visit, serverNow: number) {
        vs.treated = true;
        const ward = !!vs.v.route;
        const t = {
          hospital: ward ? vs.v.hospital : null,
          nurse: nameFor(ward ? "nurse" : "paramedic", vs.v.calledAt),
          bill: vs.v.bill,
          until: Date.now() + (vs.discharged - serverNow),
          total: Math.max(1, Math.round((vs.discharged - (ward ? vs.arrives : vs.picked)) / 1000)),
        };
        const at = ward ? { lng: vs.v.lng, lat: vs.v.lat } : { ...traveller.pos };
        if (!openWardPlace({ hospital: t.hospital, nurse: t.nurse, bill: t.bill, energy: 0, damaged: null }, at)) return;
        inWorld!.treating = true;
        setTreatment(t);
      }

      async function leaveHospital(now: number) {
        const vs = visit;
        if (!vs) return;
        vs.leaving = true;
        vs.lastTry = now;
        const { data } = await supabase.rpc("leave_hospital");
        if (disposed || visit !== vs) return;
        const r = data as { ok: boolean; reason?: string; lng?: number; lat?: number; hospital?: string; energy?: number } | null;
        if (!r?.ok && r?.reason !== "no_visit") {
          vs.leaving = false; // not quite yet (clocks differ): again shortly
          return;
        }
        const lng = r.lng ?? vs.v.lng;
        const lat = r.lat ?? vs.v.lat;
        endVisit();
        traveller.pos = { lng, lat };
        traveller.v = 0;
        traveller.energy = r.energy ?? 70;
        traveller.phase = "idle";
        warned.energy = 100;
        saved = { lng, lat };
        lastSave = performance.now() + 6000; // a moment before the first save: the hop from the hospital onto the road
        network = null;
        onRoad = null;
        builtFrom = "";
        lastNetworkCheck = 0;
        snapReachM = 1500;
        buildRoads();
        await refreshVehicles();
        void refreshSpots();
        say(`Discharged from ${r.hospital ?? vs.v.hospital}. You've got ${Math.round(traveller.energy)} energy: pace yourself, and rest before it runs low.`, true);
        // A vehicle damaged in the fall: a repair shop not far from the hospital, and the way there.
        const broken = owned.find((v) => v.broken_at && !v.repair_ready_at);
        if (broken) void findRepairShop(broken.kind, true);
        const discharge = {
          hospital: vs.v.route ? (r.hospital ?? vs.v.hospital) : null,
          nurse: nameFor(vs.v.route ? "nurse" : "paramedic", vs.v.calledAt),
          bill: vs.v.bill,
          energy: Math.round(traveller.energy),
          damaged: broken?.kind ?? null,
        };
        setTreatment(null);
        if (inWorld?.treating) {
          // Treated on the bed: now awake, up and over to the nurse for the goodbye.
          inWorld.treating = false;
          inWorld.wokeAt = performance.now();
          me.object.visible = false; // still inside
        } else {
          openWardPlace(discharge, { lng, lat });
        }
        setDischarge(discharge);
      }

      /** On loading: energy, the keg, and a faint or hospital visit in progress. */
      async function loadCondition() {
        const { data } = await supabase.rpc("my_condition");
        if (disposed || !data) return;
        const c = data as { energy: number; fainted: boolean; resting: boolean; keg: { fuel: number; usesLeft: number } | null; hospital: VisitJson | null };
        traveller.energy = c.energy;
        traveller.resting = c.resting;
        keg = c.keg;
        showKeg();
        if (c.hospital) startVisit(c.hospital);
        else if (c.fainted) faint();
      }
      void loadCondition();
      void refreshSpots();

      // ---- Rentals and taxis come to the player --------------------------------
      // A bicycle or motorbike renter waits at the nearest bus stop with the bike;
      // a taxi driver drives to a pickup point on the nearest road and waits there.
      // The server times it all (request_pickup, board_taxi, start_vehicle).
      type PickupJson = {
        kind: "bicycle" | "motorbike" | "taxi";
        name: string;
        lng: number;
        lat: number;
        driverPath: import("@/game/geo").Coord[] | null;
        toName: string | null;
        fare: number | null;
        tripMetres: number | null;
        requestedAt: string;
        readyAt: string;
        expiresAt: string;
        now: string;
      };
      type Pickup = {
        p: PickupJson;
        offset: number; // the server's clock minus this device's, in ms
        requested: number;
        ready: number;
        expires: number;
        cum: number[] | null;
        entities: import("@/game/ThreeMapLayer").MapEntity[];
        renter: ReturnType<typeof models.buildAvatar> | null;
        car: import("@/game/ThreeMapLayer").MapEntity | null;
        then: Place | null; // a taxi: where the player asked to go
      };
      let pickup: Pickup | null = null;
      const PICKUP_AT_M = 30; // the server allows 35

      function showPickup(icon: string, title: string, status: string, action: string | null) {
        setHud((h) =>
          h.pickup?.title === title && h.pickup.status === status && h.pickup.action === action
            ? h
            : { ...h, pickup: { icon, title, status, action } },
        );
      }

      function startPickup(p: PickupJson, then: Place | null = null) {
        endPickup();
        const entities: import("@/game/ThreeMapLayer").MapEntity[] = [];
        let renter: Pickup["renter"] = null;
        let car: Pickup["car"] = null;
        if (p.kind === "taxi") {
          const first = p.driverPath?.[0] ?? [p.lng, p.lat];
          car = layer.add({ object: models.makeTaxi(), lng: first[0], lat: first[1], heading: 0 });
          entities.push(car);
        } else {
          renter = models.buildAvatar(keeperLook(renterName(p.requestedAt)));
          renter.root.add(layer.billboard(models.makeNameplate(p.kind === "bicycle" ? "BICYCLE HIRE" : `${words().okada.toUpperCase()} HIRE`, "#1E9E62")));
          entities.push(layer.add({ object: renter.root, lng: p.lng, lat: p.lat, heading: 0 }));
          // The bike stands beside the renter.
          const k = 1.6 * layer.enlargement();
          entities.push(layer.add({ object: models.makeVehicleModel(p.kind), lng: p.lng + k / (111320 * Math.cos((p.lat * Math.PI) / 180)), lat: p.lat, heading: 0 }));
        }
        pickup = {
          p,
          offset: Date.parse(p.now) - Date.now(),
          requested: Date.parse(p.requestedAt),
          ready: Date.parse(p.readyAt),
          expires: Date.parse(p.expiresAt),
          cum: p.driverPath ? cumulativeOf(p.driverPath) : null,
          entities,
          renter,
          car,
          then,
        };
      }

      function endPickup() {
        if (!pickup) return;
        for (const e of pickup.entities) layer.remove(e);
        pickup = null;
        setHud((h) => (h.pickup ? { ...h, pickup: null } : h));
      }

      /** One frame: the taxi drives in, the renter waits; the banner says how far the player has to go. */
      function pickupTick(now: number, dt: number, t: number) {
        const pk = pickup!;
        const serverNow = Date.now() + pk.offset;
        if (serverNow > pk.expires) {
          void supabase.rpc("cancel_pickup").then(() => undefined); // (a query only goes when awaited)
          const who = pk.p.kind === "taxi" ? "The taxi driver" : "The renter";
          endPickup();
          say(`${who} waited 15 minutes and left.`, true);
          return;
        }
        const away = geo.distanceM([traveller.pos.lng, traveller.pos.lat], [pk.p.lng, pk.p.lat]);
        const there = away <= PICKUP_AT_M;
        const far = there ? "you're there" : `${geo.formatDistance(away)} away: walk there`;
        if (pk.p.kind === "taxi") {
          if (pk.car && pk.p.driverPath && pk.cum) {
            const f = Math.max(0, Math.min(1, (serverNow - pk.requested) / Math.max(1, pk.ready - pk.requested)));
            const { pos, segment } = alongPath(pk.p.driverPath, pk.cum, f * pk.cum[pk.cum.length - 1]);
            const heading = geo.headingOf(pk.p.driverPath[segment - 1], pk.p.driverPath[segment]);
            pk.car.lng = pos[0];
            pk.car.lat = pos[1];
            pk.car.heading = pk.car.heading === undefined ? heading : geo.turnTowards(pk.car.heading, heading, Math.min(1, 6 * dt));
          }
          const arrived = serverNow >= pk.ready;
          showPickup(
            "🚕",
            `Taxi to ${pk.p.toName} · ${pk.p.fare} coins`,
            arrived ? (there ? "Your taxi is here" : `Your taxi is waiting at the pickup point, ${geo.formatDistance(away)} away`) : `Arrives in ${clock((pk.ready - serverNow) / 1000)} · ${far}`,
            arrived && there ? `Get in · ${pk.p.fare} coins` : null,
          );
        } else {
          if (pk.renter) {
            // The renter turns to watch the player come.
            const e = pk.entities[0];
            e.heading = geo.headingOf([e.lng, e.lat], [traveller.pos.lng, traveller.pos.lat]);
            models.animateAvatar(pk.renter, { mode: "walk", phase: "idle", moving: 0, distance: 0 }, dt, t);
          }
          const kind = pk.p.kind as VehicleKind;
          showPickup(
            kind === "bicycle" ? "🚲" : "🏍",
            `${VEHICLES[kind].name} hire at ${pk.p.name}`,
            there ? "The renter is here with your ride" : far,
            there ? `Rent it · ${VEHICLES[kind].ratePerMinute} coins a minute` : null,
          );
        }
      }

      /**
       * Ask for a bicycle or motorbike: a renter brings one to a side street near you (never by a highway or a
       * main road; owner, 18 Oct 2026), or to the nearest bus stop where there's no such street.
       */
      async function requestBikePickup(kind: "bicycle" | "motorbike") {
        if (rental) {
          say("Return your rental first (vehicle button, then Get off), then ask for another.", true);
          return;
        }
        await savePosition();
        const at = { ...traveller.pos };
        const street = network ? roads.streetSpot(network, at) : null;
        let spot: { name: string; lng: number; lat: number; metres: number };
        if (street) {
          spot = { name: street.name ?? "a side street", lng: street.lng, lat: street.lat, metres: Math.round(street.metres) };
        } else {
          const { data } = await supabase.rpc("stops_near", { p_kind: "bus", p_lng: at.lng, p_lat: at.lat, p_limit: 1 });
          const stop = (data as TransitStop[] | null)?.[0];
          spot = stop && stop.metres <= 2000 ? { name: stop.name, lng: stop.lng, lat: stop.lat, metres: stop.metres } : { name: "where you are", ...at, metres: 0 };
        }
        const { data: res } = await supabase.rpc("request_pickup", { p_kind: kind, p_lng: spot.lng, p_lat: spot.lat, p_name: spot.name });
        const r = res as { ok: boolean; reason?: string; pickup?: PickupJson } | null;
        if (disposed) return;
        if (!r?.ok || !r.pickup) {
          say(r?.reason === "vehicle" ? "Return your rental first (vehicle button, then Get off), then ask for another." : r?.reason === "arrested" ? "You've been arrested: the police are taking you to the station." : "Couldn't arrange a rental just now. Try again.", true);
          return;
        }
        pocketed();
        startPickup(r.pickup);
        if (spot.metres > PICKUP_AT_M) void planDirections({ lng: spot.lng, lat: spot.lat }, spot.name, true);
        say(
          spot.metres > PICKUP_AT_M
            ? `A ${vehicleName(kind)} renter will meet you at ${spot.name}, ${geo.formatDistance(spot.metres)} away. Walk there: the meter starts when you ride off.`
            : `The ${vehicleName(kind)} renter is right here.`,
        );
      }

      /** A random point `m` metres from `p`. */
      const somewhereNear = (p: LngLat, m: number) => {
        const angle = Math.random() * 2 * Math.PI;
        return { lng: p.lng + (Math.sin(angle) * m) / (111320 * Math.cos((p.lat * Math.PI) / 180)), lat: p.lat + (Math.cos(angle) * m) / 110574 };
      };

      /** A taxi to a place: the driver's way to the nearest road a car can reach, and the trip from there. */
      async function quoteTaxi(place: Place): Promise<TaxiQuote | string> {
        const at = { ...traveller.pos };
        if (geo.distanceM([at.lng, at.lat], [place.lng, place.lat]) > BUS_RANGE_M) return "Taxis go up to 40 km. For further, take a long-distance bus or a plane.";
        let driverPath: import("@/game/geo").Coord[] | null = null;
        for (let i = 0; i < 5 && !driverPath; i++) {
          const start = somewhereNear(at, 1200 + Math.random() * 1300);
          let found = (await routeOnOwnRoads(start, at, "car"))?.path ?? null;
          if (!found) {
            // Off our own roads (abroad): the routing service.
            const { route, fallback } = await fetchRoute(start, at, "car");
            if (!fallback) found = route.coords;
          }
          // The server takes drivers 200 m to 8 km away by road. A start across a lagoon or a rail line
          // can wind further: then the driver is already on the last 6 km of that way.
          const driven = found ? cumulativeOf(found).at(-1)! : 0;
          if (found && driven > 300) driverPath = thinPath(driven > 6000 ? sliceLine(found, driven - 6000, driven) : found);
        }
        if (!driverPath) return "No taxi can reach you here just now. Try from a bigger road.";
        const kerb = driverPath[driverPath.length - 1];
        const pickupAt = { lng: kerb[0], lat: kerb[1] };
        let trip = (await routeOnOwnRoads(pickupAt, place, "car"))?.path ?? null;
        if (!trip) {
          const { route, fallback } = await fetchRoute(pickupAt, place, "car");
          if (!fallback) trip = [[pickupAt.lng, pickupAt.lat], ...route.coords];
        }
        if (!trip) return "Couldn't work out the way there just now. Try again in a moment.";
        const tripPath = thinPath(trip);
        const end = tripPath[tripPath.length - 1];
        const metres = Math.max(cumulativeOf(tripPath).at(-1)!, geo.distanceM(kerb, end));
        if (metres < 300) return `${place.name} is within walking distance.`;
        const night = isNight(Date.now(), pickupAt.lng, pickupAt.lat);
        const slow = trafficFactor(Date.now(), pickupAt.lng, pickupAt.lat);
        return {
          place,
          pickup: { name: "the pickup point", lng: pickupAt.lng, lat: pickupAt.lat, walkM: geo.distanceM([at.lng, at.lat], kerb) },
          driverPath,
          tripPath,
          to: { lng: end[0], lat: end[1] },
          metres,
          fare: Math.ceil(transitFare("taxi", metres) * (night ? NIGHT_TAXI_FARE : 1)),
          driverSeconds: Math.max(15, (cumulativeOf(driverPath).at(-1)! / DRIVER_SPEED) * slow),
          rideSeconds: metres / transitSpeedFor("taxi", metres), // at a car's speed, as driving (board_taxi; owner, 14 Nov 2026)
          note: [night ? "🌙 Night fare (+30%)." : "", slow >= 1.5 ? "🚦 Rush hour: your driver takes longer to come." : ""].filter(Boolean).join(" ") || undefined,
        };
      }

      // ---- The Loota boat (owner, 26 Dec 2026: "include loota boat, so users can travel on way to the other side should
      // they need to cross"): from the water nearest the hunter, round the land over the water, to the shore nearest the
      // place (owner, 26 Dec 2026: "I am on the last road close to the shore… It says Tarkwa Bay is out on the water"). The
      // water comes from the map's tiles (water.ts boatRoute); the server (start_boat_route) checks the way and takes the fare.
      const BOAT_REFUSED: Record<string, (place: string, shoreM?: number) => string> = {
        no_water: (place) => `There's no water between you and ${place}: the Loota boat only goes on water. Walk, ride or take a taxi.`,
        far_shore: (_place, shoreM = 0) => `Get nearer the water first: the nearest is about ${geo.formatDistance(Math.round(shoreM / 10) * 10)} from you, and the boat picks you up within ${geo.formatDistance(BOAT_SHORE_M)} of it.`,
        drain: () => "That's only a narrow stream, not water a boat can cross.",
        not_closer: (place) => `The water doesn't go towards ${place}: the boat can't bring you any nearer. Walk, ride or take a taxi.`,
      };

      async function quoteBoat(place: Place): Promise<BoatQuote | string> {
        if (ride) return "You're already on a trip.";
        const from: [number, number] = [traveller.pos.lng, traveller.pos.lat];
        const to: [number, number] = [place.lng, place.lat];
        const straight = geo.distanceM(from, to);
        if (straight < BOAT_MIN_M) return `${place.name} is right by you: no need for a boat.`;
        if (straight > BOAT_RANGE_M) return `The Loota boat goes up to ${BOAT_RANGE_M / 1000} km, and ${place.name} is ${geo.formatDistance(straight)} away. Take a bus, train or plane.`;
        const r = await boatRoute(from, to).catch(() => null);
        if (!r) return "Couldn't check the water just now. Try again in a moment.";
        if (!r.ok) return BOAT_REFUSED[r.reason](place.name, r.shoreM);
        if (geo.distanceM(from, r.land) < BOAT_MIN_M + 10) return `${place.name} is right by you: no need for a boat.`;
        const atPlace = geo.distanceM(r.land, to) < 60;
        return {
          place,
          land: r.land,
          path: r.path,
          metres: r.metres,
          fare: transitFare("boat", r.metres),
          seconds: transitWaitS("boat", false) + r.metres / transitSpeed("boat"),
          shoreM: r.shoreM,
          waterM: r.waterM,
          walkAfter: atPlace ? 0 : geo.distanceM(r.land, to),
        };
      }

      async function takeBoat(q: BoatQuote): Promise<string | null> {
        if (ride) return "You're already on a trip.";
        if (rental) return "Return your rental first (vehicle button, then Get off), then take the boat.";
        await savePosition(); // the server measures from where you are
        const ashoreAt = q.walkAfter ? `the shore by ${q.place.name}` : q.place.name;
        const path = [[traveller.pos.lng, traveller.pos.lat], ...q.path.slice(1)];
        const { data, error } = await supabase.rpc("start_boat_route", { p_path: path, p_name: ashoreAt });
        const r = data as { ok: boolean; reason?: string; fare?: number; balance?: number; trip?: TransitTrip } | null;
        if (error || !r) return "Something went wrong. Try again.";
        if (!r.ok || !r.trip) {
          const why: Record<string, string> = {
            coins: `You need ${r.fare ?? q.fare} coins for the boat.`,
            vehicle: "Return your rental first (vehicle button, then Get off), then take the boat.",
            on_trip: "You're already on a trip.",
            near: "That's too close for a boat ride.",
            too_far: `The Loota boat goes up to ${BOAT_RANGE_M / 1000} km.`,
            far: "The boat couldn't find you. Move a little and try again.",
            shore: "You've moved away from the water. Look for the boat again from where you are now.",
            route: "Couldn't plan the boat's way. Try again.",
            dome: "A Lockdown dome covers that shore. Pick somewhere else.",
            arrested: "You've been arrested: the police are taking you to the station.",
            chased: "Not with the police after you! Lose them first.",
          };
          return why[r.reason ?? ""] ?? "Couldn't take the boat just now. Try again.";
        }
        setHud((h) => ({ ...h, coins: r.balance ?? h.coins }));
        endDirections(); // the boat takes over; the rest of the way on foot is mapped when it lands
        pocketed();
        startRide(r.trip, q.place.name, q.walkAfter ? { name: q.place.name, detail: "", lng: q.place.lng, lat: q.place.lat } : null);
        say(`🚤 Fare paid: ${q.fare} coins. The Loota boat comes round to the water's edge for you, then over the water.`);
        return null;
      }

      /**
       * On the way somewhere, when the road goes far round (or there's none) and there's water in between: say the boat
       * can cross, and put 🚤 on the bus button.
       */
      async function offerBoat(to: LngLat, name: string, roadM: number | null) {
        const ask = ++boatAsk;
        if (boatAhead && !samePlace(boatAhead.to, to)) {
          boatAhead = null; // a new place: the last one's boat is no use
          showStopChip();
        }
        const from: [number, number] = [traveller.pos.lng, traveller.pos.lat];
        const straight = geo.distanceM(from, [to.lng, to.lat]);
        if (straight < 300 || straight > BOAT_RANGE_M || (roadM !== null && roadM < straight * BOAT_DETOUR)) return;
        const q = await quoteBoat({ name, detail: "", lng: to.lng, lat: to.lat });
        if (disposed || ask !== boatAsk || typeof q === "string" || ride) return;
        if (roadM !== null && q.metres > roadM * 0.8) return; // round the land it's no shorter than the road
        boatAhead = { to, name };
        showStopChip();
        if (boatSaid && samePlace(boatSaid.to, to) && performance.now() - boatSaid.at < 120_000) return;
        boatSaid = { to, at: performance.now() };
        say(
          `🚤 There's water in the way${roadM !== null ? `: by road it's ${geo.formatDistance(roadM)}` : ""}. The Loota boat goes over the water in about ${clock(q.seconds)} for ${q.fare} coins: tap the 🚌 button, then 🚤.`,
          true,
        );
      }

      async function callTaxi(q: TaxiQuote): Promise<string | null> {
        if (rental) return "Return your rental first (vehicle button, then Get off), then call a taxi.";
        await savePosition();
        const { data } = await supabase.rpc("request_pickup", {
          p_kind: "taxi",
          p_lng: q.pickup.lng,
          p_lat: q.pickup.lat,
          p_name: "Pickup point",
          p_driver_path: q.driverPath,
          p_trip_path: q.tripPath,
          p_to_name: q.place.name,
          p_to_lng: q.to.lng,
          p_to_lat: q.to.lat,
        });
        const r = data as { ok: boolean; reason?: string; fare?: number; pickup?: PickupJson } | null;
        if (!r?.ok || !r.pickup) {
          const why: Record<string, string> = {
            coins: `You need ${r?.fare ?? q.fare} coins for this taxi.`,
            vehicle: "Return your rental first (vehicle button, then Get off), then call a taxi.",
            on_trip: "You're already on a trip.",
            route: "Taxis go up to 40 km.",
            far: "That pickup point is too far from you.",
            path: "Couldn't plan that taxi ride. Try again.",
            arrested: "You've been arrested: the police are taking you to the station.",
            chased: "Not with the police after you! Lose them first.",
          };
          return why[r?.reason ?? ""] ?? "Couldn't call a taxi just now. Try again.";
        }
        pocketed();
        startPickup(r.pickup, q.place);
        if (q.pickup.walkM > PICKUP_AT_M) void planDirections({ lng: q.pickup.lng, lat: q.pickup.lat }, "the pickup point", true);
        say(
          q.pickup.walkM > PICKUP_AT_M
            ? `Taxi called. Walk to the pickup point (${geo.formatDistance(q.pickup.walkM)}, blue line); the driver will be there in about ${clock(q.driverSeconds)}.`
            : `Taxi called: the driver will be here in about ${clock(q.driverSeconds)}.`,
        );
        return null;
      }

      setRentalActions({
        rent: async () => {
          const pk = pickup;
          if (!pk || pk.p.kind === "taxi") return "error";
          const r = await chooseVehicle(pk.p.kind, "rent");
          return r === "ok" ? "ok" : r === "coins" ? "coins" : "error";
        },
        cancel: () => void cancelPickup(),
      });

      /** The banner's button: get in the taxi, or ride off on the rented bike. */
      async function pickupAction() {
        const pk = pickup;
        if (!pk || busy) return;
        if (pk.p.kind !== "taxi") {
          // At the renter: meet them (RentalScene); not there yet, chooseVehicle says to walk.
          if (geo.distanceM([traveller.pos.lng, traveller.pos.lat], [pk.p.lng, pk.p.lat]) <= PICKUP_AT_M) {
            const offer = { kind: pk.p.kind, renter: renterName(pk.p.requestedAt), stop: pk.p.name, rate: VEHICLES[pk.p.kind].ratePerMinute };
            openHirePlace(offer, { lng: pk.p.lng, lat: pk.p.lat }, pk.entities);
            setRentOpen(offer);
          } else await chooseVehicle(pk.p.kind, "rent");
          return;
        }
        setBusy(true);
        try {
          await savePosition();
          const { data } = await supabase.rpc("board_taxi");
          const r = data as { ok: boolean; reason?: string; fare?: number; balance?: number; trip?: TransitTrip } | null;
          if (disposed) return;
          if (!r?.ok || !r.trip) {
            const why: Record<string, string> = {
              far_pickup: "Walk to the taxi first: it's at the pickup point.",
              not_ready: "The taxi isn't there yet.",
              coins: `You need ${r?.fare ?? pk.p.fare} coins for the fare.`,
              dome: "A Lockdown dome covers that place.",
              pickup: "The taxi has gone.",
            };
            say(why[r?.reason ?? ""] ?? "Couldn't get in just now. Try again.", true);
            if (r?.reason === "pickup") endPickup();
            return;
          }
          const balance = r.balance;
          if (balance != null) setHud((h) => ({ ...h, coins: balance }));
          const then = pk.then;
          pocketed();
          endPickup();
          endDirections();
          startRide(r.trip, pk.p.toName ?? r.trip.to, then);
          say(`You're in. The taxi takes you to ${pk.p.toName}.`);
        } finally {
          setBusy(false);
        }
      }

      async function cancelPickup() {
        const pk = pickup;
        if (!pk) return;
        await supabase.rpc("cancel_pickup");
        endPickup();
        endDirections();
        say(pk.p.kind === "taxi" ? "Taxi cancelled: nothing to pay." : "Rental cancelled.");
      }

      void supabase.rpc("my_pickup").then(({ data }) => {
        if (!disposed && data && !pickup) startPickup(data as PickupJson);
      });

      // ---- Traffic and night and day (src/game/clock.ts) ----------------------
      // Jams build up on main roads in town at rush hour; they're the same for
      // every player (a stretch of road and a 15-minute window decide). Cars
      // crawl through them, motorbikes weave. Day and night follow the real sun.
      let lastTraffic = -Infinity;
      let lastSky = -Infinity;
      let jamHere: Jam = 0;
      let wasNight: boolean | null = null;
      let jamWarnedAt = -Infinity;
      const JAM_SHOWN_M = 2500;

      /** The jammed stretches around the hunter, drawn on the map (red: standstill, orange: slow): src/game/traffic.ts. */
      function drawTraffic(now: number) {
        const src = map.getSource("traffic") as import("maplibre-gl").GeoJSONSource | undefined;
        if (!src) return;
        const cells = squaresAround().map((key) => roadSquares.get(key)).filter((c): c is RoadCellData => typeof c === "object");
        src.setData({ type: "FeatureCollection", features: jamLines(cells, traveller.pos, now, JAM_SHOWN_M) });
      }

      /** The jam (if any) where the hunter is, as the map draws it under them: slows motorbikes and cars. */
      function trafficHere(now: number) {
        const { lng, lat } = traveller.pos;
        const level = trafficLevel(now, lng, lat);
        let jam: Jam = 0;
        if (network && onRoad && level > 0) {
          for (const r of roads.roadsNear(network, traveller.pos, 12)) {
            const j = jamOn(r.cls, r.stretch, r.urban, level, now);
            if (j > jam) jam = j;
          }
        }
        const motor = traveller.mode === "car" || traveller.mode === "motorbike";
        const speed = jamSpeed(traveller.mode, jam);
        if (speed !== trafficSpeed) {
          trafficSpeed = speed;
          applySpeed();
        }
        const shown: Jam = motor && !ride ? jam : 0;
        if (shown !== jamHere) {
          if (shown > jamHere && now - jamWarnedAt > 60_000) {
            jamWarnedAt = now;
            say(
              traveller.mode === "car"
                ? shown === 2
                  ? "Go-slow! The traffic has stopped: you're crawling. Side streets may be faster."
                  : "Slow traffic on this road."
                : shown === 2
                  ? "Go-slow! You weave your motorbike through the jam, slowly."
                  : "Slow traffic: you weave through on your motorbike.",
            );
          }
          jamHere = shown;
          setHud((h) => ({ ...h, jam: shown }));
        }
      }

      /** Light and dark: the map darkens at dusk (lit roads stay bright), the 3D figures too. */
      function updateSky(now: number) {
        const { lng, lat } = traveller.pos;
        const light = daylight(now, lng, lat) * weatherDim(weather);
        const dark = 1 - light;
        if (map.getLayer("night-ground")) {
          // Dusk and dawn are a deep purple; full night a dark blue.
          const tint = light > 0.15 ? "#2B2450" : "#0B1630";
          map.setPaintProperty("night-ground", "fill-color", tint);
          map.setPaintProperty("night-ground", "fill-opacity", 0.62 * dark);
          map.setPaintProperty("night-dim", "fill-opacity", 0.22 * dark);
        }
        layer.setDaylight(light);
        const night = isNight(now, lng, lat);
        const rush = trafficLevel(now, lng, lat) >= 0.8;
        const clock = { text: clockText(now, lng, lat), night, rush };
        setHud((h) => (JSON.stringify(h.clock) === JSON.stringify(clock) ? h : { ...h, clock }));
        if (wasNight !== null && night !== wasNight) {
          say(night ? "Night has fallen. Taxis charge a night fare and buses come less often." : "The sun is up. A new day!");
        }
        wasNight = night;
      }

      // ---- Traffic lights (src/game/signals.ts): the real ones, the same colour for every player.
      // Shown in 3D at the kerb; cars, motorbikes and bicycles stop at red (walkers cross).
      let allSignals: Signal[] = [];
      let signalsHere: Signal[] = [];
      let signalsFrom: LngLat | null = null;
      const lights = new Map<number, { entity: import("@/game/ThreeMapLayer").MapEntity; model: ReturnType<typeof models.makeTrafficLight> }>();
      let lastLights = -Infinity;
      let redShown: number | null = null;
      let redAt = -Infinity;
      let redWarnedAt = -Infinity;
      void loadSignals().then((s) => {
        allSignals = s;
        signalsFrom = null;
      });

      /** Beside the road, facing along it (the light's spot is in the junction). */
      function kerbOf(s: Signal) {
        const rp = network ? roads.snapToNetwork(network, s, 0) : null;
        const p = network && rp ? roads.positionOf(network, rp) : null;
        if (!p || geo.distanceM([p.lng, p.lat], [s.lng, s.lat]) > 25) return { lng: s.lng, lat: s.lat, heading: 0 };
        return { ...besideBus(p, p.heading, 5 * layer.enlargement(), 0), heading: p.heading };
      }

      function lightsTick(now: number) {
        if (redShown !== null && now - redAt > 400) showRed(null); // moved on, or stopped trying
        if (now - lastLights < 250) return;
        lastLights = now;
        const pos = traveller.pos;
        if (!signalsFrom || geo.distanceM([signalsFrom.lng, signalsFrom.lat], [pos.lng, pos.lat]) > 100) {
          signalsFrom = { ...pos };
          signalsHere = signalsNear(allSignals, pos, 700);
          const keep = new Set(signalsHere.map((s) => s.id));
          for (const [id, l] of lights) {
            if (keep.has(id)) continue;
            layer.remove(l.entity);
            lights.delete(id);
          }
        }
        const wall = Date.now();
        for (const s of signalsHere) {
          let l = lights.get(s.id);
          if (!l) {
            if (!network && !ride) continue; // once the roads are known, to stand at the kerb
            const at = kerbOf(s);
            const model = models.makeTrafficLight();
            l = { entity: layer.add({ object: model.group, lng: at.lng, lat: at.lat, heading: at.heading }), model };
            lights.set(s.id, l);
          }
          l.model.show(signalState(s.group, wall).light);
        }
      }

      /** A red (or amber) light just ahead that this step would run: how long until green. */
      function redLightAhead(step: number) {
        if (traveller.mode === "walk" || !signalsHere.length) return null;
        const ahead = signalAhead(signalsHere, traveller.pos, traveller.heading, 40);
        // Stop 6 m short of it; already at it (it changed as you got there): go on.
        if (!ahead || ahead.ahead < 4 || ahead.ahead - step > 6) return null;
        const wait = waitForGreen(ahead.signal.group, Date.now());
        return wait > 0 ? wait : null;
      }

      function showRed(seconds: number | null) {
        if (seconds === redShown) return;
        redShown = seconds;
        setHud((h) => ({ ...h, redLight: seconds }));
      }

      function holdAtRed(wait: number, now: number) {
        traveller.v = 0;
        redAt = now;
        showRed(Math.max(1, Math.ceil(wait / 1000)));
        if (now - redWarnedAt > 60_000) {
          redWarnedAt = now;
          say("🚦 Red light! Wait for green.");
        }
      }

      function skyAndTrafficTick(now: number) {
        lightsTick(now);
        darkTick(now);
        sandalsTick(now);
        parkedTick(now);
        strandGuideTick(now);
        const wall = Date.now();
        if (now - lastSky > 30_000) {
          lastSky = now;
          updateSky(wall);
          drawTraffic(wall);
        }
        // Often: a car covers 30 m a second even in a go-slow, 150 m on a free road.
        if (now - lastTraffic > 200) {
          lastTraffic = now;
          trafficHere(wall);
        }
      }

      // ---- The journey planner (design doc 7.8) ---------------------------
      // A place more than a city away: work out the ways there (fly, a long-distance
      // bus, a train, driving) as steps, then guide the player through them, drawing
      // only the current step. The journey is kept on this device across reloads.
      type ActiveJourney = { journey: Journey; step: number };
      const JOURNEY_KEY = "loota:journey";
      let journey: ActiveJourney | null = null;
      let journeyResumed = false;
      let lastJourneyTick = -Infinity;
      try {
        const saved = localStorage.getItem(JOURNEY_KEY);
        if (saved) journey = JSON.parse(saved) as ActiveJourney;
      } catch {
        journey = null;
      }
      const saveJourney = () => {
        try {
          if (journey) localStorage.setItem(JOURNEY_KEY, JSON.stringify(journey));
          else localStorage.removeItem(JOURNEY_KEY);
        } catch {
          // Not kept: fine.
        }
      };

      async function nearestStop(kind: "bus" | "train" | "plane", p: { lng: number; lat: number }) {
        const { data } = await supabase.rpc("stops_near", { p_kind: kind, p_lng: p.lng, p_lat: p.lat, p_limit: 1 });
        return ((data ?? []) as TransitStop[])[0] ?? null;
      }
      /** The motor park nearest a point, within `deg` degrees (long-distance buses leave from these). */
      async function nearestPark(p: { lng: number; lat: number }, deg: number) {
        const { data } = await supabase
          .from("transit_stops")
          .select("id, kind, name, lng, lat, line_id, code, park")
          .eq("kind", "bus")
          .eq("park", true)
          .gte("lng", p.lng - deg)
          .lte("lng", p.lng + deg)
          .gte("lat", p.lat - deg)
          .lte("lat", p.lat + deg);
        return (
          ((data ?? []) as Omit<TransitStop, "metres" | "line">[])
            .map((s) => ({ ...s, line: null, metres: Math.round(geo.distanceM([p.lng, p.lat], [s.lng, s.lat])) }))
            .sort((a, b) => a.metres - b.metres)[0] ?? null
        );
      }

      /** The ways to a far place, fastest first; null when it's near enough to just go. */
      async function journeyOptions(place: Place): Promise<Journey[] | null> {
        const from = { ...traveller.pos };
        if (geo.distanceM([from.lng, from.lat], [place.lng, place.lat]) <= LOCAL_M) return null;
        const options: Journey[] = [];
        const tries: Promise<void>[] = [];
        if (flyingMakesSense(from, place)) {
          tries.push(
            (async () => {
              const [a, b] = await Promise.all([nearestStop("plane", from), nearestStop("plane", place)]);
              if (!a || !b || a.id === b.id) return;
              const after = goLeg(b, place);
              options.push(
                journeyOf("fly", place, [goLeg(from, a), rideLeg("plane", a, b), after],
                  after.metres > 40_000 ? `The nearest airport is ${geo.formatDistance(after.metres)} from ${place.name} by road: a long way after landing.` : undefined),
              );
            })(),
          );
        }
        if (coachPossible(from, place)) {
          tries.push(
            (async () => {
              const [a, b] = await Promise.all([nearestPark(from, 0.6), nearestPark(place, 0.25)]);
              if (!a || !b || a.id === b.id) return;
              options.push(journeyOf("coach", place, [goLeg(from, a), rideLeg("bus", a, b), goLeg(b, place)]));
            })(),
          );
        }
        // A train, wherever both ends are near stations on the same line.
        tries.push(
          (async () => {
            const [a, b] = await Promise.all([nearestStop("train", from), nearestStop("train", place)]);
            if (!a || !b || a.id === b.id || !a.line_id || a.line_id !== b.line_id || a.metres > 40_000 || b.metres > 40_000) return;
            const { data } = await supabase.from("transit_stops").select("id, along_m").in("id", [a.id, b.id]);
            const along = new Map(((data ?? []) as { id: number; along_m: number }[]).map((s) => [s.id, s.along_m]));
            if (along.size < 2) return;
            options.push(journeyOf("train", place, [goLeg(from, a), rideLeg("train", a, b, Math.abs(along.get(a.id)! - along.get(b.id)!)), goLeg(b, place)]));
          })(),
        );
        await Promise.all(tries);
        // Driving: your own motorbike or car, by road, within a long-distance bus's range.
        const motor = owned.find((v) => v.kind !== "bicycle" && !v.broken_at);
        if (motor && coachPossible(from, place)) {
          const metres = Math.round(geo.distanceM([from.lng, from.lat], [place.lng, place.lat]) * 1.3);
          const fuel = (metres / 1000) * VEHICLES[motor.kind].fuelPerKm;
          options.push(
            journeyOf("drive", place, [{ kind: "go", to: place, metres, seconds: metres / movement.baseSpeed(motor.kind), fare: null, how: `Drive your ${vehicleName(motor.kind)}` }],
              fuel > motor.fuel ? `Needs about ${Math.round(fuel)}% of a tank: fill up on the way (you have ${Math.round(motor.fuel)}%).` : undefined),
          );
        }
        return options.sort((a, b) => a.seconds - b.seconds);
      }

      /** Directions to a place: straight there if it's near, otherwise the ways there to choose from. */
      async function routeTo(place: Place) {
        if (geo.distanceM([traveller.pos.lng, traveller.pos.lat], [place.lng, place.lat]) <= LOCAL_M) {
          void planDirections({ lng: place.lng, lat: place.lat }, place.name);
          return;
        }
        setJourneyPlan({ place, options: null, message: null });
        // Abroad, the place's stops come in first if they aren't yet (a few seconds), then the ways there.
        const lookingUp = await lookUpArea(place);
        const options = await journeyOptions(place);
        if (disposed) return;
        if (!options) {
          setJourneyPlan(null);
          void planDirections({ lng: place.lng, lat: place.lat }, place.name);
          return;
        }
        const soon = lookingUp ? ` Its bus stations are still being looked up: check again in a moment.` : "";
        setJourneyPlan({
          place,
          options,
          message: options.length ? (soon ? soon.trim() : null) : `No bus, train or plane goes there from here. You can still take the road.${soon}`,
        });
      }

      /**
       * Outside Nigeria a place's area may not have its bus stops, stations and lines yet (they come in as hunters go:
       * src/lib/fill-area.ts): brings them in (its own square before the answer, a few seconds; the rest after). True
       * if they're still not in (the service busy, or another fill nearby going on).
       */
      async function lookUpArea(p: { lng: number; lat: number }) {
        if (inNigeria(p)) return false;
        try {
          const res = await fetch("/api/world/fill", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ lng: p.lng, lat: p.lat }) });
          return res.ok && !((await res.json()) as { filled: boolean }).filled;
        } catch {
          return false;
        }
      }

      function startJourney(j: Journey) {
        journey = { journey: j, step: 0 };
        saveJourney();
        say(`Journey to ${j.place.name}: ${j.legs.length} steps. First: ${legText(j.legs[0])}.`, true);
        beginStep();
      }

      /** Draw the current step (only a step you go yourself has a route; a ride starts at its stop). */
      function beginStep() {
        if (!journey) return;
        const leg = journey.journey.legs[journey.step];
        if (leg.kind === "go") {
          const already = trip && geo.distanceM([trip.to.lng, trip.to.lat], [leg.to.lng, leg.to.lat]) < 60;
          if (!already) void planDirections({ lng: leg.to.lng, lat: leg.to.lat }, leg.to.name);
        }
        showJourney();
      }

      function endJourney(done = false) {
        if (!journey) return;
        if (done) say(`🧭 You've made it to ${journey.journey.place.name}. Journey complete!`, true);
        journey = null;
        saveJourney();
        showJourney();
      }

      function showJourney() {
        if (!journey) {
          setHud((h) => (h.journey ? { ...h, journey: null } : h));
          return;
        }
        const { legs } = journey.journey;
        const leg = legs[journey.step];
        const atStop = leg.kind === "ride" && !ride && geo.distanceM([traveller.pos.lng, traveller.pos.lat], [leg.from.lng, leg.from.lat]) <= stopReach(leg.from);
        // This step's way isn't drawn: ended, or a tap on the map took its place (owner, 1 Nov 2026).
        const needsWay = leg.kind === "go" || (!atStop && !ride);
        const view = {
          place: journey.journey.place.name,
          step: journey.step + 1,
          total: legs.length,
          text: leg.kind === "ride" && !atStop && !ride ? `Get to ${leg.from.name} to board` : legText(leg),
          board:
            atStop && leg.kind === "ride"
              ? `${ticketed({ mode: leg.mode, from: leg.from, metres: leg.metres }) ? (leg.mode === "plane" ? "🛫 Check in" : "🎫 Buy a ticket") : `Board ${TRANSIT[leg.mode].icon}`} · about ${leg.fare.toLocaleString("en-NG")} coins`
              : null,
          lost: needsWay && (!trip || trip.name === "the marked spot"),
        };
        setHud((h) => (JSON.stringify(h.journey) === JSON.stringify(view) ? h : { ...h, journey: view }));
      }

      /** At the stop: price the ride exactly and board, with the place itself as where to go after. */
      async function boardJourney() {
        if (!journey) return;
        const leg = journey.journey.legs[journey.step];
        if (leg.kind !== "ride") return;
        const place = journey.journey.place;
        const quote =
          leg.mode === "bus"
            ? await quoteBus(leg.from, place)
            : await quoteTo(leg.from, { id: leg.to.id, name: leg.to.name, code: leg.to.code, lng: leg.to.lng, lat: leg.to.lat, metres: leg.metres, fare: leg.fare, seconds: leg.seconds });
        if (typeof quote === "string") {
          say(quote, true);
          return;
        }
        if (ticketed(quote)) {
          // Tickets at the ticket office (a station's, a motor park's), flights checked in at the desk: in, or the way there.
          const where = ticketOffice({ ...quote, then: place });
          if (where) say(where, true);
          return;
        }
        const problem = await board({ ...quote, then: place }, false);
        if (problem) say(problem, true);
        showJourney();
      }

      /** The journey's current step, drawn again: the way to its end, or to the stop to board at. */
      function journeyWay() {
        if (!journey) return;
        const leg = journey.journey.legs[journey.step];
        const to = leg.kind === "go" ? leg.to : leg.from;
        replaced = null;
        say(`🧭 Back on your journey: the way to ${to.name}.`);
        void planDirections({ lng: to.lng, lat: to.lat }, to.name, true);
      }

      /** Move the journey on as the player gets places. */
      function journeyTick(now: number) {
        if (!journey || now - lastJourneyTick < 1000) return;
        lastJourneyTick = now;
        if (!journeyResumed && vehiclesLoaded) {
          journeyResumed = true;
          // After a reload: draw the current step again (not while a vehicle waits at the roadside for fuel: that way first).
          if (!ride && !strandedVehicle()) beginStep();
        }
        const { legs } = journey.journey;
        const leg = legs[journey.step];
        const here: [number, number] = [traveller.pos.lng, traveller.pos.lat];
        if (leg.kind === "go") {
          const next = legs[journey.step + 1];
          const reach = next?.kind === "ride" ? stopReach(next.from) : 60; // the same as "at the stop" (it was 20 m more: no Board button)
          if (geo.distanceM(here, [leg.to.lng, leg.to.lat]) <= reach) {
            if (!next) return endJourney(true);
            journey.step++;
            saveJourney();
            say(`🧭 Step ${journey.step + 1} of ${legs.length}: you're at ${next.kind === "ride" ? next.from.name : leg.to.name}. ${next.kind === "ride" ? (ticketed({ mode: next.mode, from: next.from, metres: next.metres }) ? (next.mode === "plane" ? "Check in when you're ready." : "Buy your ticket at the office when you're ready.") : "Board when you're ready.") : ""}`, true);
            beginStep();
            return;
          }
        } else if (!ride && geo.distanceM(here, [leg.to.lng, leg.to.lat]) <= 5000 && geo.distanceM(here, [leg.from.lng, leg.from.lat]) > 5000) {
          // Off the bus, train or plane at the far end: on to the last step (the ride already mapped it).
          journey.step++;
          saveJourney();
          if (journey.step >= legs.length) return endJourney(true);
          beginStep();
          return;
        }
        showJourney();
      }

      // ---- The lamp: Detours, whispers and the Orb (design doc 7.4, 7.5) -------
      // Nothing hidden is drawn on the map; the lamp holds it, one thing at a time,
      // with the way there drawn only when the player asks. It glows while what it
      // holds is new to the player.
      let lamp: LampState | null = null;
      let lampOff = false; // racing in a live hunt: no lamp (free roam is its ground)
      let lampAt = -Infinity;
      let lampShownAt = -Infinity;
      const LAMP_SEEN_KEY = "loota:lamp-seen";
      const seenLamp = new Set<string>();
      try {
        for (const id of JSON.parse(localStorage.getItem(LAMP_SEEN_KEY) ?? "[]") as string[]) seenLamp.add(id);
      } catch {
        // Private browsing: everything counts as new this visit.
      }

      async function refreshLamp(): Promise<LampState> {
        lampAt = performance.now();
        await savePosition(); // the lamp looks around where the server last saw the player
        const { data } = await supabase.rpc("lamp_state");
        type RawItem =
          | ({ type: "detour" } & Omit<LampDetour, "endsAt"> & { endsAt: string })
          | { type: "whisper"; id: string; lng: number; lat: number; metres: number; endsAt: string }
          | { type: "orb"; id: string; lng: number; lat: number; metres: number; endsAt: string };
        const raw = data as { now: string; current: RawItem | null; hunt?: boolean; off?: boolean; restUntil?: string; riding?: boolean } | null;
        if (disposed || !raw) return lamp ?? { current: null };
        const skew = Date.now() - Date.parse(raw.now);
        const here: [number, number] = [traveller.pos.lng, traveller.pos.lat];
        const before = lamp?.current?.id ?? null;
        const c = raw.current;
        const current: LampItem | null = !c
          ? null
          : c.type === "whisper"
            ? { ...c, endsAt: Date.parse(c.endsAt) + skew, direction: compassWord(geo.compassFromHeading(geo.headingOf(here, [c.lng, c.lat]))) }
            : { ...c, endsAt: Date.parse(c.endsAt) + skew };
        lamp = { current, inHunt: raw.hunt !== false, restUntil: raw.restUntil ? Date.parse(raw.restUntil) + skew : undefined, riding: !!raw.riding };
        lampOff = !!raw.off;
        // Something new: say so (the lamp glows too).
        if (current && current.id !== before && !seenLamp.has(current.id)) {
          say(
            current.type === "detour"
              ? `🪔 The lamp glows: ${current.title}. Open it to see.`
              : current.type === "orb"
                ? "🪔 The lamp burns purple: the Lockdown Orb has surfaced."
                : "🪔 The lamp whispers: something is hidden nearby.",
          );
        }
        showLamp();
        return lamp;
      }

      function showLamp() {
        if (!lamp) return;
        const item = lamp.current;
        const at: [number, number] = [traveller.pos.lng, traveller.pos.lat];
        const detourHere =
          item?.type === "detour" &&
          !ride &&
          !visit &&
          !item.mine &&
          item.endsAt > Date.now() &&
          !(item.capacity !== null && item.claimed >= item.capacity) &&
          geo.distanceM(at, [item.lng, item.lat]) <= DETOUR_REACH_M
            ? item
            : null;
        // Which way it points: what it holds, else the Djinn's seal once one is broken (far away, as a rule)
        const seal = djinn?.stage === "chosen" && !djinnOff ? djinn.chosen : null;
        const target = item ? [item.lng, item.lat] as [number, number] : seal ? [seal.lng, seal.lat] as [number, number] : null;
        const point =
          target && !ride
            ? {
                deg: Math.round((geo.compassFromHeading(geo.headingOf(at, target)) - map.getBearing() + 360) % 360),
                metres: Math.round(geo.distanceM(at, target)),
              }
            : null;
        const view = { has: !!item, unseen: !!item && !seenLamp.has(item.id), off: lampOff, point };
        setHud((h) =>
          h.lamp.has === view.has &&
          h.lamp.unseen === view.unseen &&
          h.lamp.off === view.off &&
          JSON.stringify(h.lamp.point) === JSON.stringify(view.point) &&
          h.detourHere?.id === detourHere?.id
            ? h
            : { ...h, lamp: view, detourHere },
        );
      }

      function lampSeen() {
        if (!lamp?.current) return;
        seenLamp.add(lamp.current.id);
        try {
          localStorage.setItem(LAMP_SEEN_KEY, JSON.stringify([...seenLamp].slice(-300)));
        } catch {
          // Not saved: fine.
        }
        showLamp();
      }

      function lampTick(now: number) {
        // On a bus, train, plane or taxi the lamp rests (it can't send you anywhere); it looks again once you're off.
        if (ride) {
          if (lamp?.current) {
            lamp = { ...lamp, current: null };
            showLamp();
          }
          return;
        }
        if (lampStale || now - lampAt > 30_000) {
          lampStale = false;
          void refreshLamp();
        } else if (now - lampShownAt > 1000) {
          lampShownAt = now;
          showLamp();
        }
      }

      // ---- Repair shops: a broken-down vehicle is walked into a shop nearby (RepairScene) ----
      type RepairJson = Omit<RepairJob, "readyAt"> & { readyAt: string | null; now: string };
      let repairs: RepairJob[] = [];
      const repairMarkers = new Map<number, import("@/game/ThreeMapLayer").MapEntity[]>();
      let lastRepairCheck = 0;
      const toJob = (j: RepairJson): RepairJob => ({
        id: j.id,
        kind: j.kind,
        shop: j.shop,
        keeper: j.keeper,
        lng: j.lng,
        lat: j.lat,
        price: j.price,
        waitS: j.waitS,
        readyAt: j.readyAt ? Date.parse(j.readyAt) + (Date.now() - Date.parse(j.now)) : null,
      });

      /** The shops on the map: the keeper, a sign, and vehicles waiting outside. */
      function showRepairs() {
        for (const [id, entities] of repairMarkers) {
          if (repairs.some((j) => j.id === id)) continue;
          for (const e of entities) layer.remove(e);
          repairMarkers.delete(id);
        }
        for (const j of repairs) {
          if (repairMarkers.has(j.id) || !network) continue; // (placed at the kerb once the roads are known)
          const { origin } = shopPlacement(j);
          const keeper = models.buildAvatar(keeperLook(j.keeper));
          keeper.root.add(layer.billboard(models.makeNameplate(j.kind === "bicycle" ? "BICYCLE REPAIRS" : "MECHANIC", "#B8322A")));
          const k = 1.6 * layer.enlargement();
          const east = (m: number) => origin.lng + (m * k) / (111320 * Math.cos((origin.lat * Math.PI) / 180));
          repairMarkers.set(j.id, [
            layer.add({ object: keeper.root, lng: origin.lng, lat: origin.lat, heading: 0 }),
            layer.add({ object: models.makeVehicleModel(j.kind === "bicycle" ? "bicycle" : "motorbike"), lng: east(1), lat: origin.lat, heading: 0 }),
            layer.add({ object: models.makeVehicleModel(j.kind === "bicycle" ? "bicycle" : "car"), lng: east(-1.3), lat: origin.lat, heading: 0.4 }),
          ]);
        }
      }

      // ---- In-world scenes (owner, 18 Oct 2026: "not a modal; an open-roof building where we can see inside, and
      // the user interacts depending on the event"). Going into a place happens on the map: it stands at the kerb
      // with no roof (a repair shop, a buka, a petrol station's forecourt, a hospital ward, a renter's spot), the
      // camera glides down to look in, the hunter walks in; what they say floats over their heads and the replies
      // sit in a strip at the bottom (EventScene's world mode). What happens inside follows the event (the scene
      // tells the map: SceneMoment). The people inside are drawn bigger than on the street.
      const SCENE_SCALE = 1.7;
      const SCENE_ZOOM = 19.3;
      const SCENE_PITCH = 48;
      const SCENE_PAD = small ? 190 : 150; // the reply strip's height: the place sits above it
      type PlaceKind = "repair" | "meal" | "fuel" | "ward" | "roadside" | "hire" | "road" | "ticket" | "quiz" | "trial" | "vault" | "pump" | "service" | "flat";
      type Walker = {
        av: ReturnType<typeof models.buildAvatar>;
        x: number;
        z: number;
        tx: number;
        tz: number;
        face: number;
        /** Sitting on a bench (its height), lying on a bed, or riding off. */
        seat: number | null;
        lying: boolean;
        riding: VehicleKind | null;
      };
      type InWorld = {
        kind: PlaceKind;
        spots: import("@/game/models3d").PlaceSpots;
        entity: import("@/game/ThreeMapLayer").MapEntity;
        keeper: Walker;
        you: Walker;
        facing: number;
        opened: number;
        closing: number | null;
        cam: { lng: number; lat: number; bearing: number; zoom: number; pitch: number };
        /** Things on the street that are inside now (the shop's keeper, the renter): hidden until you leave. */
        hidden: import("@/game/ThreeMapLayer").MapEntity[];
        /** The scene's own state in React, cleared as you walk out. */
        closeScene: () => void;
        job?: RepairJob;
        vehicle?: import("three").Object3D;
        sparkles?: import("three").Object3D;
        buka?: ReturnType<typeof models.makeOpenBuka>;
        hall?: ReturnType<typeof models.makeTicketHall>;
        shrine?: ReturnType<typeof models.makeLampShrine>;
        circle?: ReturnType<typeof models.makeKeyScene>;
        vault?: ReturnType<typeof models.makeDjinnVault>;
        vulcanizer?: ReturnType<typeof models.makeVulcanizer>;
        star?: import("three").Object3D;
        terminal?: ReturnType<typeof models.makeTerminal>;
        /** When the bag went on the scale (check-in). */
        bagAt?: number;
        petrol?: ReturnType<typeof models.makeOpenPetrol>;
        /** Flashing lights (the patrol van's). */
        lights?: import("three").Object3D[];
        /** The latest moment the scene told the map about. */
        moment: SceneMoment | null;
        servedAt: number;
        /** The reply strip's height, as the camera keeps the place above it. */
        pad: number;
        /** On the ward's bed (or the ground) being treated: lying still, the nurse at the bedside. */
        treating?: boolean;
        /** When the treatment ended (else when the place opened): waking up. */
        wokeAt?: number;
      };
      let inWorld: InWorld | null = null;

      /** A spot inside (model units) on the map, at the place's current size. */
      function insideAt(w: InWorld, x: number, z: number) {
        const s = layer.enlargement() * (w.entity.scaleBy ?? 1);
        const f = w.facing;
        const east = (x * Math.cos(f) + z * Math.sin(f)) * s;
        const south = (-x * Math.sin(f) + z * Math.cos(f)) * s;
        return {
          lng: w.entity.lng + east / (111320 * Math.cos((w.entity.lat * Math.PI) / 180)),
          lat: w.entity.lat - south / 110574,
          metresPerUnit: s,
        };
      }

      /**
       * Where a place stands: at the kerb of the road nearest its spot (`kerbM` from the road's middle), its
       * doorway to the street. Worked out once the roads are known, then kept.
       */
      const placements = new Map<string, { origin: LngLat; facing: number; door: LngLat; net: unknown }>();
      let cutOff: { net: unknown; edges: Uint8Array } | null = null;
      const cutOffOf = (net: NonNullable<typeof network>) => {
        if (cutOff?.net !== net) cutOff = { net, edges: roads.cutOffEdges(net) };
        return cutOff.edges;
      };
      function placeAtKerb(key: string, at: LngLat, kerbM = 8, withinM = 50) {
        // Kept while the roads stay the same (a place mid-scene doesn't move); worked out again on new roads (the
        // first ones, from the map tiles while our own load, can put it on the wrong road).
        const known = placements.get(key);
        if (known && (known.net === network || inWorld)) return known;
        // On a road the hunter can reach: never a cut-off pocket (an airfield's own roads, a fenced yard).
        const rp = network ? roads.snapToNetwork(network, at, 0, cutOffOf(network)) : null;
        const road = network && rp ? roads.positionOf(network, rp) : null;
        if (!road || geo.distanceM([road.lng, road.lat], [at.lng, at.lat]) > withinM) {
          return { origin: at, facing: geo.headingOf([at.lng, at.lat], [traveller.pos.lng, traveller.pos.lat]), door: at };
        }
        const right = besideBus(road, road.heading, 1, 0);
        const side = (right.lng - road.lng) * (at.lng - road.lng) + (right.lat - road.lat) * (at.lat - road.lat) < 0 ? -1 : 1;
        const origin = besideBus(road, road.heading, side * kerbM, 0);
        const placed = { origin, facing: geo.headingOf([origin.lng, origin.lat], [road.lng, road.lat]), door: { lng: road.lng, lat: road.lat }, net: network as unknown };
        placements.set(key, placed);
        return placed;
      }
      const shopPlacement = (job: RepairJob) => placeAtKerb(`repair:${job.id}`, { lng: job.lng, lat: job.lat });

      /** Into a place on the map: it grows in at the kerb, the camera looks in, the people take their places. */
      function openPlace(o: {
        kind: PlaceKind;
        key: string;
        at: LngLat;
        group: import("three").Object3D;
        spots: import("@/game/models3d").PlaceSpots;
        keeper: { look: AvatarLook; at: { x: number; z: number } };
        /** Where you appear, and where you go first. */
        you: { from: { x: number; z: number }; to: { x: number; z: number }; lying?: boolean };
        hidden?: import("@/game/ThreeMapLayer").MapEntity[];
        kerbM?: number;
        withinM?: number;
        closeScene: () => void;
        extra?: Partial<InWorld>;
      }) {
        if (inWorld || ride) return false;
        const { origin, facing } = placeAtKerb(o.key, o.at, o.kerbM, o.withinM);
        const walker = (look: AvatarLook, spot: { x: number; z: number }, face: number): Walker => {
          const av = models.buildAvatar(look);
          av.root.position.set(spot.x, 0.14, spot.z);
          av.root.rotation.y = face;
          o.group.add(av.root);
          return { av, x: spot.x, z: spot.z, tx: spot.x, tz: spot.z, face, seat: null, lying: false, riding: null };
        };
        const keeper = walker(o.keeper.look, o.keeper.at, 0);
        const you = walker(JSON.parse(lookKey) as AvatarLook, o.you.from, Math.PI);
        you.tx = o.you.to.x;
        you.tz = o.you.to.z;
        you.lying = !!o.you.lying;
        const entity = layer.add({ object: o.group, lng: origin.lng, lat: origin.lat, heading: facing, scaleBy: 0.01 });
        inWorld = {
          kind: o.kind,
          spots: o.spots,
          entity,
          keeper,
          you,
          facing,
          opened: performance.now(),
          closing: null,
          cam: { lng: traveller.pos.lng, lat: traveller.pos.lat, bearing: camBearing, zoom: map.getZoom(), pitch: map.getPitch() },
          hidden: o.hidden ?? [],
          closeScene: o.closeScene,
          moment: null,
          servedAt: 0,
          pad: SCENE_PAD,
          ...o.extra,
        };
        for (const e of inWorld.hidden) e.object.visible = false;
        me.object.visible = false; // you're the one inside
        traveller.v = 0;
        controls.current.go = false;
        map.setMaxZoom(20);
        setInside(o.kind);
        // Saved for the broadcast: how it's built and where everyone stands
        if (sceneModel) {
          // Your vehicle (or wheel, or jerry can), added beside the model: the broadcast builds and places it too
          const v = o.extra?.vehicle;
          const prop = v?.userData.prop as string | undefined;
          sceneStarted({
            kind: o.kind,
            model: sceneModel,
            origin,
            facing,
            spots: o.spots,
            keeper: { look: o.keeper.look, at: o.keeper.at },
            you: { from: o.you.from, to: o.you.to, lying: !!o.you.lying },
            ...(v && prop ? { vehicle: { prop, x: v.position.x, y: v.position.y, z: v.position.z, ry: v.rotation.y, rz: v.rotation.z, s: v.scale.x } } : {}),
          });
        }
        sceneModel = null;
        return true;
      }

      function openShopScene(job: RepairJob) {
        if (inWorld || ride || visit) return;
        const group = built("makeOpenShop", models.makeOpenShop, job.kind === "bicycle" ? "bicycle" : "workshop", job.shop); // the people go in it too
        const S = models.SHOP_SPOTS;
        const returning = !!job.readyAt;
        const vehicle = models.makeVehicleModel(job.kind);
        vehicle.userData.prop = job.kind; // (the broadcast builds it too)
        vehicle.rotation.y = Math.PI / 2;
        vehicle.position.set(returning ? S.stand.x : S.outside.x + 1.4, 0.14, returning ? S.stand.z : S.outside.z);
        group.add(vehicle);
        const sparkles = models.makeSparkles();
        sparkles.position.set(S.stand.x, 0.14, S.stand.z);
        sparkles.visible = false;
        group.add(sparkles);
        const opened = openPlace({
          kind: "repair",
          key: `repair:${job.id}`,
          at: { lng: job.lng, lat: job.lat },
          group,
          spots: { ...S },
          keeper: { look: keeperLook(job.keeper), at: returning && job.readyAt! > Date.now() ? S.work : S.keeper },
          you: { from: S.outside, to: S.customer },
          hidden: repairMarkers.get(job.id) ?? [],
          closeScene: () => setRepairOpen(null),
          extra: { job, vehicle, sparkles },
        });
        if (opened) setRepairOpen(job);
      }

      /** Sitting down at a buka: the cook at the pots, the menu on the wall; you go to the bench. */
      function openMealPlace(offer: MealOffer, menu: string[], at: LngLat) {
        const S = models.BUKA_SPOTS;
        const buka = built("makeOpenBuka", models.makeOpenBuka, offer.place === "Place to eat" ? "Buka" : offer.place, menu);
        return openPlace({
          kind: "meal",
          key: `meal:${offer.id}`,
          at,
          group: buka.group,
          spots: S,
          keeper: { look: keeperLook(offer.cook), at: S.keeper },
          you: { from: S.outside, to: { x: S.seat!.x, z: S.seat!.z } },
          closeScene: () => setMealOpen(null),
          extra: { buka },
        });
      }

      /** At the pump: your vehicle alongside it, the attendant by the kiosk; you step out to talk. */
      function openFuelPlace(offer: FuelOffer, at: LngLat, id: number) {
        const S = models.FUEL_SPOTS;
        const petrol = built("makeOpenPetrol", models.makeOpenPetrol, offer.station === "Petrol station" ? "Petrol" : offer.station);
        // The vehicle at the pump; or, when it stands at the roadside out of fuel, the jerry can the attendant fills.
        const vehicle = offer.stranded ? models.makeJerryCan() : models.makeVehicleModel(offer.kind);
        if (offer.stranded) vehicle.scale.setScalar(2.2);
        vehicle.userData.prop = offer.stranded ? "jerrycan" : offer.kind;
        vehicle.position.set(S.stand.x, offer.stranded ? 0.5 : 0.1, S.stand.z);
        petrol.group.add(vehicle);
        return openPlace({
          kind: "fuel",
          key: `fuel:${id}`,
          at,
          group: petrol.group,
          spots: S,
          kerbM: 10,
          keeper: { look: { ...keeperLook(offer.attendant), topColour: "#1E9E62", extra: "cap" }, at: S.keeper },
          you: { from: { x: S.stand.x + 1.3, z: S.stand.z }, to: S.customer },
          closeScene: () => {
            setFuelOpen(null);
            adviseCarryBack();
          },
          extra: { petrol, vehicle },
        });
      }

      /** Waking up: on the ward's bed with the nurse beside it, or on the ground with the paramedic and the ambulance. */
      function openWardPlace(d: Discharge, at: LngLat) {
        const ward = !!d.hospital;
        const S = ward ? models.WARD_SPOTS : models.ROADSIDE_SPOTS;
        const look = ward
          ? { ...keeperLook(d.nurse), hair: "bun" as const, topColour: "#F4F1EA", bottomsColour: "#F4F1EA", extra: "none" as const }
          : { ...keeperLook(d.nurse), topColour: "#1E9E62", bottomsColour: "#1E9E62", extra: "cap" as const };
        return openPlace({
          kind: ward ? "ward" : "roadside",
          key: `ward:${at.lng.toFixed(5)},${at.lat.toFixed(5)}`,
          at,
          group: ward ? built("makeOpenWard", models.makeOpenWard, d.hospital === "Hospital" ? "Hospital" : d.hospital!) : built("makeRoadsideCare", models.makeRoadsideCare),
          spots: S,
          kerbM: ward ? 8 : 5,
          keeper: { look, at: S.keeper },
          you: { from: S.stand, to: S.customer, lying: true },
          closeScene: () => {
            setDischarge(null);
            setTreatment(null);
          },
        });
      }

      /** The renter's spot in the side street: the renter under the umbrella, your ride on its stand. */
      function openHirePlace(offer: RentalOffer, at: LngLat, hidden: import("@/game/ThreeMapLayer").MapEntity[]) {
        const S = models.HIRE_SPOTS;
        const group = built("makeHireStand", models.makeHireStand, offer.kind);
        const vehicle = models.makeVehicleModel(offer.kind);
        vehicle.userData.kind = offer.kind; // what you ride off on
        vehicle.userData.prop = offer.kind;
        vehicle.rotation.y = Math.PI / 2;
        vehicle.position.set(S.stand.x, 0, S.stand.z);
        group.add(vehicle);
        return openPlace({
          kind: "hire",
          key: `hire:${at.lng.toFixed(5)},${at.lat.toFixed(5)}`,
          at,
          group,
          spots: S,
          kerbM: 5,
          keeper: { look: keeperLook(offer.renter), at: S.keeper },
          you: { from: S.outside, to: S.customer },
          hidden,
          closeScene: () => setRentOpen(null),
          extra: { vehicle },
        });
      }

      /**
       * Stopped on the road (a checkpoint, a stranded traveller, a seller's stall): the scene at the kerb where you
       * are, your vehicle in the road beside it; you step off to talk.
       */
      function openRoadPlace(e: RoadEvent) {
        const S = models.ROAD_EVENT_SPOTS;
        let group: import("three").Object3D;
        let lights: import("three").Object3D[] | undefined;
        if (e.kind === "checkpoint") {
          const c = built("makeCheckpointScene", models.makeCheckpointScene);
          group = c.group;
          lights = c.lights;
        } else if (e.kind === "seller" && e.game) group = built("makeGameTable", models.makeGameTable, e.game.type);
        else if (e.kind === "seller") group = built("makeStallScene", models.makeStallScene, `${e.npc}'s snacks`);
        else group = built("makeTravellerScene", models.makeTravellerScene);
        const riding = traveller.mode === "walk" ? null : (traveller.mode as VehicleKind);
        if (riding) {
          const vehicle = models.makeVehicleModel(riding);
          vehicle.rotation.y = Math.PI / 2; // along the road
          vehicle.position.set(S.stand.x, 0, S.stand.z);
          group.add(vehicle);
        }
        const look = e.kind === "checkpoint" ? OFFICER : e.kind === "seller" ? keeperLook(e.npc) : lookForId(`traveller:${e.npc}`);
        return openPlace({
          kind: "road",
          key: `road:${e.id}`,
          at: { ...traveller.pos },
          group,
          spots: S,
          kerbM: 6,
          keeper: { look, at: S.keeper },
          you: { from: riding ? { x: S.stand.x - 1.2, z: S.stand.z } : S.outside, to: S.customer },
          closeScene: () => {
            roadDone();
            setRoadEvent(null);
          },
          extra: { lights },
        });
      }

      // ---- Tickets and check-in (owner, 18 Oct 2026: "for trains, the user must go and purchase the ticket; at the
      // airport, the user must go and check in"). A station's ticket office stands at the road nearest the station
      // (within the 150 m the server allows), an airport's terminal at the road nearest it (within its 2 km).
      const TICKET_AT_M = 30;
      /** What it's called: a station, a motor park (its own name), an airport. */
      const officeName = (st: TransitStop) => (st.kind === "train" ? `${st.name} station` : st.name);
      /** The desk here: the one the chosen trip leaves from, else a station's or an airport's, else a motor park's. */
      const officeHere = () => {
        const list = (near?.here ?? []).filter(hasOffice);
        return list.find((st) => st.id === pendingTicket?.from.id) ?? list.find((st) => st.kind !== "bus") ?? list[0] ?? null;
      };
      let pendingTicket: TransitQuote | null = null; // chosen in the travel panel, to buy at the office
      const boards = new Map<number, string[]>(); // each station's or airport's departures, for its board
      /** The desk the server knows (it insists on it), else the road nearest the stop. */
      const deskOf = (st: TransitStop) =>
        st.desk_lng != null && st.desk_lat != null
          ? { at: { lng: st.desk_lng, lat: st.desk_lat }, withinM: 60 }
          : { at: { lng: st.lng, lat: st.lat }, withinM: st.kind === "plane" ? 1900 : 140 };
      const ticketDoor = (st: TransitStop) => {
        const d = deskOf(st);
        return placeAtKerb(`ticket:${st.id}`, d.at, 9, d.withinM);
      };

      function openTicketPlace(st: TransitStop, quote: TransitQuote | null) {
        if (!hasOffice(st)) return;
        const plane = st.kind === "plane";
        const S = plane ? models.TERMINAL_SPOTS : models.TICKET_SPOTS;
        const clerk = nameFor("clerk", String(st.id));
        // The departures board: the trip chosen, then where else the line or airport goes (looked up as you approach).
        const board = [...(quote ? [quote.label] : []), ...(boards.get(st.id) ?? []).filter((r) => r !== quote?.label)].slice(0, 5);
        const hall = plane ? null : built("makeTicketHall", models.makeTicketHall, st.name, board, st.kind === "bus");
        const terminal = plane ? built("makeTerminal", models.makeTerminal, `${st.name}${st.code ? ` (${st.code})` : ""}`, board) : null;
        const opened = openPlace({
          kind: "ticket",
          key: `ticket:${st.id}`,
          at: deskOf(st).at,
          withinM: deskOf(st).withinM,
          kerbM: 9,
          group: (hall ?? terminal)!.group,
          spots: S,
          keeper: { look: { ...keeperLook(clerk), topColour: plane ? "#2F6FEB" : "#1E9E62", extra: "none" }, at: S.keeper },
          you: { from: S.outside, to: S.customer },
          closeScene: () => setTicketOpen(null),
          extra: { hall: hall ?? undefined, terminal: terminal ?? undefined },
        });
        if (!opened) return;
        pendingTicket = null;
        setTicketOpen({ stop: st, clerk, quote });
      }

      /** At a ticket office or check-in desk's door: the button to go in. */
      let lastTicketCheck = 0;
      // At a station (owner, 19 Oct 2026: "the buy ticket for train… not showing a scene or anything when I got to the
      // ticket location"): the button shows as soon as the server counts you at the station, with how far the office
      // door is, and a "TICKETS" sign hangs over the door so you can see where it is.
      let ticketSign: { id: number; entity: import("@/game/ThreeMapLayer").MapEntity } | null = null;
      function showTicketSign(st: TransitStop | null, door: LngLat | null) {
        if (ticketSign && (!st || ticketSign.id !== st.id)) {
          layer.remove(ticketSign.entity);
          ticketSign = null;
        }
        if (!st || !door) return;
        if (ticketSign) {
          ticketSign.entity.lng = door.lng;
          ticketSign.entity.lat = door.lat;
          return;
        }
        const group = models.makeSignPost();
        const plate = layer.billboard(models.makeNameplate(st.kind === "plane" ? "🛫 CHECK-IN" : "🎫 TICKETS", "#1E9E62"));
        plate.position.y = 5;
        plate.scale.setScalar(1.6);
        group.add(plate);
        ticketSign = { id: st.id, entity: layer.add({ object: group, lng: door.lng, lat: door.lat }) };
      }
      function ticketTick(now: number) {
        if (now - lastTicketCheck < 500) return;
        lastTicketCheck = now;
        let here: { kind: "train" | "plane" | "bus"; name: string; away: number } | null = null;
        let station: TransitStop | null = null;
        let at: LngLat | null = null;
        if (!ride && !visit && !inWorld && network && near) {
          for (const st of [officeHere()].filter((x): x is TransitStop => !!x)) {
            const { door } = ticketDoor(st);
            const away = geo.distanceM([traveller.pos.lng, traveller.pos.lat], [door.lng, door.lat]);
            // An airport's Check in only once a flight from it is chosen in the travel panel: never just for being
            // near (an airport reaches 2 km) or having landed there (owner, 2 Nov 2026: following the Lamp near the
            // airport "it changed to airport check in… when I land in any airport, the check in action button should be
            // removed. It confuses users").
            const wanted = st.kind !== "plane" || pendingTicket?.from.id === st.id;
            if (wanted) here = { kind: st.kind as "train" | "plane" | "bus", name: officeName(st), away: away <= TICKET_AT_M ? 0 : Math.round(away / 10) * 10 };
            station = st;
            at = door;
            if (!boards.has(st.id)) {
              boards.set(st.id, []);
              const id = st.id;
              void supabase.rpc("transit_destinations", { p_stop: id }).then(({ data }) => {
                boards.set(id, ((data ?? []) as { name: string }[]).map((d) => d.name));
              });
            }
            break;
          }
        }
        showTicketSign(inWorld ? null : station, at);
        setHud((h) => (JSON.stringify(h.ticketHere) === JSON.stringify(here) ? h : { ...h, ticketHere: here }));
      }

      /**
       * The gold button: into the ticket office (with the trip chosen in the travel panel, if it's from here). A few
       * steps from its door you walk straight in; further, the way to it is drawn.
       */
      function enterTicket() {
        const st = officeHere();
        if (!st) return;
        const { door } = ticketDoor(st);
        const away = geo.distanceM([traveller.pos.lng, traveller.pos.lat], [door.lng, door.lat]);
        const quote = pendingTicket?.from.id === st.id ? pendingTicket : null;
        if (away <= TICKET_AT_M) {
          openTicketPlace(st, quote);
          return;
        }
        const office = st.kind === "plane" ? `${st.name}'s check-in` : `${officeName(st)}'s ticket office`;
        if (away <= 110 && !ride && !visit) {
          // Walk over to the door and in (the server is told where you are first: it checks you're at the desk).
          traveller.pos = { lng: door.lng, lat: door.lat };
          traveller.v = 0;
          if (network) onRoad = roads.snapToNetwork(network, traveller.pos, traveller.heading);
          void savePosition(true).then(() => openTicketPlace(st, quote));
          return;
        }
        void planDirections({ lng: door.lng, lat: door.lat }, office);
        say(`${office[0].toUpperCase()}${office.slice(1)} is ${geo.formatDistance(away)} away: follow the line to the green sign.`, true);
      }

      /** From the travel panel: go in if at the door, else the way to it. */
      function ticketOffice(quote: TransitQuote): string | null {
        const st = quote.from;
        const { door } = ticketDoor(st);
        const away = geo.distanceM([traveller.pos.lng, traveller.pos.lat], [door.lng, door.lat]);
        const office = st.kind === "plane" ? `${st.name}'s check-in desk` : `${officeName(st)}'s ticket office`;
        if (away <= TICKET_AT_M) {
          setTransitOpen(false);
          openTicketPlace(st, quote);
          return null;
        }
        pendingTicket = quote;
        void planDirections(door, office, true);
        return `${st.kind === "plane" ? "Check in" : "Buy your ticket"} at ${office}, ${geo.formatDistance(away)} away: follow the blue line, then tap ${st.kind === "plane" ? "🛫 Check in" : "🎫 Ticket office"}.`;
      }

      setTicketActions({
        destinations: async (stop) => {
          const { data } = await supabase.rpc("transit_destinations", { p_stop: stop.id });
          return (data ?? []) as import("@/game/transit").TransitDestination[];
        },
        quoteTo: (stop, to) => quoteTo(stop, to),
        board: (quote) => board(quote, false),
        elsewhere: () => {
          closePlace();
          setTransitOpen(true);
        },
      });

      /** A landmark's plaza (the guide by the star) or the Lamp's spot (the messenger by the glowing lamp), where you stand. */
      function openQuizPlace(kind: "landmark" | "detour", name: string, host: AvatarLook) {
        if (!network) return false;
        const S = models.PLAZA_SPOTS;
        const plaza = kind === "landmark" ? built("makeLandmarkPlaza", models.makeLandmarkPlaza, name) : null;
        const shrine = kind === "detour" ? built("makeLampShrine", models.makeLampShrine) : null;
        return openPlace({
          kind: "quiz",
          key: `quiz:${kind}:${traveller.pos.lng.toFixed(5)},${traveller.pos.lat.toFixed(5)}`,
          at: { ...traveller.pos },
          group: (plaza ?? shrine)!.group,
          spots: S,
          kerbM: 6,
          keeper: { look: host, at: S.keeper },
          you: { from: S.outside, to: S.customer },
          closeScene: () => setQuizOpen(null),
          extra: { shrine: shrine ?? undefined, star: plaza?.star },
        });
      }

      // ---- The key's trial on the map: the Keeper of the Key by the open chest in a ring of standing stones, where
      // the chest rose; the questions in a strip (HuntPanel's KeyTrial, world mode). The Keeper raises their arms
      // at each right answer; won, they cheer a moment before you leave with the key; failed, you're thrown away.
      // Each key's place is its own scene (owner, 19 Oct 2026): a market with its market woman, a monument's plaza with a
      // guide, a beach with a fisherman… chosen for the key in /admin; the stone circle and the Keeper elsewhere.
      function openTrialPlace() {
        if (inWorld || !network) return;
        const S = models.TRIAL_SPOTS;
        const scene: KeyScene = chest?.scene ?? "circle";
        const info = KEY_SCENE_INFO[scene];
        const circle = built("makeKeyScene", models.makeKeyScene, scene, info.sign);
        setTrialKeeper(info.keeper.name);
        openPlace({
          kind: "trial",
          key: `trial:${traveller.pos.lng.toFixed(5)},${traveller.pos.lat.toFixed(5)}`,
          at: chest?.spot ?? { ...traveller.pos },
          group: circle.group,
          spots: S,
          kerbM: 7,
          keeper: { look: info.keeper.look, at: S.keeper },
          you: { from: S.outside, to: S.customer },
          hidden: chest ? [chest.entity] : [],
          closeScene: () => {},
          extra: { circle },
        });
      }
      function trialEvent(e: Event) {
        const { on, outcome } = (e as CustomEvent<{ on: boolean; outcome?: string }>).detail;
        if (on) return openTrialPlace();
        if (inWorld?.kind !== "trial") return;
        if (outcome === "key" || outcome === "finished") {
          // Well done: the Keeper cheers, then you leave with the key.
          inWorld.moment = { type: "won" };
          inWorld.servedAt = performance.now();
          window.setTimeout(() => closePlace(), 1600);
        } else closePlace();
      }
      function trialStep() {
        if (inWorld?.kind !== "trial") return;
        inWorld.moment = { type: "won" };
        inWorld.servedAt = performance.now();
      }
      window.addEventListener("loota:trial", trialEvent);
      window.addEventListener("loota:trial-step", trialStep);

      // ---- The Djinn's chamber on the map: the vault at the chosen place, the Djinn hovering by its door. You go to
      // whichever room you're working on; the wheel turns, the floor's stones glow where you step, the scales tip;
      // mastered, the door swings open on the Wonder's light; failed, the whirlwind takes you.
      const DJINN: AvatarLook = { skin: "#7C4DCC", hair: "bald", hairColour: "#1B120C", top: "hoodie", topColour: "#3B1F66", bottomsColour: "#2A1747", extra: "none" };
      function openVault(chamber: DjinnChamber) {
        if (inWorld || !network) return;
        const S = models.VAULT_SPOTS;
        const vault = built("makeDjinnVault", models.makeDjinnVault, chamber.place, chamber.cipher, chamber.floor.grid.length, chamber.floor.grid[0]?.length ?? 3);
        const opened = openPlace({
          kind: "vault",
          key: `vault:${chamber.id}`,
          at: { ...traveller.pos },
          group: vault.group,
          spots: S,
          kerbM: 8,
          keeper: { look: DJINN, at: S.keeper },
          you: { from: S.outside, to: S.rooms[0] },
          closeScene: () => setDjinnOpen(null),
          extra: { vault },
        });
        const w = inWorld as InWorld | null;
        if (opened && w) w.keeper.av.root.scale.setScalar(1.6); // bigger than life
      }

      /** A flat by the roadside: your motorbike or car where it stopped, the spare and toolbox on the kerb, the vulcanizer you brought (or a passer-by). */
      function openFlatPlace(offer: FlatOffer, v: VehicleRow) {
        const S = models.ROAD_EVENT_SPOTS;
        const group = built("makeFlatScene", models.makeFlatScene);
        const vehicle = models.makeVehicleModel(offer.kind);
        vehicle.rotation.y = Math.PI / 2; // along the road
        vehicle.position.set(S.stand.x, 0, S.stand.z);
        vehicle.userData.prop = offer.kind;
        group.add(vehicle);
        return openPlace({
          kind: "flat",
          key: `flat:${v.kind}`,
          at: { ...traveller.pos },
          group,
          spots: S,
          kerbM: 6,
          keeper: { look: { ...keeperLook(offer.mechanic), topColour: "#4A5A3A", extra: "cap" }, at: S.keeper },
          you: { from: S.outside, to: S.customer },
          closeScene: () => setFlatOpen(null),
          extra: { vehicle },
        });
      }

      /** At the vulcanizer's: your bicycle on the stand, the compressor, the vulcanizer. */
      function openPumpPlace(offer: PumpOffer, spot: LngLat & { id: number }) {
        const S = models.VULCANIZER_SPOTS;
        const v = built("makeVulcanizer", models.makeVulcanizer, offer.place.length > 22 ? local("Vulcanizer", "Tyre shop") : offer.place);
        const bike = offer.wheel ? models.makeRolledWheel() : models.makeVehicleModel("bicycle");
        bike.rotation.y = Math.PI / 2;
        bike.position.set(S.stand.x, offer.wheel ? 0.5 : 0.1, S.stand.z);
        if (offer.wheel) bike.scale.setScalar(1.4);
        bike.userData.prop = offer.wheel ? "wheel" : "bicycle";
        v.group.add(bike);
        return openPlace({
          kind: "pump",
          key: `pump:${spot.id}`,
          at: spot,
          group: v.group,
          spots: S,
          kerbM: 6,
          keeper: { look: { ...keeperLook(offer.keeper), topColour: "#5B4636", extra: "cap" }, at: S.keeper },
          you: { from: S.outside, to: S.customer },
          closeScene: () => setPumpOpen(null),
          extra: { vulcanizer: v, vehicle: bike },
        });
      }

      /** At the mechanic's: the open workshop, your motorbike or car on the stand, the mechanic at the engine. */
      function openServicePlace(offer: ServiceOffer, spot: LngLat & { id: number }) {
        const S = models.SHOP_SPOTS;
        const group = built("makeOpenShop", models.makeOpenShop, "workshop", offer.place.length > 22 ? "Mechanic" : offer.place);
        const vehicle = models.makeVehicleModel(offer.kind);
        vehicle.rotation.y = Math.PI / 2;
        vehicle.position.set(S.stand.x, 0.14, S.stand.z);
        vehicle.userData.prop = offer.kind;
        group.add(vehicle);
        const sparkles = models.makeSparkles();
        sparkles.position.set(S.stand.x, 0.14, S.stand.z);
        sparkles.visible = false;
        group.add(sparkles);
        return openPlace({
          kind: "service",
          key: `service:${spot.id}`,
          at: spot,
          group,
          spots: { ...S },
          keeper: { look: { ...keeperLook(offer.mechanic), topColour: "#2F4A6E", extra: "cap" }, at: S.keeper },
          you: { from: S.outside, to: S.customer },
          closeScene: () => setServiceOpen(null),
          extra: { vehicle, sparkles },
        });
      }

      /** Walk out: back to the street (riding, if you rented), the camera rises, the place folds away. */
      function closePlace() {
        const w = inWorld;
        if (!w || w.closing !== null) return;
        w.closing = performance.now();
        w.you.seat = null;
        w.you.lying = false;
        w.you.tx = w.spots.outside.x;
        w.you.tz = w.spots.outside.z;
        w.closeScene();
        sceneEnded();
      }

      function endPlace() {
        const w = inWorld;
        if (!w) return;
        layer.remove(w.entity);
        for (const e of w.hidden) e.object.visible = true;
        me.object.visible = true;
        inWorld = null;
        map.setMaxZoom(GAME_ZOOM);
        map.setPadding(chasePad());
        setInside(null);
        for (const el of document.querySelectorAll<HTMLElement>("[data-bubble]")) el.style.visibility = "hidden";
      }

      /** What the scene says is happening (the plate served, the fuel going in, the bike rented). */
      function sceneMoment(m: SceneMoment) {
        const w = inWorld;
        if (!w) return;
        w.moment = m;
        if (m.type === "served") {
          w.servedAt = performance.now();
          w.buka?.plate(null, { base: m.base, side: m.side });
        }
        if (m.type === "plate") w.buka?.plate(m.state);
        if (m.type === "meter") w.petrol?.meter(m.n);
        if (m.type === "ticket") w.hall?.ticket(true);
        if (w.vault) {
          if (m.type === "room") {
            const to = models.VAULT_SPOTS.rooms[m.n] ?? models.VAULT_SPOTS.rooms[0];
            w.you.tx = to.x;
            w.you.tz = to.z;
          }
          if (m.type === "cipher") w.vault.wheel(m.shift);
          if (m.type === "path") w.vault.path(m.path);
          if (m.type === "scales") w.vault.scales(m.stones, m.tilt);
          if (m.type === "won") w.vault.open();
          if (m.type === "whirlwind") w.servedAt = performance.now();
        }
        if (m.type === "won") {
          w.shrine?.reward(true);
          w.servedAt = performance.now(); // (the moment of winning: the host cheers)
        }
        if (m.type === "bag") w.bagAt = performance.now();
        if (m.type === "rented") {
          w.you.tx = w.spots.stand.x + 0.2;
          w.you.tz = w.spots.stand.z;
        }
      }

      const ease = (k: number) => k * k * (3 - 2 * k);

      /** One frame inside: the place growing in, people walking, sitting and working, the camera, the bubbles. */
      function placeStep(now: number, dt: number, t: number) {
        const w = inWorld!;
        const S = w.spots;
        const opening = ease(Math.min(1, (now - w.opened) / 1400));
        const leaving = w.closing === null ? 0 : ease(Math.min(1, (now - w.closing) / 1600));
        w.entity.scaleBy = SCENE_SCALE * Math.max(0.01, ease(Math.min(1, (now - w.opened) / 700)) * (1 - ease(Math.max(0, (leaving - 0.6) / 0.4))));
        const m = w.moment;

        // Where the keeper goes, by the event.
        let keeperSpot: { x: number; z: number } = S.keeper;
        let working = false;
        if (w.kind === "repair" && w.job) {
          const ready = !!w.job.readyAt && Date.now() >= w.job.readyAt;
          working = !!w.job.readyAt && !ready;
          if (working) keeperSpot = S.work;
        } else if (w.kind === "meal" && m?.type === "served" && now - w.servedAt < 4000) {
          keeperSpot = S.work; // bringing the plate to the table
        } else if (w.kind === "service" && m?.type === "pumping") {
          keeperSpot = S.work; // at the engine with a spanner
          working = true;
        } else if (w.kind === "pump" && m?.type === "pumping") {
          keeperSpot = S.work; // at the bicycle, working on the tyre
          working = true;
        } else if (w.kind === "fuel" && (m?.type === "pumping" || m?.type === "meter")) {
          keeperSpot = S.work; // at the pump, nozzle in the tank
          working = true;
        } else if ((w.kind === "ward" || w.kind === "roadside") && (w.treating || now - (w.wokeAt ?? w.opened) < 2600)) {
          keeperSpot = { x: S.stand.x - 1.4, z: S.stand.z + 0.4 }; // by the bed while you're treated, and as you wake
          working = !!w.treating;
        }
        // A flat by the road: the one changing it kneels by the wheel (the mechanic, or you with your jack while they
        // show you how), the vehicle jacked up a little.
        const flatWork = w.kind === "flat" && m?.type === "pumping" ? { x: S.stand.x - 1, z: S.stand.z - 1.3 } : null;
        const youWorking = !!flatWork && m?.type === "pumping" && m.by === "you" && w.closing === null;
        if (flatWork && !youWorking) {
          keeperSpot = flatWork;
          working = true;
        }
        if (w.kind === "flat" && w.closing === null) {
          const to = youWorking && flatWork ? flatWork : S.customer;
          w.you.tx = to.x;
          w.you.tz = to.z;
        }
        w.keeper.tx = keeperSpot.x;
        w.keeper.tz = keeperSpot.z;

        // Waking up: lying still for a moment, then up and over to talk.
        if (w.you.lying && !w.treating && now - (w.wokeAt ?? w.opened) > 2200 && w.closing === null) w.you.lying = false;

        const step = (p: Walker, speed: number) => {
          const dx = p.tx - p.x;
          const dz = p.tz - p.z;
          const d = Math.hypot(dx, dz);
          const still = p.lying || p.seat !== null;
          const go = still ? 0 : Math.min(d, speed * dt);
          if (d > 0.02 && !still) {
            p.x += (dx / d) * go;
            p.z += (dz / d) * go;
            p.face = Math.atan2(dx, dz);
          }
          p.av.root.position.set(p.x, 0.14 + (p.seat ?? 0) + (p.lying ? 0.75 : 0), p.z);
          p.av.root.rotation.y = p.face;
          models.animateAvatar(
            p.av,
            { mode: p.riding ?? "walk", phase: p.lying ? "fainted" : "idle", moving: d > 0.02 && !still ? 0.8 : 0, distance: go, sitting: p.seat !== null },
            dt,
            t,
          );
          return d <= 0.02;
        };
        const youThere = step(w.you, w.you.riding ? 4 : 2.6);
        const keeperThere = step(w.keeper, 2.2);

        // You: at the buka you sit down on the bench; at the renter's, you get on and ride.
        if (youThere && w.closing === null && w.kind === "meal" && S.seat && w.you.seat === null && Math.abs(w.you.x - S.seat.x) < 0.05) {
          w.you.seat = S.seat.y;
          w.you.face = 0;
        }
        if (w.kind === "hire" && m?.type === "rented" && youThere && !w.you.riding && w.vehicle) {
          w.vehicle.visible = false;
          w.you.riding = (w.vehicle.userData.kind as VehicleKind | undefined) ?? "bicycle";
          w.you.face = Math.PI / 2;
        }
        const toStand = (p: Walker) => Math.atan2(S.stand.x - p.x, S.stand.z - p.z);
        const youWork: 0 | 1 = youWorking && youThere ? 1 : 0;
        if (youWork) {
          w.you.face = toStand(w.you); // at the wheel with your jack
          models.poseAtWork(w.you.av, 1, t);
        } else if (youThere && w.closing === null && w.you.seat === null && !w.you.lying && !w.you.riding) {
          w.you.face = Math.atan2(w.keeper.x - w.you.x, w.keeper.z - w.you.z); // talking to the keeper
        }
        if (keeperThere && !working) w.keeper.face = Math.atan2(w.you.x - w.keeper.x, w.you.z - w.keeper.z);
        // Bent over the vehicle with a spanner, or holding the nozzle in the tank.
        const keeperWork: 0 | 1 | 2 =
          !keeperThere || !working ? 0 : w.kind === "repair" || w.kind === "pump" || w.kind === "service" || w.kind === "flat" ? 1 : 2;
        if (keeperWork) {
          w.keeper.face = w.kind === "flat" ? toStand(w.keeper) : Math.PI / 2;
          models.poseAtWork(w.keeper.av, keeperWork, t);
        }
        if (w.kind === "flat" && w.vehicle) w.vehicle.rotation.z = flatWork ? 0.08 : 0; // up on the jack
        if (w.kind === "meal" && m?.type === "served" && keeperThere && keeperSpot === S.work) w.buka?.plate("full");
        if (w.kind === "service" && w.sparkles) w.sparkles.visible = m?.type === "filled"; // like new

        // The event's things.
        if (w.kind === "repair" && w.job && w.vehicle && w.sparkles) {
          const ready = !!w.job.readyAt && Date.now() >= w.job.readyAt;
          if (w.closing === null && !youThere && !w.job.readyAt) w.vehicle.position.set(w.you.x + 1.4, 0.14, w.you.z);
          else if (w.closing !== null && ready) w.vehicle.position.set(w.you.x + 1.4, 0.14, w.you.z); // you take it with you
          else w.vehicle.position.set(S.stand.x, 0.14, S.stand.z);
          w.vehicle.rotation.z = ready ? 0 : 0.28;
          w.sparkles.visible = ready && w.closing === null;
          w.sparkles.rotation.y += dt * 1.5;
        }
        if (w.petrol) w.petrol.hose.visible = keeperThere && working;
        if (w.vulcanizer && w.vehicle) {
          w.vulcanizer.running(keeperThere && working, t); // the compressor shakes while it runs
          w.vehicle.rotation.z = m?.type === "filled" ? 0 : 0.18; // leaning on the stand until done
        }
        if (w.terminal) {
          // Your bag: by you, then on the scale for a moment, then along the belt and away.
          const since = w.bagAt === undefined ? -1 : (now - w.bagAt) / 1000;
          w.terminal.bag(since < 0 ? "you" : since < 1.2 ? "scale" : since < 4.2 ? (since - 1.2) / 3 : null);
        }
        if (w.shrine) {
          // Purple smoke curling up from the lamp; the prize turning over it once won.
          w.shrine.smoke.forEach((s, i) => {
            const k = ((t * 0.45 + i * 0.25) % 1 + 1) % 1;
            s.position.y = 1.2 + k * 1.6;
            s.position.x = models.PLAZA_SPOTS.stand.x + 0.7 + Math.sin(t * 2 + i) * 0.25;
            (s.material as import("three").MeshBasicMaterial).opacity = 0.5 * (1 - k);
          });
          w.shrine.prize.rotation.y += dt * 2;
          w.shrine.prize.position.y = 1.9 + Math.sin(t * 3) * 0.12;
        }
        if (w.star) w.star.rotation.y += dt * (w.moment?.type === "won" ? 6 : 1.2);
        if (w.vault) {
          // The Djinn hovers, rising and sinking; the Wonder turns in its light once the door is open.
          w.keeper.av.root.position.y = 0.9 + Math.sin(t * 1.6) * 0.18;
          w.vault.prize.rotation.y += dt * 2;
          if (w.moment?.type === "whirlwind") {
            // The wind: you spin and lift off the cursed floor.
            w.you.face += dt * 14;
            w.you.av.root.rotation.y = w.you.face;
            w.you.av.root.position.y = 0.14 + Math.min(3, ((now - w.servedAt) / 1000) * 1.5);
          }
        }
        if (w.circle) {
          // Torches flicker; the key's light breathes over the chest.
          w.circle.flames.forEach((f, i) => f.scale.set(1, 0.8 + 0.35 * Math.abs(Math.sin(t * 9 + i * 1.7)), 1));
          (w.circle.glow.material as import("three").MeshBasicMaterial).opacity = 0.18 + 0.1 * Math.sin(t * 2.4);
        }
        if ((w.kind === "quiz" || w.kind === "trial" || w.kind === "vault") && w.moment?.type === "won" && keeperThere && now - w.servedAt < 1800) {
          w.keeper.av.armL.rotation.x = w.keeper.av.armR.rotation.x = -Math.PI; // hands up: well done!
        }
        if (w.lights) w.lights.forEach((l, i) => (l.visible = Math.floor(t * 4 + i) % 2 === 0)); // the patrol van's lights
        if (w.buka) {
          w.buka.steam.forEach((s, i) => {
            const k = ((t * 0.6 + i * 0.33) % 1 + 1) % 1;
            s.position.y = 1.6 + k * 1.2;
            (s.material as import("three").MeshBasicMaterial).opacity = 0.6 * (1 - k);
          });
        }

        // The camera: down from the street to look in from the doorway, and back up again on leaving; the place
        // sits above the reply strip, however tall its words make it.
        const strip = document.querySelector<HTMLElement>("[data-scene-strip]")?.offsetHeight;
        if (strip) w.pad += (strip - w.pad) * Math.min(1, 4 * dt);
        const k = w.closing === null ? opening : 1 - leaving;
        // Looking a little past the middle, so the place sits low above the replies; under a tall sheet (the chamber's
        // rooms), nearer the middle, or its far end goes under the status bar.
        const centre = insideAt(w, 0, -S.depth * (w.pad > 320 ? 0.48 : 0.62));
        const back = { lng: traveller.pos.lng, lat: traveller.pos.lat };
        const target = geo.compassFromHeading(w.facing + Math.PI);
        const turn = ((target - w.cam.bearing) % 360 + 540) % 360 - 180;
        map.jumpTo({
          center: [back.lng + (centre.lng - back.lng) * k, back.lat + (centre.lat - back.lat) * k],
          bearing: w.cam.bearing + turn * k,
          zoom: w.cam.zoom + (SCENE_ZOOM - w.cam.zoom) * k,
          pitch: w.cam.pitch + (SCENE_PITCH - w.cam.pitch) * k,
          padding: { top: chasePad().top * (1 - k), left: 0, right: 0, bottom: w.pad * k },
        });
        if (w.closing !== null) camBearing = w.cam.bearing + turn * k;

        // The bubbles over their heads (lower when sitting or lying).
        const bubble = (sel: string, p: Walker) => {
          const el = document.querySelector<HTMLElement>(`[data-bubble="${sel}"]`);
          if (!el) return;
          const spot = insideAt(w, p.x, p.z);
          const head = p.lying ? 1.5 : p.seat !== null ? 2.6 : 3.1;
          const screen = layer.screenOf(spot.lng, spot.lat, head * spot.metresPerUnit);
          if (!screen || w.closing !== null) {
            el.style.visibility = "hidden";
            return;
          }
          // Over their head, kept on screen (below the status chips).
          const half = el.offsetWidth / 2 + 8;
          el.style.left = `${Math.max(half, Math.min(window.innerWidth - half, screen.x))}px`;
          el.style.top = `${Math.max(el.offsetHeight + 100, screen.y)}px`;
          el.style.visibility = "visible";
        };
        bubble("them", w.keeper);
        bubble("you", w.you);

        // For the broadcast: where the keeper and you are going, whether at work and facing which way, and the vehicle,
        // each time it changes (at most every 0.4 s while it keeps changing: the vehicle wheeled in beside you).
        const rec = sceneRec;
        if (rec && !rec.world) {
          const r = (n: number) => Math.round(n * 100) / 100;
          const v = w.vehicle;
          const pose = JSON.stringify({
            k: [r(w.keeper.tx), r(w.keeper.tz), keeperWork, keeperWork ? r(w.keeper.face) : null],
            y: [r(w.you.tx), r(w.you.tz), youWork, youWork ? r(w.you.face) : null, w.you.riding],
            v: v ? [Math.round(v.position.x * 10) / 10, Math.round(v.position.z * 10) / 10, r(v.rotation.z), v.visible ? 1 : 0] : null,
          });
          const flags = `${keeperWork}${youWork}`;
          if (pose !== rec.pose && (flags !== rec.poseFlags || now - rec.poseAt >= 400)) {
            rec.pose = pose;
            rec.poseFlags = flags;
            rec.poseAt = now;
            rec.queue.push([serverMs(), "pose", pose]);
            sceneFlush(rec);
          }
        }

        if (w.closing !== null && leaving >= 1) endPlace();
      }

      async function refreshRepairs() {
        const { data } = await supabase.rpc("my_repairs");
        if (disposed) return;
        repairs = ((data ?? []) as RepairJson[]).map(toJob);
        showRepairs();
      }

      /** Find (or recall) the repair shop for a broken-down vehicle, and point the way (drawn, if `route`). */
      async function findRepairShop(kind: VehicleKind, route: boolean) {
        await savePosition();
        const { data } = await supabase.rpc("repair_shop", { p_kind: kind });
        const r = data as { ok: boolean; reason?: string; job?: RepairJson } | null;
        if (disposed || !r?.ok || !r.job) return;
        const job = toJob(r.job);
        await refreshRepairs();
        const away = geo.distanceM([traveller.pos.lng, traveller.pos.lat], [job.lng, job.lat]);
        if (route) void planDirections({ lng: job.lng, lat: job.lat }, job.shop, true, false);
        adviceKey = "repair";
        advicePlace = { name: job.shop, lng: job.lng, lat: job.lat };
        setHud((h) => ({
          ...h,
          advice: {
            key: "repair",
            title: `Your ${vehicleName(kind)} needs a repair`,
            where: job.shop,
            text: `${job.shop} can fix your ${vehicleName(kind)}: ${geo.formatDistance(away)} away, ${job.price} coins. ${route ? "Follow the blue line, then go in." : "Tap for the way there."}`,
            place: advicePlace,
          },
        }));
      }

      /** At a shop the player's vehicle is booked into: the Enter button. */
      function repairTick(now: number) {
        if (now - lastRepairCheck < 500) return;
        lastRepairCheck = now;
        const at: [number, number] = [traveller.pos.lng, traveller.pos.lat];
        if (repairs.length && repairs.some((j) => !repairMarkers.has(j.id))) showRepairs(); // once the roads are known
        // At the shop's door (and within the 60 m of its spot the server allows).
        const shop =
          ride || visit || inWorld
            ? null
            : (repairs.find((j) => {
                const { door } = shopPlacement(j);
                return geo.distanceM(at, [door.lng, door.lat]) <= 30 && geo.distanceM(at, [j.lng, j.lat]) <= 58;
              }) ?? null);
        setHud((h) => (h.repairHere?.id === shop?.id && h.repairHere?.readyAt === shop?.readyAt ? h : { ...h, repairHere: shop }));
      }

      setRepairActions({
        agree: async (job) => {
          await savePosition(); // the server checks you're in the shop
          const { data, error } = await supabase.rpc("repair_agree", { p_job: job.id });
          const r = data as { ok: boolean; reason?: string; job?: RepairJson; balance?: number } | null;
          if (error || !r) return "error";
          if (!r.ok || !r.job) return r.reason === "coins" ? "coins" : r.reason === "far" ? "far" : "error";
          const done = toJob(r.job);
          repairs = repairs.map((j) => (j.id === done.id ? done : j));
          if (inWorld?.job?.id === done.id) inWorld.job = done; // the keeper gets to work
          const balance = r.balance;
          if (balance != null) setHud((h) => ({ ...h, coins: balance }));
          void refreshVehicles();
          return done;
        },
        collect: async (job) => {
          const { data } = await supabase.rpc("repair_collect", { p_job: job.id });
          const r = data as { ok: boolean; kind?: VehicleKind } | null;
          if (!r?.ok) return false;
          await refreshVehicles();
          await refreshRepairs();
          clearAdvice("repair");
          if (trip && geo.distanceM([trip.to.lng, trip.to.lat], [job.lng, job.lat]) < 60) endDirections();
          say(`Your ${vehicleName(job.kind)} is back in your pocket, as good as new. Take it out with the vehicle button.`);
          return true;
        },
      });
      void refreshRepairs();

      setLampActions({
        refresh: async () => {
          const s = await refreshLamp();
          lampSeen();
          return s;
        },
        start: async (d) => {
          await savePosition(); // the server checks the player is there
          const { data } = await supabase.rpc("start_detour", { p_detour: d.id });
          const r = data as { ok: boolean; reason?: string; title?: string; question?: string; options?: string[]; seconds?: number; deadline?: string; now?: string } | null;
          if (!r?.ok) {
            const why: Record<string, string> = {
              far: `Get to ${d.place} first: you need to be right there.`,
              full: "Too late: others claimed them all.",
              over: "This one's gone.",
              tried: "You've already tried this one.",
              hunting: "The lamp rests while you race in a hunt: it's back in free roam.",
            };
            return why[r?.reason ?? ""] ?? "Couldn't claim it just now. Try again.";
          }
          return {
            detourId: d.id,
            title: r.title!,
            question: r.question!,
            options: r.options!,
            seconds: r.seconds!,
            endsAt: Date.now() + (Date.parse(r.deadline!) - Date.parse(r.now!)),
          };
        },
        answer: async (detourId, choice) => {
          const { data } = await supabase.rpc("answer_detour", { p_detour: detourId, p_choice: choice });
          const r = data as ({ ok: boolean; balance?: number | null } & LampResult) | null;
          if (!r?.ok) return "Couldn't send your answer. Try again.";
          const balance = r.balance;
          if (balance != null) setHud((h) => ({ ...h, coins: balance }));
          if (r.outcome === "won" && (r.relic || r.item === "tyre_kit")) countRelics();
          lampStale = true; // done with: the next one comes
          return { outcome: r.outcome, answer: r.answer, coins: r.coins, relic: r.relic, item: r.item, qty: r.qty };
        },
        showWay: (to) => void routeTo({ name: to.name, detail: "", lng: to.lng, lat: to.lat }),
        dismiss: async (item) => {
          await supabase.rpc("lamp_dismiss", { p_kind: item.type, p_id: item.id });
          const s = await refreshLamp();
          lampSeen();
          return s;
        },
      });
      void refreshLamp();

      // ---- The Djinn's Wager (design doc 7.6) -------------------------------
      // Once a week the Djinn summons everyone at once through the lamp: his gate
      // puzzle, then his map of eight seals (one real). The way to the chosen seal
      // is drawn only when the player asks, through the journey planner.
      let djinn: DjinnState | null = null;
      let djinnOff = false; // racing in a live hunt: the Djinn waits for free roam
      const djinnToldOf = new Set<string>();
      let djinnAt = -Infinity;
      const noDjinn: DjinnState = { wager: null, stage: "over", gate: null, retryAt: null, favour: 0, riddle: null, seals: null, chosen: null };
      const djinnSeenKey = (id: string) => `loota:djinn-seen:${id}`;
      const djinnSeen = (id: string) => {
        try {
          return localStorage.getItem(djinnSeenKey(id)) === "1";
        } catch {
          return false;
        }
      };

      async function refreshDjinn(): Promise<DjinnState> {
        djinnAt = performance.now();
        const { data } = await supabase.rpc("djinn_state");
        type Raw = {
          now: string;
          wager: { id: string; wonder: string; extraWonder: string | null; prize?: DjinnPrize | null; startsAt: string; endsAt: string; claimedBy: string | null } | null;
          stage?: DjinnStage;
          gate?: (Omit<NonNullable<DjinnState["gate"]>, "deadline"> & { deadline: string }) | null;
          retryAt?: string | null;
          favour?: number | null;
          riddle?: string | null;
          seals?: DjinnState["seals"];
          chosen?: DjinnState["chosen"];
          off?: boolean;
        };
        const raw = data as Raw | null;
        if (disposed || !raw) return djinn ?? noDjinn;
        djinnOff = !!raw.off;
        const skew = Date.now() - Date.parse(raw.now);
        const at = (iso: string) => Date.parse(iso) + skew;
        const before = djinn?.wager?.id ?? null;
        const takenBefore = djinn?.wager?.claimedBy ?? null;
        djinn = {
          wager: raw.wager ? { ...raw.wager, extraWonder: raw.wager.extraWonder ?? null, prize: raw.wager.prize ?? null, startsAt: at(raw.wager.startsAt), endsAt: at(raw.wager.endsAt) } : null,
          stage: raw.stage ?? "over",
          gate: raw.gate ? { ...raw.gate, deadline: at(raw.gate.deadline) } : null,
          retryAt: raw.retryAt ? at(raw.retryAt) : null,
          favour: raw.favour ?? 0,
          riddle: raw.riddle ?? null,
          seals: raw.seals ?? null,
          chosen: raw.chosen ?? null,
        };
        // Told once a visit, when in free roam (racing in a hunt, the lamp isn't there: told when the hunt rests or ends)
        if (djinn.wager && djinn.stage === "summoned" && !djinnOff && !djinnToldOf.has(djinn.wager.id) && !djinnSeen(djinn.wager.id)) {
          djinnToldOf.add(djinn.wager.id);
          say("🧞 The lamp shakes and smokes purple: the Djinn has woken! Open the lamp.", true);
        }
        const taken = djinn.wager?.claimedBy;
        if (taken && !takenBefore && before === djinn.wager?.id && djinn.stage === "over") {
          say(`🧞 ${taken} has mastered the chamber and taken ${wonderOf(djinn.wager!.wonder).name}. The Wager is over.`, true);
        }
        showDjinn();
        return djinn;
      }

      function showDjinn() {
        const w = djinn?.wager;
        const view =
          w && djinn && !djinnOff
            ? {
                stage: djinn.stage,
                wonder: w.wonder,
                endsAt: w.endsAt,
                fresh: djinn.stage === "summoned" && !djinnSeen(w.id),
                place: djinn.chosen?.name ?? null,
                rivals: djinnRivals,
              }
            : null;
        setHud((h) => (JSON.stringify(h.djinn) === JSON.stringify(view) ? h : { ...h, djinn: view }));
      }

      function djinnTick(now: number) {
        if (now - djinnAt > 60_000) void refreshDjinn();
        djinnApproachTick(now);
      }

      // ---- The approach to the chosen seal: traps, rivals, the chamber ----
      // Hidden traps lie on two rings around the place (the server springs them);
      // other hunters who broke the same seal are reported as they close in; at the
      // place, the chamber.
      let approachAt = -Infinity;
      let rivalsAt = -Infinity;
      let rivalBand = Infinity;
      let djinnRivals: { count: number; nearest: number } | null = null;
      const TRAPS: Record<string, string> = {
        quicksand: "Quicksand! You're stuck, sinking slowly. Hold still… (25 s)",
        dart_wall: "A dart wall! You dive for cover: stuck 15 s, and 10 energy lost.",
        snake_pit: "A snake pit! You scramble out, bitten and shaken: 25 energy lost.",
        collapsing_bridge: "The bridge collapses under you! You're swept back 300 m.",
      };

      function djinnApproachTick(now: number) {
        const site = djinn?.stage === "chosen" && !djinnOff && !ride && !visit ? djinn.chosen : null;
        const d = site ? geo.distanceM([traveller.pos.lng, traveller.pos.lat], [site.lng, site.lat]) : Infinity;
        const here = site && d <= 300 ? { place: site.name } : null;
        setHud((h) => (h.djinnHere?.place === here?.place ? h : { ...h, djinnHere: here }));
        if (!site) return;
        if (d < 1300 && now - approachAt > 3000) {
          approachAt = now;
          void approach();
        }
        if (now - rivalsAt > 60_000) {
          rivalsAt = now;
          void watchRivals(site.name);
        }
      }

      async function approach() {
        await savePosition(); // the server checks the rings against where it last saw the player
        const { data } = await supabase.rpc("djinn_approach");
        const r = data as { quest: boolean; energy?: number; trap?: { kind: string; stuck?: number; lng?: number; lat?: number } | null } | null;
        const trap = r?.trap;
        if (disposed || !trap) return;
        if (r.energy != null) traveller.energy = r.energy;
        if (trap.stuck) {
          stuckUntil = performance.now() + trap.stuck * 1000;
          traveller.v = 0;
        }
        if (trap.lng != null && trap.lat != null) placeAt(trap.lng, trap.lat);
        setTrapFlash(true);
        window.setTimeout(() => setTrapFlash(false), 1400);
        say(TRAPS[trap.kind] ?? "A trap!", true);
      }

      async function watchRivals(place: string) {
        const { data } = await supabase.rpc("djinn_rivals");
        const r = data as { count: number; nearest: number | null } | null;
        djinnRivals = r && r.count > 0 && r.nearest != null ? { count: r.count, nearest: r.nearest } : null;
        showDjinn();
        if (!djinnRivals) return;
        const band = [500, 2000, 5000].find((b) => djinnRivals!.nearest <= b);
        if (band && band < rivalBand) {
          rivalBand = band;
          say(`⚠ A rival hunter is within ${geo.formatDistance(band)} of ${place}. Hurry!`, true);
        }
      }

      setDjinnActions({
        state: async () => {
          const s = await refreshDjinn();
          if (s.wager) {
            try {
              localStorage.setItem(djinnSeenKey(s.wager.id), "1");
            } catch {
              // Not kept: the summons shows again next time.
            }
            showDjinn();
          }
          return s;
        },
        startGate: async () => {
          const { data } = await supabase.rpc("djinn_start_gate");
          const r = data as { ok: boolean; reason?: string } | null;
          if (!r?.ok) {
            return r?.reason === "hunting"
              ? "The lamp rests while you race in a hunt: it's back in free roam."
              : r?.reason === "turned_away"
              ? "The Djinn will not see you yet."
              : r?.reason === "passed"
                ? "You've already passed his gate."
                : "The Djinn has gone back into the lamp.";
          }
          return refreshDjinn();
        },
        answerGate: async (cipher, path, weights) => {
          const { data } = await supabase.rpc("djinn_answer_gate", { p_cipher: cipher, p_path: path, p_weights: weights });
          const r = data as ({ ok: boolean } & GateVerdict) | null;
          if (!r?.ok) return "The Djinn didn't hear you. Try again.";
          void refreshDjinn();
          return { score: r.score, favour: r.favour, rooms: r.rooms };
        },
        choose: async (siteId) => {
          const { data } = await supabase.rpc("djinn_choose", { p_site: siteId });
          const r = data as { ok: boolean; reason?: string } | null;
          if (!r?.ok) return r?.reason === "chosen" ? "You've already broken a seal." : "That seal won't break.";
          return refreshDjinn();
        },
        showWay: (site) => void routeTo({ name: site.name, detail: site.country, lng: site.lng, lat: site.lat }),
        enterChamber: async () => {
          await savePosition(); // the server checks the player is at the place
          const { data } = await supabase.rpc("djinn_enter_chamber");
          type Raw = Omit<DjinnChamber, "id" | "deadline"> & { ok: boolean; reason?: string; chamber: string; deadline: string; now: string };
          const r = data as Raw | null;
          if (!r?.ok) {
            return r?.reason === "far"
              ? "The chamber's door is right at the place: get closer."
              : r?.reason === "hunting"
                ? "The lamp rests while you race in a hunt: it's back in free roam."
                : "The Djinn's Wager is over.";
          }
          return {
            id: r.chamber,
            place: r.place,
            seconds: r.seconds,
            deadline: Date.now() + (Date.parse(r.deadline) - Date.parse(r.now)),
            cipher: r.cipher,
            floor: r.floor,
            scales: r.scales,
          };
        },
        answerChamber: async (chamberId, cipher, path, weights) => {
          const { data } = await supabase.rpc("djinn_answer_chamber", { p_chamber: chamberId, p_cipher: cipher, p_path: path, p_weights: weights });
          const r = data as ({ ok: boolean } & ChamberResult) | null;
          if (!r?.ok) return "The chamber is silent. Try again.";
          const place = djinn?.chosen;
          if (r.outcome === "whirlwind" && r.dropAt) {
            const drop = r.dropAt;
            setWhirlwind(true);
            window.setTimeout(() => {
              if (disposed) return;
              snapReachM = 3000; // dropped on the airfield: onto its nearest road
              placeAt(drop.lng, drop.lat);
              setWhirlwind(false);
              const far = place ? geo.formatDistance(geo.distanceM([drop.lng, drop.lat], [place.lng, place.lat])) : "far";
              say(`🌪 The whirlwind spits you out at ${drop.name}, ${far} from ${place?.name ?? "the place"}. Come back and face the chamber again.`, true);
            }, 2500);
          } else if (r.outcome === "won") {
            say(
              r.wonder === "djinn_chest"
                ? "🧞 The Djinn's Chest is yours! Its coins are in your purse, its relics in your bag."
                : `🧞 ${wonderOf(r.wonder).name.replace(/^the /, "The ")} is yours! It's in your bag, and only you know.`,
              true,
            );
            countRelics(); // the bag button's badge
          } else if (r.outcome === "coin") {
            say("🪙 Your Djinn's Coin glowed and crumbled to dust: the whirlwind died at your feet. Face the chamber again.", true);
          }
          void refreshDjinn();
          return { outcome: r.outcome, rooms: r.rooms, wonder: r.wonder, extraWonder: r.extraWonder, prize: r.prize ?? null, dropAt: r.dropAt };
        },
      });
      void refreshDjinn();

      // ---- The Djinn's Wonders (design doc 7.7): using one, and hearing of every use ----
      type WonderEvent = { id: number; wonder: string; message: string; at: string; mine: boolean; hitMe: boolean; savedMe: boolean };
      type WonderNews = {
        now: string;
        latest: number;
        events: WonderEvent[];
        position: LngLat | null;
        frozenUntil: string | null;
        sandstorm: { until: string; by: string } | null;
        eyeUntil: string | null;
        cloakUntil: string | null;
        mirrorUntil: string | null;
        droughtUntil?: string | null;
        drop?: DropNews | null;
      };
      type EyeHunter = {
        id?: string;
        name: string;
        lng: number;
        lat: number;
        keysHeld: number;
        coins?: number;
        chasing: { key: number; lng: number; lat: number; radiusM: number } | null;
      };
      const WONDER_POLL_MS = 8000;
      /** Wonders that move whoever they hit, and ones that take or give keys. */
      const MOVES = new Set(["cataclysm_orb", "orb_of_return", "djinns_bargain"]);
      const CHANGES_KEYS = new Set(["cataclysm_orb", "orb_of_oblivion", "thiefs_hand", "master_key"]);
      /** What a Wonder did to you, after the news of it. */
      const HIT_YOU: Record<string, string> = {
        cataclysm_orb: "Your keys are gone, and you're back home.",
        orb_of_oblivion: "Your keys are gone.",
        orb_of_return: "You're back home. Your keys are safe.",
        hourglass_of_ages: "You can't move until the sand runs out.",
        thiefs_hand: "One of your keys was stolen.",
        djinns_bargain: "You were in the lead: now you stand where they stood.",
        drought_orb: "No fuel for sale for you for an hour. Fuel already in a jerry can still pours.",
      };
      const WONDER_REFUSED: Record<string, string> = {
        gone: "That Wonder has faded.",
        passive: "The Djinn's Coin works by itself: once, it spares you a wipe, a throw-back or the whirlwind.",
        no_hunt: "Its power wakes only in a live hunt you've joined. Keep it secret until then.",
        final_key: "The Lockdown Orb can't be raised on a hunt's final key.",
        dome_up: "A dome is already up in this hunt. Only one at a time.",
        where: "Pick a place for the carpet first.",
        trip: "Get off the bus, train or plane first.",
        no_map: "The Seer's Seal works on the Djinn's map: pass his gate while a Wager is on, then break it before you choose a seal.",
        not_at_key: "The Master Key turns only at your next key's spot. Find it, stand on it, then turn the Key. It stays in your bag.",
        nobody_near: "No hunter holding a key is within 1 km. The Hand stays in your bag.",
        no_leader: "There's no other hunter on the map to bargain with. The Bargain stays in your bag.",
        position: "Move a little first, then try again.",
      };
      let wondersAt = -Infinity;
      let wonderSince = -1; // the last Wonder news heard on this device (-1: never looked)
      // The news asked for and the latest answer used: an older answer that comes back late (a slow moment) is dropped,
      // or it would say the drop had gone and the next answer would tell it as a new one (a second buzz and siren).
      let wonderAsked = 0;
      let wondersAsking = 0;
      let wonderUsed = 0;
      try {
        wonderSince = Number(localStorage.getItem("loota:wonder-seen") ?? -1);
      } catch {
        wonderSince = -1;
      }
      let frozenUntil = 0; // Date.now() times (frozenUntil: the Hourglass of Ages)
      let sandUntil = 0;
      let sandBy: string | null = null;
      let droughtUntil = 0; // the Drought Orb: no fuel for sale until then
      let eyeUntil = 0;
      let eyeAt = -Infinity;
      let eyeSeen: EyeHunter[] = [];
      // One at a time (owner, 23 Dec 2026: "what if we have 50 users… it just run through each user, one at a time showing
      // the state or street name they are in and the number of keys they have, and the total coins… for like 20sec
      // each"): leaders first, in a fixed turn (newcomers join the end, so no one jumps about), 20 s each, less when
      // there are more than 30 so everyone comes up in the Eye's 10 minutes (8 s at least); ◀ ▶ to look sooner.
      let eyeOrder: string[] = [];
      let eyeIdx = 0;
      let eyeShownAt = 0; // Date.now() the one shown came up
      const eyeKey = (h: EyeHunter) => h.id ?? h.name;
      const eyeDwell = () => Math.round(Math.min(20, Math.max(8, 600 / Math.max(1, eyeOrder.length))));
      /** Where they are, in words ("Allen Avenue, Ikeja, Lagos"): per ~100 m square, and the last known for each. */
      const eyeWhere = new Map<string, string | null>();
      const eyeLastWhere = new Map<string, string>();
      let eyeWhereAsking = false;
      const whereSquare = (h: EyeHunter) => `${h.lng.toFixed(3)},${h.lat.toFixed(3)}`;
      function askWhere(h: EyeHunter) {
        const sq = whereSquare(h);
        const known = eyeWhere.get(sq);
        if (known) eyeLastWhere.set(eyeKey(h), known);
        if (eyeWhereAsking || eyeWhere.has(sq)) return;
        eyeWhereAsking = true;
        fetch(`/api/world/where?lng=${h.lng.toFixed(5)}&lat=${h.lat.toFixed(5)}`)
          .then((r) => (r.ok ? (r.json() as Promise<{ where?: string | null }>) : null))
          .then((d) => {
            eyeWhere.set(sq, d?.where ?? null);
            if (d?.where) eyeLastWhere.set(eyeKey(h), d.where);
          })
          .catch(() => eyeWhere.set(sq, null))
          .finally(() => {
            eyeWhereAsking = false;
            if (eyeWhere.size > 2000) eyeWhere.clear();
            if (!disposed) showWonders();
          });
      }
      function eyeStep(by: number) {
        const n = eyeOrder.length;
        if (!n) return;
        eyeIdx = (((eyeIdx + by) % n) + n) % n;
        eyeShownAt = Date.now();
        drawEye();
        showWonders();
      }
      let lastWonderHud = 0;
      const banners: { icon: string; text: string; hit: boolean; flash: boolean }[] = [];
      let bannerN = 0;
      let bannerTimer = 0;

      // ---- A strike (owner, 19 Oct 2026: "think of Mario Kart"): a relic or Wonder used on other players. On screen a
      // thunder flash, a bolt and the item spinning off; on the map the item spinning out from the player, up and away,
      // smaller and smaller until it's gone. For the one who used it, and for everyone it reaches.
      type Flight = { entity: import("@/game/ThreeMapLayer").MapEntity; item: ReturnType<typeof models.makeSpinItem>; start: number; from: LngLat; dir: { e: number; n: number } };
      const flights: Flight[] = [];
      const FLIGHT_MS = 2800;
      let strikeTimer = 0;
      let lastStrike = 0;
      function strike(icon: string, colour: string, mine: boolean) {
        const now = performance.now();
        if (now - lastStrike < 1200) return; // one at a time
        lastStrike = now;
        cue("thunder");
        setStrikeFx({ n: Date.now(), icon });
        window.clearTimeout(strikeTimer);
        strikeTimer = window.setTimeout(() => setStrikeFx(null), 1700);
        const el = container.current;
        if (el) {
          el.classList.remove("loota-strike-shake");
          void el.offsetWidth; // restart the shake
          el.classList.add("loota-strike-shake");
        }
        // Yours flies off ahead of you; someone else's spins past you and away, off to one side.
        const h = traveller.heading + (mine ? 0 : (Math.random() < 0.5 ? -1 : 1) * (0.6 + Math.random() * 0.9));
        const item = models.makeSpinItem(icon, colour);
        const from = { ...traveller.pos };
        flights.push({ entity: layer.add({ object: item.group, lng: from.lng, lat: from.lat }), item, start: now, from, dir: { e: Math.sin(h), n: -Math.cos(h) } });
      }
      function flightsTick(now: number, dt: number) {
        for (let i = flights.length - 1; i >= 0; i--) {
          const f = flights[i];
          const p = (now - f.start) / FLIGHT_MS;
          if (p >= 1) {
            layer.remove(f.entity);
            f.item.dispose();
            flights.splice(i, 1);
            continue;
          }
          const d = 30 + 320 * p * p; // faster and faster, away
          f.entity.lng = f.from.lng + (f.dir.e * d) / (111320 * Math.cos((f.from.lat * Math.PI) / 180));
          f.entity.lat = f.from.lat + (f.dir.n * d) / 110574;
          f.item.group.position.y = 4 + 30 * Math.sin(Math.PI * Math.min(1, p * 1.1)); // up in an arc
          f.item.spin(dt, (p < 0.12 ? p / 0.12 : 1) * (1 - p) * 1.4);
        }
      }
      /** Wonders that reach other players (the rest only help their holder). */
      const STRIKES = new Set(["lockdown_orb", "cataclysm_orb", "orb_of_oblivion", "orb_of_return", "eye_of_the_djinn", "hourglass_of_ages", "thiefs_hand", "djinns_bargain", "sandstorm_crown", "mirror_of_many", "drought_orb"]);

      /** A banner for each piece of news, one after another. */
      function showWonder(wonder: string, text: string, hit: boolean) {
        banners.push({ icon: wonderOf(wonder).icon, text, hit, flash: hit && wonder === "cataclysm_orb" });
        if (!bannerTimer) nextBanner();
      }
      function nextBanner() {
        if (disposed) return;
        const b = banners.shift();
        setWonderBanner(b ? { ...b, n: ++bannerN } : null);
        bannerTimer = b ? window.setTimeout(nextBanner, 6000) : 0;
      }

      // ---- The idling law (owner, 12 Nov 2026: "if user knows, they want to be idle, they need to be at a relex joint. If
      // a user stays on the major road for 1hr+ … locked in a cell, and then their vehicle impounded"; then "They should be
      // driving to the police station. That is where the lock up should happen… the countdown timer should not start but
      // only for active users") ---------------------------------------------------------------------------------------
      // The game tells the server when the hunter is on a main road; the server knows how long they've stood still (even
      // with the game closed). Asked every minute: fine, an officer's warning at 45 min, or at an hour arrested: the police
      // drive them to the nearest police station (a patrol car along the roads), where the cell is. Its 30 minutes count
      // only while the game is open in front of them (each ask says so); away, the clock waits.
      type Arrest = {
        id: string;
        at: string;
        lng: number;
        lat: number;
        station: string | null;
        stationLng: number | null;
        stationLat: number | null;
        route: import("@/game/geo").Coord[] | null;
        takenAt: string | null;
        arrivesAt: string | null;
        remaining: number;
        bail: number;
        vehicle: VehicleKind | null;
        rentalEnded: boolean;
        minutes: number;
        now: string;
        /** Why: idling on a main road, or caught after a police chase (then the stars, and the vehicle left parked). */
        reason?: "idle" | "chase" | "cheat"; // cheat: a story key named faster than its chapter can be read (owner, 4 Dec 2026)
        stars?: number | null;
        parked?: VehicleKind | null;
      };
      type Law = {
        state: "ok" | "warn" | "taking" | "jailed";
        arrest?: Arrest;
        arrested?: boolean;
        released?: boolean;
        station?: string | null;
        minutes?: number;
        left?: number;
        impounded?: { id: string; kind: VehicleKind; fee: number; goneAt: string }[];
      };
      let lawAt = -Infinity;
      let lawAsking = false;
      let lawAgain = false; // asked again while asking (bail just paid): that answer, not the one on its way
      let arrestId = ""; // the arrest under way (taken, riding, or in the cell)
      let inCell = false; // in the cell at the station: held there (the loop's canMove)
      let taking = false;
      let warnedAt = -Infinity;
      let mainNoted: boolean | null = null;
      let mainAt = 0;
      /** The patrol car taking them to the station, along the road, by the server's clock. */
      let arrestRide: { a: Arrest; offset: number; taken: number; arrives: number; cum: number[] | null; car: import("@/game/ThreeMapLayer").MapEntity; flash: (on: boolean) => void } | null = null;
      /** The cell round them at the station. */
      let cellModel: { entity: import("@/game/ThreeMapLayer").MapEntity; light: import("three").Object3D } | null = null;
      const dropCell = () => {
        if (cellModel) layer.remove(cellModel.entity);
        cellModel = null;
      };
      async function checkLaw(): Promise<void> {
        if (lawAsking) {
          lawAgain = true;
          return;
        }
        lawAsking = true;
        lawAt = performance.now();
        const { data } = await supabase.rpc("idle_law", { p_visible: document.visibilityState === "visible" });
        lawAsking = false;
        if (lawAgain) {
          lawAgain = false;
          return checkLaw();
        }
        const r = data as Law | null;
        if (disposed || !r) return;
        const pound = (r.impounded ?? []).map((v) => ({ id: v.id, kind: v.kind, fee: v.fee, goneAt: Date.parse(v.goneAt) }));
        setHud((h) => (JSON.stringify(h.impounded) === JSON.stringify(pound) ? h : { ...h, impounded: pound }));
        if ((r.state === "taking" || r.state === "jailed") && r.arrest) {
          const a = r.arrest;
          traveller.v = 0;
          driving = false;
          underArrest = true;
          if (arrestId !== a.id) {
            // Arrested: on foot (the vehicle to the pound, a rental back to its renter); the police are here
            arrestId = a.id;
            traveller.mode = "walk";
            void refreshVehicles();
            afterModeChange();
            endDirections();
            if (a.reason === "cheat")
              say(`🚔 Arrested for cheating! You went for this key without opening its chapter. 30 min in the cell, no bail.${a.parked ? ` Your ${vehicleName(a.parked)} stays parked here.` : a.rentalEnded ? " Your rental has gone back to its renter." : ""}`, true);
            else if (a.reason === "chase")
              say(`🚔 Arrested after the chase (${"★".repeat(a.stars ?? 1)})!${a.parked ? ` Your ${vehicleName(a.parked)} stays parked at the roadside here.` : a.rentalEnded ? " Your rental has gone back to its renter." : ""} The police are taking you to the station: ${(a.stars ?? 1) * 5} min in the cell.`, true);
            else say(`🚔 Arrested! You stood still on a main road for ${a.minutes} minutes.${a.vehicle ? ` Your ${vehicleName(a.vehicle)} has been impounded.` : a.rentalEnded ? " Your rental has gone back to its renter." : ""} The police are taking you to the station.`, true);
          }
          if (r.state === "taking") {
            // On screen at once (owner, 13 Nov 2026: "Why is there a delay allowing to do all that before telling me I
            // am in jail"): the arrest card while the station and the road there are found
            const arresting = { until: 0, bail: a.bail, vehicle: a.vehicle ?? null, rentalEnded: !!a.rentalEnded, minutes: a.minutes ?? null, station: null, taking: true, reason: a.reason ?? "idle", stars: a.stars ?? null, parked: a.parked ?? null };
            setHud((h) => (h.jail?.taking ? h : { ...h, jail: arresting }));
            setTransitOpen(false);
            return void takeToStation(a);
          }
          setHud((h) => (h.jail?.taking ? { ...h, jail: null } : h)); // (the ride shows on the map; then the cell's card)
          const offset = Date.parse(a.now) - Date.now();
          const arrives = Date.parse(a.arrivesAt ?? a.now);
          if (Date.now() + offset < arrives && a.route) {
            if (!arrestRide || arrestRide.a.id !== a.id) startArrestRide(a, offset);
            return;
          }
          if (arrestRide) endArrestRide();
          intoCell(a);
          return;
        }
        if (arrestId) {
          // Out (served, or bailed), at the station: free to go
          const station = hudStation;
          arrestId = "";
          inCell = false;
          underArrest = false;
          computeActions();
          if (arrestRide) endArrestRide();
          dropCell();
          setHud((h) => ({ ...h, jail: null }));
          say(`🔓 You're out of the cell${station ? ` at ${station}` : ""}. Keep moving, or rest at a chill spot: during a hunt, standing an hour on a main road gets you arrested again.`, true);
        }
        if (r.state === "warn" && performance.now() - warnedAt > 5 * 60_000) {
          warnedAt = performance.now();
          const what = traveller.mode === "walk" ? "" : ` and your ${vehicleName(traveller.mode as VehicleKind)} impounded`;
          say(`👮 An officer: "You've been standing on this main road for ${r.minutes} minutes. Move along, or rest at a chill spot (a park, a mall or a place to eat). In ${r.left} min you'll be taken to the station and locked up${what}."`, true);
        }
      }
      let hudStation: string | null = null;

      /** The nearest police station and the road there (our own roads, or the routing service abroad), as the ambulance. */
      async function takeToStation(a: Arrest) {
        if (taking) return;
        taking = true;
        try {
          const at = { lng: a.lng, lat: a.lat };
          type Station = { name: string; lng: number; lat: number };
          let station = null as Station | null;
          try {
            const res = await fetch(`/api/world/police?lng=${at.lng}&lat=${at.lat}`);
            station = res.ok ? ((await res.json()) as { station: Station | null }).station : null;
          } catch {
            station = null;
          }
          let route: import("@/game/geo").Coord[] | null = null;
          if (station) {
            let way = (await routeOnOwnRoads(at, station, "car"))?.path ?? null;
            if (!way) {
              const { route: r, fallback } = await fetchRoute(at, station, "car");
              way = fallback ? null : r.coords;
            }
            if (way) route = thinPath([[at.lng, at.lat], ...way, [station.lng, station.lat]]);
          }
          let { data } = await supabase.rpc("take_to_station", { p_station: route ? station!.name : null, p_lng: route ? station!.lng : null, p_lat: route ? station!.lat : null, p_route: route });
          if ((data as { reason?: string } | null)?.reason === "route") ({ data } = await supabase.rpc("take_to_station", { p_station: null, p_lng: null, p_lat: null, p_route: null }));
        } finally {
          taking = false;
        }
        await checkLaw();
      }

      function startArrestRide(a: Arrest, offset: number) {
        if (arrestRide) endArrestRide();
        const police = models.makePoliceCar();
        const first = a.route?.[0] ?? [a.lng, a.lat];
        const car = layer.add({ object: police.group, lng: first[0], lat: first[1], heading: 0 });
        arrestRide = { a, offset, taken: Date.parse(a.takenAt ?? a.now), arrives: Date.parse(a.arrivesAt ?? a.now), cum: a.route ? cumulativeOf(a.route) : null, car, flash: police.flash };
        hudStation = a.station;
      }
      function endArrestRide() {
        if (!arrestRide) return;
        layer.remove(arrestRide.car);
        arrestRide = null;
        me.object.visible = true;
        setHud((h) => (h.care ? { ...h, care: null } : h));
      }
      /** One frame of the ride to the station: true while they're in the patrol car (the map holds still otherwise). */
      function arrestStep(now: number, dt: number) {
        const ar = arrestRide!;
        const serverNow = Date.now() + ar.offset;
        ar.flash(Math.floor(now / 250) % 2 === 0);
        const left = Math.max(0, Math.ceil((ar.arrives - serverNow) / 1000));
        if (serverNow < ar.taken || !ar.a.route || !ar.cum) {
          showCare("🚓", "Arrested", "The police are putting you in the patrol car");
          return false;
        }
        if (serverNow < ar.arrives) {
          const f = (serverNow - ar.taken) / Math.max(1, ar.arrives - ar.taken);
          const { pos, segment } = alongPath(ar.a.route, ar.cum, f * ar.cum[ar.cum.length - 1]);
          const heading = geo.headingOf(ar.a.route[Math.max(0, segment - 1)], ar.a.route[Math.max(1, segment)]);
          ar.car.lng = pos[0];
          ar.car.lat = pos[1];
          ar.car.heading = ar.car.heading === undefined ? heading : geo.turnTowards(ar.car.heading, heading, Math.min(1, 6 * dt));
          me.object.visible = false; // in the back of the car
          traveller.pos = { lng: pos[0], lat: pos[1] };
          traveller.heading = ar.car.heading ?? traveller.heading;
          setHud((h) => (h.street ? { ...h, street: null } : h));
          showCare("🚓", `To ${ar.a.station ?? "the police station"}`, `Arrives in ${clock(left)}`);
          return true;
        }
        endArrestRide();
        void checkLaw(); // at the station: the cell
        return false;
      }

      /** In the cell at the station: set down there, the cell round them, the card with the time left (served only while
       * they're here). */
      function intoCell(a: Arrest) {
        const at = { lng: a.stationLng ?? a.lng, lat: a.stationLat ?? a.lat };
        hudStation = a.station;
        if (!inCell) {
          inCell = true;
          traveller.pos = { ...at };
          traveller.v = 0;
          saved = { ...at };
          lastSave = performance.now() + 6000;
          network = null;
          onRoad = null;
          builtFrom = "";
          lastNetworkCheck = 0;
          snapReachM = 1500;
          buildRoads();
          actions.current?.follow();
          say(`🚔 Locked in the cell at ${a.station ?? "the police station"}. Your ${a.reason === "chase" ? (a.stars ?? 1) * 5 : 30} minutes count down while you're playing: leave, and the clock waits for you.`, true);
        }
        if (!cellModel) {
          const cell = models.makeJailCell();
          cellModel = { entity: layer.add({ object: cell.group, lng: at.lng, lat: at.lat, heading: 0 }), light: cell.light };
        }
        const jail = {
          until: Date.now() + a.remaining * 1000,
          bail: a.bail,
          vehicle: a.vehicle ?? null,
          rentalEnded: !!a.rentalEnded,
          minutes: a.minutes ?? null,
          station: a.station ?? null,
          reason: a.reason ?? "idle",
          stars: a.stars ?? null,
          parked: a.parked ?? null,
        };
        setHud((h) => (h.jail && Math.abs(h.jail.until - jail.until) < 3000 && h.jail.bail === jail.bail && h.jail.station === jail.station ? h : { ...h, jail }));
      }

      /** Each frame: tell the server when the hunter gets on or off a main road; ask the law every minute (every 10 s
       * while arrested: the cell's clock only runs while they're asking, the game in front of them). */
      function lawTick(now: number) {
        const main = !!network && !!onRoad && !ride && !visit && !arrestId && roads.onMainRoad(network, onRoad);
        if (main !== mainNoted && now - mainAt > 2000) {
          mainNoted = main;
          mainAt = now;
          // (a query only goes when awaited). Not heard (the server gives up waiting on the player's row after 1 s, as a
          // slow moment's save holds it): told again 2 s later, so the idle law never goes on a stale main road.
          void supabase.rpc("note_main_road", { p_on: main }).then(
            ({ error }) => {
              // Only a busy server (a lock not had in time, a time-out) is asked again; never a refusal (signed out)
              if (error && (error.code === "55P03" || error.code === "57014" || !error.code) && mainNoted === main) mainNoted = !main;
            },
            () => {
              if (mainNoted === main) mainNoted = !main;
            },
          );
        }
        if (now - lawAt > (arrestId ? 10_000 : 60_000)) void checkLaw();
        if (cellModel) {
          cellModel.light.visible = Math.floor(now / 300) % 2 === 0;
          traveller.v = 0;
        }
      }
      // Back in front of them: the cell's clock runs again at once
      const lawOnShow = () => {
        if (document.visibilityState === "visible" && arrestId) void checkLaw();
      };
      document.addEventListener("visibilitychange", lawOnShow);
      async function payBail() {
        const { data } = await supabase.rpc("pay_bail");
        const r = data as { ok: boolean; reason?: string; balance?: number; bail?: number } | null;
        if (disposed) return;
        if (r?.ok) {
          if (r.balance != null) setHud((h) => ({ ...h, coins: Number(r.balance) }));
          await checkLaw();
        } else if (r?.reason === "coins") say(`Not enough coins for the bail (${r.bail ?? 150}). Wait out your time.`, true);
        else if (r?.reason === "not_yet") say("Bail is paid at the station: wait till you're there.", true);
        else await checkLaw();
      }
      async function releaseVehicle(id: string) {
        const { data } = await supabase.rpc("release_vehicle", { p_vehicle: id });
        const r = data as { ok: boolean; reason?: string; balance?: number; fee?: number; kind?: VehicleKind } | null;
        if (disposed) return;
        if (r?.ok) {
          if (r.balance != null) setHud((h) => ({ ...h, coins: Number(r.balance) }));
          await refreshVehicles();
          say(`🚓 Your ${r.kind ? vehicleName(r.kind) : "vehicle"} is out of the pound and back with you: get on it from Vehicles.`, true);
        } else if (r?.reason === "coins") say(`Not enough coins: the pound wants ${r.fee ?? 200}.`, true);
        else if (r?.reason === "jailed") say("Not from the cell: release it once you're out.", true);
        else if (r?.reason === "gone") say("Too late: it was in the pound 7 days and is gone.", true);
        await checkLaw();
      }

      /** Frozen by the Hourglass of Ages until then (the server says when; the loop holds the player till then). */
      function freeze(until: number) {
        frozenUntil = until;
        if (until > Date.now()) traveller.v = 0;
      }

      /** Where the server has the player now (after a Wonder moved them). */
      async function landWhereServerSays() {
        const { data } = await supabase.from("player_positions").select("lng, lat").eq("user_id", playerId).maybeSingle();
        if (disposed || !data) return;
        placeAt(data.lng, data.lat);
      }

      async function wonderNews() {
        wondersAt = performance.now();
        const ask = ++wonderAsked;
        wondersAsking++;
        const { data } = await supabase.rpc("wonder_news", { p_since: Math.max(0, wonderSince) }).then((r) => r, () => ({ data: null }));
        wondersAsking--;
        const n = data as WonderNews | null;
        if (disposed || !n || ask < wonderUsed) return;
        wonderUsed = ask;
        const skew = Date.now() - Date.parse(n.now);
        const at = (iso: string | null) => (iso ? Date.parse(iso) + skew : 0);
        const firstLook = wonderSince < 0;
        wonderSince = Math.max(wonderSince, n.latest);
        try {
          localStorage.setItem("loota:wonder-seen", String(wonderSince));
        } catch {
          // Private browsing: news may be told again next time.
        }
        let moved = false;
        let keys = false;
        let struck = false;
        for (const e of n.events) {
          // The holder heard when they used it; a Coin that saved you is told by what it saved you from.
          if (e.mine) continue;
          if (firstLook && Date.now() - at(e.at) > 120_000) continue; // old news
          if (!struck && STRIKES.has(e.wonder)) {
            struck = true;
            strike(wonderOf(e.wonder).icon, "#9B5DE5", false);
          }
          if (e.hitMe && MOVES.has(e.wonder)) moved = true;
          if (CHANGES_KEYS.has(e.wonder)) keys = true;
          const text = e.savedMe
            ? `${e.message} …but your Djinn's Coin glowed and spared you! It's dust now.`
            : e.hitMe && HIT_YOU[e.wonder]
              ? `${e.message} ${HIT_YOU[e.wonder]}`
              : e.message;
          showWonder(e.wonder, text, e.hitMe);
        }
        if (moved && n.position && !ride) placeAt(n.position.lng, n.position.lat);
        if (keys) window.dispatchEvent(new Event("loota:hunt-changed"));

        // What's acting on the player now.
        freeze(at(n.frozenUntil));
        sandUntil = at(n.sandstorm?.until ?? null);
        sandBy = n.sandstorm?.by ?? null;
        eyeUntil = at(n.eyeUntil);
        const wasCloaked = Date.now() < cloakedUntil;
        cloakedUntil = at(n.cloakUntil);
        mirroredUntil = at(n.mirrorUntil);
        droughtUntil = at(n.droughtUntil ?? null);
        if (!wasCloaked && Date.now() < cloakedUntil) {
          // Vanish from everyone's map straight away.
          sayBye();
        }
        if (Date.now() < mirroredUntil && !mirror) mirrorAt = 0; // just broken: its copies straight away
        showWonders();
        dropNews(n.drop ?? null, Date.parse(n.now) - Date.now());
      }

      // ---- Supply drops (owner, 20 Dec 2026: "Like we light up a location in the 3d world … It should not be close to
      // any user … they race to get it. Then when they reach, they all have to solve 3 puzzle"). The drop comes with the
      // Wonder news: told when it's announced and when someone cracks it, a column of light on the map where it lands,
      // and its card (SupplyDrop) with the way there and the button to open it.
      let dropShown = "";
      let dropTold = 0; // the drop last announced (each is told, buzzed and sirened once)
      function dropNews(d: DropNews | null, skew: number) {
        const prev = dropSeen;
        dropSeen = d;
        if (d?.mine && d.claimedBy && !(prev?.id === d.id && prev.mine && prev.claimedBy)) countRelics(); // won it: in the bag
        const serverNow = Date.now() + skew;
        if (d && !d.claimedBy && serverNow < Date.parse(d.endsAt) && d.id !== dropTold) {
          dropTold = d.id;
          const m = geo.distanceM([traveller.pos.lng, traveller.pos.lat], [d.lng, d.lat]);
          const far = m < 1000 ? `${Math.round(m)} m` : `${(m / 1000).toFixed(1)} km`;
          banners.push({ icon: "📦", text: `Supply drop! ${wonderOf(d.wonder).name.replace(/^the /, "The ")} is falling near ${d.place ?? "a road"}, ${far} from you. What it does: ${wonderOf(d.wonder).effect} First to solve its 3 puzzles takes it!`, hit: false, flash: false });
          if (!bannerTimer) nextBanner();
          // A new drop: the phone buzzes (Android) and its icon starts flashing. An iPhone can't buzz for a web page, so
          // a bell dings first (owner, 21 Dec 2026), then the siren.
          if (typeof navigator.vibrate === "function") {
            cue("siren");
            try {
              navigator.vibrate([400, 150, 400, 150, 400]);
            } catch {
              /* not allowed yet */
            }
          } else {
            cue("ding");
            window.setTimeout(() => cue("siren"), 1100);
          }
          setDropOpen(false);
          setDropPlaying(false);
        } else if (d && prev?.id === d.id && !prev.claimedBy && d.claimedBy && !d.mine) {
          banners.push({ icon: "📦", text: `${d.claimedBy} cracked the supply drop and took ${wonderOf(d.wonder).name}.`, hit: false, flash: false });
          if (!bannerTimer) nextBanner();
        }
        drawDrop(d && !d.claimedBy && serverNow < Date.parse(d.endsAt) ? d : null, serverNow);
        const key = d ? JSON.stringify(d) : "";
        if (key !== dropShown) {
          dropShown = key;
          setSupplyDrop(d ? { news: d, skew } : null);
        }
      }
      /** The column of light where the drop is (taller and brighter once it has landed), and the 60 m where it opens. */
      function drawDrop(d: DropNews | null, serverNow: number) {
        const source = map.getSource("drop") as import("maplibre-gl").GeoJSONSource | undefined;
        if (!source) return;
        if (!d) {
          source.setData({ type: "FeatureCollection", features: [] });
          return;
        }
        const landed = serverNow >= Date.parse(d.landsAt);
        const ring = (r: number) =>
          Array.from({ length: 33 }, (_, i) => {
            const a = (i / 32) * 2 * Math.PI;
            return [d.lng + (r * Math.sin(a)) / (111320 * Math.cos((d.lat * Math.PI) / 180)), d.lat + (r * Math.cos(a)) / 110574];
          });
        source.setData({
          type: "FeatureCollection",
          features: [
            { type: "Feature", properties: { part: "zone" }, geometry: { type: "Polygon", coordinates: [ring(60)] } },
            { type: "Feature", properties: { part: "beam", height: landed ? 900 : 500 }, geometry: { type: "Polygon", coordinates: [ring(12)] } },
            { type: "Feature", properties: { part: "pin", label: `SUPPLY DROP · ${wonderOf(d.wonder).name.replace(/^the /, "")}` }, geometry: { type: "Point", coordinates: [d.lng, d.lat] } },
          ],
        });
      }
      dropApiRef.current = {
        pointer: (lng, lat) => {
          const here: [number, number] = [traveller.pos.lng, traveller.pos.lat];
          return {
            bearing: Math.round(geo.compassFromHeading(geo.headingOf(here, [lng, lat])) - map.getBearing()),
            metres: Math.round(geo.distanceM(here, [lng, lat])),
          };
        },
        puzzle: async (id) => {
          await savePosition(true);
          const res = await fetch("/api/drop/puzzle", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ drop: id }) });
          const r = res.ok ? ((await res.json()) as import("./SupplyDrop").DropStep & { lng?: number; lat?: number; saved?: boolean }) : null;
          if (r?.reason === "thrown") dropThrown(r);
          return r;
        },
        solve: async (id, answer) => {
          const res = await fetch("/api/drop/solve", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ drop: id, answer }) });
          const r = res.ok ? ((await res.json()) as import("./SupplyDrop").DropAnswer & { lng?: number; lat?: number; saved?: boolean }) : null;
          if (r?.reason === "thrown") dropThrown(r);
          if (r?.right) void wonderNews(); // the card's count, and "it's yours"
          return r;
        },
        goTo: (d) => actions.current?.goTo({ name: `Supply drop${d.place ? ` near ${d.place}` : ""}`, detail: "Supply drop", lng: d.lng, lat: d.lat }),
      };
      function dropThrown(r: { lng?: number; lat?: number; saved?: boolean }) {
        if (r.saved) {
          say("Out of time at the supply drop… but your Djinn's Coin glowed and you stood your ground! It's dust now.", true);
          return;
        }
        if (r.lng != null && r.lat != null) placeAt(r.lng, r.lat);
        say("⏱ Out of time at the supply drop: thrown 2 km away! The puzzles you solved still count. Get back there.", true);
      }

      async function useWonder(id: string, to?: LngLat): Promise<{ ok: boolean; text: string }> {
        if (to && rental) {
          const text = "Return your rental first (vehicle button, then Get off), then fly: the carpet carries only you.";
          say(text, true);
          return { ok: false, text };
        }
        await savePosition();
        const { data, error } = await supabase.rpc("use_wonder", { p_wonder: id, p_lng: to?.lng ?? null, p_lat: to?.lat ?? null });
        const r = data as { ok: boolean; reason?: string; wonder?: string; message?: string; lng?: number; lat?: number; finished?: boolean } | null;
        if (disposed) return { ok: false, text: "" };
        if (error || !r || !r.ok) {
          const text = (r && WONDER_REFUSED[r.reason ?? ""]) ?? "The Wonder didn't stir. Try again.";
          if (to) say(text, true);
          return { ok: false, text };
        }
        countRelics(); // one fewer in the bag
        const wonder = r.wonder ?? "";
        const message = `${r.message ?? ""}${r.finished ? " That was the last key: you've finished the hunt!" : ""}`;
        showWonder(wonder, message, false);
        if (r.finished) window.dispatchEvent(new CustomEvent("loota:all-keys", { detail: { line: "A Wonder brought the last key: you've finished the hunt!" } }));
        if (STRIKES.has(wonder)) strike(wonderOf(wonder).icon, "#9B5DE5", true);
        if (wonder === "carpet_of_kings" && r.lng != null && r.lat != null) {
          pocketed(); // the carpet carries only you; your vehicle rides in your pocket
          snapReachM = 3000; // set down beside the place: onto its nearest road
          placeAt(r.lng, r.lat);
          void refreshVehicles();
        } else if (MOVES.has(wonder)) {
          await landWhereServerSays();
        }
        if (CHANGES_KEYS.has(wonder)) window.dispatchEvent(new Event("loota:hunt-changed"));
        if (wonder === "seers_seal") void refreshDjinn();
        if (wonder === "lockdown_orb") lastDomes = 0; // its dome, drawn at once
        await wonderNews(); // the Eye, the Cloak and the Mirror start now
        if (wonder === "eye_of_the_djinn") void lookWithEye();
        return { ok: true, text: message };
      }

      /** The Eye of the Djinn: every other hunter in the hunt, and the key areas they chase. */
      async function lookWithEye() {
        eyeAt = performance.now();
        const { data } = await supabase.rpc("eye_view");
        if (disposed) return;
        eyeSeen = (data ?? []) as EyeHunter[];
        const ranked = [...eyeSeen]
          .sort((a, b) => b.keysHeld - a.keysHeld || (b.coins ?? 0) - (a.coins ?? 0) || a.name.localeCompare(b.name))
          .map(eyeKey);
        if (!eyeOrder.length) {
          eyeOrder = ranked;
          eyeIdx = 0;
          eyeShownAt = Date.now();
        } else {
          const here = new Set(ranked);
          const shown = eyeOrder[eyeIdx];
          const had = new Set(eyeOrder);
          eyeOrder = [...eyeOrder.filter((k) => here.has(k)), ...ranked.filter((k) => !had.has(k))];
          const at = shown ? eyeOrder.indexOf(shown) : -1;
          if (at >= 0) eyeIdx = at;
          else {
            eyeIdx = eyeOrder.length ? Math.min(eyeIdx, eyeOrder.length - 1) : 0; // they left: the next one, now
            eyeShownAt = Date.now();
          }
        }
        drawEye();
      }
      const ringAround = (lng: number, lat: number, r: number) =>
        Array.from({ length: 49 }, (_, i) => {
          const a = (i / 48) * 2 * Math.PI;
          return [lng + (r * Math.sin(a)) / (111320 * Math.cos((lat * Math.PI) / 180)), lat + (r * Math.cos(a)) / 110574];
        });
      function drawEye() {
        const source = map.getSource("eye") as import("maplibre-gl").GeoJSONSource | undefined;
        if (!source) return;
        const features: GeoJSON.Feature[] = [];
        const areas = new Set<number>();
        for (const h of eyeSeen) {
          const focus = eyeOrder[eyeIdx] === eyeKey(h) ? 1 : 0;
          features.push({ type: "Feature", properties: { label: `${h.name} · ${h.keysHeld} keys`, focus, rank: 1 - focus }, geometry: { type: "Point", coordinates: [h.lng, h.lat] } });
          const c = h.chasing;
          if (c && !areas.has(c.key)) {
            areas.add(c.key);
            features.push({ type: "Feature", properties: {}, geometry: { type: "Polygon", coordinates: [ringAround(c.lng, c.lat, c.radiusM)] } });
          }
        }
        source.setData({ type: "FeatureCollection", features });
      }

      /** The Eye's card: whose turn it is (moving on when their time is up), where they are, their keys and coins. */
      function eyeCard(here: [number, number]): NonNullable<Hud["wonders"]["eye"]> {
        const n = eyeOrder.length;
        if (n && Date.now() - eyeShownAt >= eyeDwell() * 1000) {
          eyeIdx = (eyeIdx + 1) % n;
          eyeShownAt = Date.now();
          drawEye();
        }
        const h = n ? eyeSeen.find((x) => eyeKey(x) === eyeOrder[eyeIdx]) : undefined;
        if (h) askWhere(h);
        return {
          seconds: Math.max(0, Math.ceil((eyeUntil - Date.now()) / 1000)),
          total: n,
          index: n ? eyeIdx + 1 : 0,
          dwell: eyeDwell(),
          since: eyeShownAt,
          hunter: h
            ? {
                name: h.name,
                keysHeld: h.keysHeld,
                coins: typeof h.coins === "number" ? h.coins : null,
                metres: Math.round(geo.distanceM(here, [h.lng, h.lat])),
                bearing: Math.round(geo.compassFromHeading(geo.headingOf(here, [h.lng, h.lat])) - map.getBearing()),
                where: eyeWhere.get(whereSquare(h)) ?? eyeLastWhere.get(eyeKey(h)) ?? null,
              }
            : null,
        };
      }

      function showWonders() {
        const left = (until: number) => Math.max(0, Math.ceil((until - Date.now()) / 1000));
        const sandLeft = left(sandUntil);
        if ((sandLeft > 0 ? 0.5 : 1) !== sandFactor) {
          sandFactor = sandLeft > 0 ? 0.5 : 1;
          applySpeed();
        }
        const here: [number, number] = [traveller.pos.lng, traveller.pos.lat];
        const view: Hud["wonders"] = {
          frozen: left(frozenUntil) || null,
          sand: sandLeft ? { seconds: sandLeft, by: sandBy } : null,
          drought: left(droughtUntil) || null,
          eye: left(eyeUntil) ? eyeCard(here) : null,
          cloaked: Date.now() < cloakedUntil,
          mirrored: Date.now() < mirroredUntil,
        };
        setHud((h) => (JSON.stringify(h.wonders) === JSON.stringify(view) ? h : { ...h, wonders: view }));
      }

      function wondersTick(now: number) {
        // Never a second one while one is on its way (a slow server is never sent a pile: owner, 21 Dec 2026)
        if (!wondersAsking && now - wondersAt > WONDER_POLL_MS) void wonderNews();
        const eyeOpen = Date.now() < eyeUntil;
        if (eyeOpen && now - eyeAt > 5000) void lookWithEye();
        if (!eyeOpen && eyeSeen.length) {
          eyeSeen = [];
          eyeOrder = [];
          eyeIdx = 0;
          drawEye();
        }
        if (now - lastWonderHud > 1000) {
          lastWonderHud = now;
          showWonders();
        }
      }

      // ---- The metal detector (a live hunt): feel for the key's heat; its chest rises out of the ground within 60 m ----
      type Pulse = {
        ok: boolean;
        reason?: string;
        inArea?: boolean;
        key?: number;
        heat?: number;
        spot?: (LngLat & { scene?: string }) | null;
        trap?: LngLat | null;
        /** At the hunter's answer, and it isn't the key's place (the riddle clock starts again). */
        wrongPlace?: string;
        /** Whether the hunter owns a metal detector. */
        detector?: boolean;
        /** A story key (owner, 31 Oct 2026): no hot and cold; in its place, the chest is right there. */
        exact?: boolean;
        /** A story key's place with a house: the chest is in one of its rooms. */
        house?: boolean;
        /** At a story key's wrong place: the trap it sprang, and what it cost. */
        penalty?: (Penalty & { balance: number | null; energy: number | null; moveTo: LngLat | null }) | null;
      };
      let pulseAt = -Infinity;
      let pulseEvery = 6000;
      let pulsing = false;
      let heat: { level: number; key: number; trend: "warmer" | "colder" | "steady"; exact?: boolean; house?: boolean } | null = null;
      movedFar = () => {
        heat = null;
        hideChest();
        hideTrap();
        showHeat();
        pulseAt = -Infinity; // and ask again from the new spot straight away
      };
      let chest: { entity: import("@/game/ThreeMapLayer").MapEntity; body: import("three").Object3D; ring: import("three").Object3D; spot: LngLat; key: number; born: number; scene: KeyScene } | null = null;
      let chestHere = false;
      // The Masquerade's decoy (owner, 25 Oct 2026): it rises just like the key's chest; the heat is the tell.
      let trap: { entity: import("@/game/ThreeMapLayer").MapEntity; body: import("three").Object3D; ring: import("three").Object3D; spot: LngLat; key: number; born: number } | null = null;
      let trapHere = false;
      let lastBeat = 0;
      const pulseSoon = () => {
        pulseAt = -Infinity;
      };
      const keyWon = () => {
        hideChest();
        hideTrap();
        heat = null;
        showHeat();
        setKeyFly(Date.now());
        cue("key");
        window.setTimeout(() => setKeyFly(null), 1500);
      };
      window.addEventListener("loota:hunt-changed", pulseSoon);
      window.addEventListener("loota:key-earned", keyWon);

      function showHeat() {
        const view: Hud["heat"] = heat ? { level: heat.level, trend: heat.trend, chest: chestHere, trap: trapHere && !chestHere, exact: heat.exact, house: heat.house } : null;
        setHud((h) => (JSON.stringify(h.heat) === JSON.stringify(view) ? h : { ...h, heat: view }));
      }

      function showChest(spot: LngLat & { scene?: string }, key: number) {
        if (chest && chest.key === key) return;
        hideChest();
        const model = models.makeChest();
        model.body.position.y = -1.6;
        const scene = isKeyScene(spot.scene) ? spot.scene : "circle"; // where the key is: its scene for the trial
        chest = { entity: layer.add({ object: model.group, lng: spot.lng, lat: spot.lat, heading: 0 }), body: model.body, ring: model.ring, spot, key, born: performance.now(), scene };
        say("✨ Something glints in the ground… the key's chest rises! Get to it.", true);
        cue("chest");
      }

      function hideChest() {
        if (!chest) return;
        layer.remove(chest.entity);
        chest = null;
        chestHere = false;
      }

      function showTrap(spot: LngLat, key: number) {
        if (trap && trap.key === key) return;
        hideTrap();
        const model = models.makeChest();
        model.body.position.y = -1.6;
        trap = { entity: layer.add({ object: model.group, lng: spot.lng, lat: spot.lat, heading: 0 }), body: model.body, ring: model.ring, spot, key, born: performance.now() };
        say("✨ Something glints in the ground… a chest rises! Get to it.", true); // the same words: the heat is the tell
        cue("chest");
      }

      function hideTrap() {
        if (!trap) return;
        layer.remove(trap.entity);
        trap = null;
        trapHere = false;
      }

      /** "Open the chest" at the decoy: the Masquerade springs out, takes his coins and spins the hunter about. */
      async function springTrap() {
        if (!huntId || !trap) return;
        traveller.v = 0;
        const key = trap.key;
        const { data } = await supabase.rpc("spring_trap", { p_hunt: huntId, p_lng: traveller.pos.lng, p_lat: traveller.pos.lat, p_mode: traveller.mode });
        const r = data as { ok: boolean; reason?: string; lost?: number; balance?: number; dizzyS?: number } | null;
        if (disposed || !r) return;
        if (!r.ok) {
          if (r.reason === "no_trap") hideTrap();
          else say(r.reason === "far" ? "Get closer to the chest." : "The chest won't open. Try again.", true);
          return;
        }
        saved = { ...traveller.pos };
        hideTrap();
        showHeat();
        const dizzyS = r.dizzyS ?? 15;
        stuckUntil = Infinity; // held through the Masquerade's scene, then dizzy (actions.dizzy)
        if (r.balance != null) setHud((h) => ({ ...h, coins: r.balance! }));
        setTrapFlash(true);
        window.setTimeout(() => setTrapFlash(false), 1400);
        cue("trap");
        setTrapStory({ lines: trapBeat(huntId, key, r.lost ?? 0), dizzyS });
        say(`😵 The Masquerade's trap! ${r.lost ? `-${r.lost} coins, and ` : ""}you're dizzy for ${dizzyS} s. The key's own chest rises where the heat is Burning.`, true);
      }

      async function pulse(now: number) {
        if (!huntId) return;
        pulsing = true;
        pulseAt = now;
        const { data } = await supabase.rpc("key_pulse", { p_hunt: huntId, p_lng: traveller.pos.lng, p_lat: traveller.pos.lat, p_mode: traveller.mode });
        pulsing = false;
        const p = data as Pulse | null;
        if (disposed || !p) return;
        if (!p.ok) {
          if (p.reason === "position") return; // corrected by the next save
          pulseEvery = p.reason === "trial" ? 4000 : 30000; // in a trial (at the chest), or not hunting
          if (p.reason !== "trial") {
            hideChest();
            hideTrap();
          }
          heat = null;
          showHeat();
          return;
        }
        saved = { ...traveller.pos }; // the pulse saved it
        if (p.detector) detectorRef.current = true;
        if (p.wrongPlace) {
          window.dispatchEvent(new CustomEvent("loota:wrong-place", { detail: p.wrongPlace }));
          const pen = p.penalty;
          if (pen) {
            // A story key's wrong place: the trap springs, and its cost is already taken on the server.
            if (pen.moveTo) placeAt(pen.moveTo.lng, pen.moveTo.lat);
            if (pen.balance != null) setHud((h) => ({ ...h, coins: Number(pen.balance) }));
            if (pen.energy != null) traveller.energy = pen.energy;
            setPenalty(pen);
            cue("failed");
          } else say(`🚫 ${p.wrongPlace}: no key here. Name another place!`, true);
        }
        if (!p.inArea) {
          pulseEvery = 8000;
          hideChest();
          hideTrap();
          if (heat) {
            heat = null;
            say("The heat fades: you've left the key's area.");
          }
          showHeat();
          return;
        }
        pulseEvery = 2500;
        if (p.exact) {
          // A story key: no hot and cold. This is the place, and the chest is right here.
          const key = p.key ?? 0;
          if (!heat || heat.key !== key) stopDriving(); // at the key's place: it stops (owner, 7 Nov 2026)
          if (!heat || heat.key !== key)
            say(p.house ? `📍 This is the place. Key ${key} is buried somewhere here: explore the place, and dig where you think it is.` : `📍 This is the place. Key ${key}'s chest is right here: find it and open it.`, true);
          heat = { level: 1, key, trend: "steady", exact: true, house: !!p.house };
          if (p.house) hideChest();
          else if (p.spot) showChest(p.spot, key);
          hideTrap();
          showHeat();
          return;
        }
        const level = p.heat ?? 0;
        const key = p.key ?? 0;
        if (!heat || heat.key !== key) stopDriving();
        if (!heat || heat.key !== key) say(`🔥 You're in Key ${key}'s area! Search here is on your hunt card now. Feel for the heat: the edges glow and pulse faster as you get closer.`, true);
        const trend = heat && heat.key === key ? (level > heat.level + 0.01 ? "warmer" : level < heat.level - 0.01 ? "colder" : heat.trend) : "steady";
        heat = { level, key, trend };
        if (p.spot) showChest(p.spot, key);
        else hideChest();
        if (p.trap) showTrap(p.trap, key);
        else hideTrap();
        showHeat();
      }

      // ---- Relic tips (owner, 22 Dec 2026: "Some user collects relics and forget. In a place where it is necessary or
      // useful… drop like a thankful thought… with a one click tap to activate it"): when a relic in the bag would help
      // right here, a card says so, with a button that uses it. Read from what the game already knows (no new requests).
      // Not for the Shield (raised from the bag), the Fast Pass (the trip card has its own button), the Rain Charm (it
      // would rain on you too) or the Homeward Feather (home is the player's choice).
      type RelicTip = { relic: RelicId; title: string; text: string };
      let relicTip: RelicTip | null = null;
      const relicQuiet = new Map<RelicId, number>(); // no tip for this relic before (Date.now())
      let lastRelicTip = 0;
      function relicTipNow(): RelicTip | null {
        const now = Date.now();
        const has = (r: RelicId) => relicHeld.has(r) && (relicQuiet.get(r) ?? 0) <= now;
        const hunt = huntId ? huntHudRef.current : null;
        const mine = ownInUse();
        // Running low
        if (has("second_wind") && traveller.energy < 30 && !restingNow())
          return { relic: "second_wind", title: "Your Second Wind would help", text: `You're tired (${Math.round(traveller.energy)}% energy). Use it for +50 energy now.` };
        if (has("jerry_can") && mine && mine.kind !== "bicycle" && mine.fuel < 12)
          return { relic: "jerry_can", title: "Your Jerry Can would help", text: `Fuel almost gone (${Math.round(mine.fuel)}%). Pour it in: your tank goes to 65%.` };
        // In a key's area
        if (hunt && heat) {
          if (has("radar") && !heat.exact && radarUntil <= now)
            return { relic: "radar", title: "Your Radar would help", text: "Here it points straight at the key's chest, for an hour." };
          if (has("sands_of_time") && !sandsReady)
            return { relic: "sands_of_time", title: "A puzzle waits here", text: "Ready your Sands of Time: your next puzzle gets 30 extra seconds." };
          if (has("owl_feather") && !owlReady)
            return { relic: "owl_feather", title: "Puzzles ahead", text: "Ready your Owl Feather: an extra heart on grammar or Lost Vowels, first letters on flags, logos or acronyms." };
        }
        // Behind in a race
        if (hunt && (hunt.rank ?? 0) > 1 && has("tracker") && trackerUntil <= now)
          return { relic: "tracker", title: "Someone's ahead of you", text: "Your Tracker shows where every key holder is for an hour. Tap Chase on one, then challenge them for a key: that spends it." };
        // A long walk
        if (has("swift_sandals") && traveller.mode === "walk" && !sandalsOn && trip) {
          const end = trip.route.coords[trip.route.coords.length - 1];
          const away = geo.distanceM([traveller.pos.lng, traveller.pos.lat], end);
          if (away > 1500) return { relic: "swift_sandals", title: "A long walk ahead", text: `${geo.formatDistance(away)} to go. Your Swift Sandals make you walk 50% faster for an hour.` };
        }
        return null;
      }
      function showRelicTip(tip: RelicTip | null) {
        if (tip?.relic === relicTip?.relic && tip?.text === relicTip?.text) return;
        relicTip = tip;
        setHud((h) => ({ ...h, relicTip: tip }));
      }
      /** Every second (not aboard, not inside a place): the tip for right here, if any. */
      function relicTipTick(now: number) {
        if (now - lastRelicTip < 2000) return;
        lastRelicTip = now;
        showRelicTip(visit || ride || arrestRide || !relicHeld.size ? null : relicTipNow());
      }
      async function takeRelicTip() {
        const tip = relicTip;
        if (!tip) return;
        relicQuiet.set(tip.relic, Date.now() + 10 * 60_000); // not straight back (another of the same kind may be in the bag)
        showRelicTip(null);
        const id = relicHeld.get(tip.relic);
        say(id ? await spendRelic(id) : "That relic isn't in your bag any more.", true);
      }
      function skipRelicTip() {
        if (relicTip) relicQuiet.set(relicTip.relic, Date.now() + 30 * 60_000);
        showRelicTip(null);
      }

      /** Every frame: ask when it's time, raise and turn the chest, buzz with the heat. */
      function pulseTick(now: number, t: number) {
        if (!huntId) return;
        if (!pulsing && !ride && !visit && traveller.phase === "idle" && now - pulseAt > pulseEvery) void pulse(now);
        if (chest) {
          const k = Math.min(1, (now - chest.born) / 1200);
          chest.body.position.y = -1.6 * (1 - k) ** 3;
          chest.body.rotation.y = t * 0.6;
          chest.ring.scale.setScalar(1 + Math.sin(t * 3) * 0.08);
          const here = geo.distanceM([traveller.pos.lng, traveller.pos.lat], [chest.spot.lng, chest.spot.lat]) <= 40;
          if (here !== chestHere) {
            chestHere = here;
            showHeat();
          }
        }
        if (trap) {
          const k = Math.min(1, (now - trap.born) / 1200);
          trap.body.position.y = -1.6 * (1 - k) ** 3;
          trap.body.rotation.y = t * 0.6;
          trap.ring.scale.setScalar(1 + Math.sin(t * 3) * 0.08);
          const here = geo.distanceM([traveller.pos.lng, traveller.pos.lat], [trap.spot.lng, trap.spot.lat]) <= 40;
          if (here !== trapHere) {
            trapHere = here;
            showHeat();
          }
        }
        // The metal detector (if bought) beeps once it's warm, faster and higher as the key gets closer.
        if (detectorRef.current && heat && heat.level > 0.3 && !frozen && !inWorld && !houseOpenRef.current && now >= stuckUntil && now - lastBeat > 1500 - 1350 * heat.level) { // not in a trial, a scene or the key's world (it beeps there itself)
          lastBeat = now;
          cue("beep", heat.level);
        }
      }

      // Tired (owner, 25 Oct 2026: "let hear the heart beat if someone is tired"): under a quarter of their energy,
      // a heartbeat, heard and felt, faster and stronger as it runs out.
      let lastTiredBeat = 0;
      function tiredTick(now: number) {
        const e = traveller.energy;
        if (e >= 25 || frozen || inWorld || ride) return;
        const level = Math.min(1, (25 - e) / 25);
        if (now - lastTiredBeat > 1700 - 900 * level) {
          lastTiredBeat = now;
          cue("heartbeat", 0.3 + 0.7 * level);
        }
      }

      // ---- On the road in a hunt: now and then something stops the hunter (a checkpoint, a traveller, a seller) ----
      let sceneHold = false; // a scene is up: the hunter stands still
      let lastRoadRoll = performance.now(); // the first chance comes after ~45 s on the move
      let rolling = false;
      async function roadTick(now: number) {
        if (rolling || sceneHold || chase || ride || visit || traveller.phase !== "idle" || traveller.v < 1) return; // (nothing else stops them in a chase)
        if (now - lastRoadRoll < 45000) return;
        rolling = true;
        lastRoadRoll = now;
        const { data } = await supabase.rpc("road_event_roll", { p_hunt: huntId ?? null }); // in a hunt or in free roam
        rolling = false;
        const e = (data as { ok: boolean; event: RoadEvent | null } | null)?.event;
        if (disposed || !e) return;
        sceneHold = true;
        traveller.v = 0;
        openRoadPlace(e);
        cue("stop");
        setRoadEvent(e);
      }
      /** The road scene is over: the hunter may move again (unless held), and the next chance comes later. */
      function roadDone() {
        sceneHold = false;
        lastRoadRoll = performance.now();
        if (pendingChase) {
          const c = pendingChase;
          pendingChase = null;
          startChase(c.event, c.chase);
        }
      }

      // ---- A police chase, for real (owner, 25 Oct 2026: "if you escape police, they should give you a chase"; 13 Nov 2026:
      // "Make the police give a real chase but how does user escape"; chose a wanted level, GTA-style, escape by hiding
      // out of sight, the fine growing with the run, all of it on the broadcast) ----------------------------------------
      // The police run on the game's clock, as the hunter does (they were at real speed: 40 km/h after a car going 12 times
      // that, so they only ever caught someone at a red light). They drive the roads to where they last SAW the hunter: up
      // close, or along the same straight road; round a corner they've lost sight, and go to where they last saw them and
      // search the streets round it. Out of sight long enough (sooner hidden in a market, a buka or a park): lost them.
      // ★ at the start; ★★ after 30 s in their sight: a second car from ahead; ★★★ after 60 s: a roadblock on the way.
      // Caught (within a car's length while seen, or at the roadblock): the fine by the stars. Four minutes: called off.
      type ChaseSpec = NonNullable<RoadEventResult["chase"]>;
      let pendingChase: { event: number; chase: ChaseSpec } | null = null;
      let chaseBlind = false; // (tests only: __lootaChaseTest)
      /** The road behind the hunter: where they've been, with the distance travelled (the vulcanizer follows it). */
      let trail: { lng: number; lat: number; d: number }[] = [];
      type Cop = {
        kind: "officer" | "patrol";
        lng: number;
        lat: number;
        heading: number;
        path: import("@/game/geo").Coord[] | null;
        cum: number[] | null;
        s: number;
        aim: LngLat | null;
        aimAt: number;
        searchTo: LngLat | null;
        entity: import("@/game/ThreeMapLayer").MapEntity;
        avatar: ReturnType<typeof models.buildAvatar> | null;
        car: ReturnType<typeof models.makePoliceCar> | null;
      };
      const CHASE_SEE_NEAR_M = 70; // seen this close, whatever's between
      const CHASE_SEE_FAR_M = 450; // …and this far along the same straight road
      const CHASE_HIDDEN_SEEN_M = 25; // hidden: only found by passing right by
      const CHASE_SEARCH_M = 350; // they search the streets this far round where they last saw them
      const CHASE_SEARCH_S = [0, 20, 30, 40]; // and for this long, by the stars (hidden: 1.7 times as fast)
      let chase: {
        event: number;
        chaser: "officer" | "patrol";
        started: number; // performance.now()
        seconds: number;
        cops: Cop[];
        level: number;
        seenS: number;
        seen: boolean;
        lastSeen: LngLat;
        searchLeft: number;
        hiding: { name: string; lng: number; lat: number } | null;
        roadblock: { lng: number; lat: number; entity: import("@/game/ThreeMapLayer").MapEntity; flash: (on: boolean) => void } | null;
        lastSight: number;
        lastSiren: number;
        lastHud: number;
        lastTrack: number;
        lastPut: number;
        track: [number, number, number, number, number][];
        notes: [number, string, string | number][];
        over: boolean;
      } | null = null;

      function trailTick() {
        const last = trail[trail.length - 1];
        const here = traveller.pos;
        if (!last) {
          trail.push({ lng: here.lng, lat: here.lat, d: 0 });
          return;
        }
        const step = geo.distanceM([last.lng, last.lat], [here.lng, here.lat]);
        if (step < 2) return;
        if (step > 150) {
          trail = [{ lng: here.lng, lat: here.lat, d: last.d + step }]; // jumped (thrown, a trip): a fresh trail
          return;
        }
        trail.push({ lng: here.lng, lat: here.lat, d: last.d + step });
        // Keep the last ~500 m
        while (trail.length > 2 && trail[1].d < last.d - 500) trail.shift();
      }

      /** A point on the trail, `d` metres along it (its start if it's further back). */
      function trailAt(d: number) {
        if (d <= trail[0].d) return trail[0];
        for (let i = 1; i < trail.length; i++) {
          const a = trail[i - 1], b = trail[i];
          if (d <= b.d) {
            const f = (d - a.d) / (b.d - a.d || 1);
            return { lng: a.lng + (b.lng - a.lng) * f, lat: a.lat + (b.lat - a.lat) * f, d };
          }
        }
        return trail[trail.length - 1];
      }

      /** How fast the police go, on the game's clock: an officer faster than a walker, slower than a sprinting one; a patrol
       * car a little faster than the hunter on a straight (8%: it slows right down at the corners, so twisting through the
       * streets gains ground), as fast as a bicycle after someone on foot. */
      const copSpeed = (kind: Cop["kind"]) =>
        kind === "officer" ? movement.baseSpeed("walk") * 1.3 : traveller.mode === "walk" ? movement.baseSpeed("bicycle") : movement.maxSpeed(traveller.mode) * 1.08;

      function makeCop(kind: Cop["kind"], at: LngLat, heading: number): Cop {
        let avatar: Cop["avatar"] = null;
        let car: Cop["car"] = null;
        let object: import("three").Object3D;
        if (kind === "officer") {
          avatar = models.buildAvatar(OFFICER);
          object = avatar.root;
        } else {
          car = models.makePoliceCar();
          object = car.group;
        }
        return { kind, lng: at.lng, lat: at.lat, heading, path: null, cum: null, s: 0, aim: null, aimAt: 0, searchTo: null, entity: layer.add({ object, lng: at.lng, lat: at.lat, heading }), avatar, car };
      }

      /** A point on the roads `m` metres ahead of the hunter: along their way if they have one, else ahead of them. */
      /** A spot m metres behind the hunter (the way they face), on the roads if they're loaded. */
      function behindOnRoads(m: number): LngLat {
        const h = traveller.heading + Math.PI;
        const p = { lng: traveller.pos.lng + (Math.sin(h) * m) / (111320 * Math.cos((traveller.pos.lat * Math.PI) / 180)), lat: traveller.pos.lat + (Math.cos(h) * m) / 110574 };
        const rp = network ? roads.snapToNetwork(network, p, 0, roads.cutOffEdges(network)) : null;
        const on = rp && network ? roads.positionOf(network, rp) : null;
        return on && geo.distanceM([on.lng, on.lat], [traveller.pos.lng, traveller.pos.lat]) > m * 0.4 ? { lng: on.lng, lat: on.lat } : p;
      }
      function aheadOnRoads(m: number): LngLat | null {
        if (!network) return null;
        let p: LngLat | null = null;
        if (trip && !trip.straight) {
          const at = directions.progressOn(trip.route, traveller.pos, trip.segment);
          if (trip.route.total - at.s > m * 0.6) p = geo.pointAt(trip.route, Math.min(trip.route.total, at.s + m));
        }
        if (!p) {
          const h = traveller.heading;
          p = { lng: traveller.pos.lng + (Math.sin(h) * m) / (111320 * Math.cos((traveller.pos.lat * Math.PI) / 180)), lat: traveller.pos.lat + (Math.cos(h) * m) / 110574 };
        }
        const rp = roads.snapToNetwork(network, p, 0, roads.cutOffEdges(network));
        return rp ? roads.positionOf(network, rp) : null;
      }

      /** Plan a cop's way along the roads to where they're going (again when it moves, or every second or so). */
      function copAim(c: Cop, to: LngLat, now: number) {
        if (c.aim && geo.distanceM([c.aim.lng, c.aim.lat], [to.lng, to.lat]) < 20 && now - c.aimAt < 1200) return;
        c.aim = { ...to };
        c.aimAt = now;
        const rp = network ? roads.snapToNetwork(network, c, c.heading) : null;
        const way = network && rp ? roads.findPath(network, rp, to, 120) : null;
        if (way && way.length > 1) {
          c.path = [[c.lng, c.lat], ...way, [to.lng, to.lat]];
          c.cum = cumulativeOf(c.path);
        } else {
          c.path = [[c.lng, c.lat], [to.lng, to.lat]]; // (off the loaded roads: straight for it)
          c.cum = cumulativeOf(c.path);
        }
        c.s = 0;
      }

      /** A cop goes on along their way: full speed on a straight, slowed right down into a turn. */
      function copMove(c: Cop, dt: number) {
        if (!c.path || !c.cum) return;
        const total = c.cum[c.cum.length - 1];
        if (c.s >= total) return;
        let k = 1;
        // The next bend: how sharp, and how near
        for (let i = 1; i < c.path.length - 1; i++) {
          if (c.cum[i] < c.s) continue;
          if (c.cum[i] - c.s > 30) break;
          const a = geo.headingOf(c.path[i - 1], c.path[i]), b = geo.headingOf(c.path[i], c.path[i + 1]);
          const turn = Math.abs(Math.atan2(Math.sin(b - a), Math.cos(b - a)));
          if (turn > 0.7) k = Math.min(k, c.kind === "patrol" ? 0.4 : 0.75);
        }
        c.s = Math.min(total, c.s + copSpeed(c.kind) * k * dt);
        const { pos, segment } = alongPath(c.path, c.cum, c.s);
        const heading = geo.headingOf(c.path[Math.max(0, segment - 1)], c.path[Math.max(1, segment)]);
        const moved = geo.distanceM([c.lng, c.lat], pos);
        c.lng = pos[0];
        c.lat = pos[1];
        c.heading = geo.turnTowards(c.heading, heading, Math.min(1, 8 * dt));
        c.entity.lng = c.lng;
        c.entity.lat = c.lat;
        c.entity.heading = c.heading;
        if (c.avatar) models.animateAvatar(c.avatar, { mode: "walk", phase: "idle", moving: moved > 0.01 ? 1 : 0, distance: moved / layer.enlargement() }, dt, performance.now() / 1000);
      }

      /** Can this cop see the hunter? Up close, or along the same straight road (the way to them hardly bends). */
      function copSees(c: Cop, hidden: boolean) {
        if (chaseBlind) return false; // (a test, on the dev server only)
        const me: [number, number] = [traveller.pos.lng, traveller.pos.lat];
        const d = geo.distanceM([c.lng, c.lat], me);
        if (hidden) return d < CHASE_HIDDEN_SEEN_M;
        if (d < CHASE_SEE_NEAR_M) return true;
        if (d > CHASE_SEE_FAR_M || !network) return false;
        const rp = roads.snapToNetwork(network, c, c.heading);
        const way = rp ? roads.findPath(network, rp, traveller.pos, 60) : null;
        if (!way || way.length < 2) return false;
        const length = cumulativeOf(way).at(-1)!;
        if (length > d * 1.06 + 15) return false; // round a corner, or the long way round
        // Every point of the way within a few metres of the straight line between them
        const k = Math.cos((c.lat * Math.PI) / 180);
        const ax = 0, ay = 0, bx = (me[0] - c.lng) * 111320 * k, by = (me[1] - c.lat) * 110574;
        const l2 = bx * bx + by * by || 1;
        for (const [lng, lat] of way) {
          const px = (lng - c.lng) * 111320 * k, py = (lat - c.lat) * 110574;
          const q = Math.max(0, Math.min(1, ((px - ax) * bx + (py - ay) * by) / l2));
          if (Math.hypot(px - bx * q, py - by * q) > 14) return false;
        }
        return true;
      }

      function startChase(event: number, spec: ChaseSpec) {
        if (chase) return;
        if (!trail.length) trailTick();
        const playerD = trail[trail.length - 1].d;
        // Back along the way they came; with too little of it yet (just set off), back along the road behind them, so the
        // police never start on top of them
        const at = playerD - trail[0].d >= spec.gapM * 0.8 ? trailAt(playerD - spec.gapM) : behindOnRoads(spec.gapM);
        const now = performance.now();
        const first = makeCop(spec.chaser, at, traveller.heading);
        chase = {
          event,
          chaser: spec.chaser,
          started: now,
          seconds: spec.seconds ?? 240,
          cops: [first],
          level: 1,
          seenS: 0,
          seen: true,
          lastSeen: { ...traveller.pos },
          searchLeft: CHASE_SEARCH_S[1],
          hiding: null,
          roadblock: null,
          lastSight: 0,
          lastSiren: 0,
          lastHud: 0,
          lastTrack: 0,
          lastPut: 0,
          track: [],
          notes: [[serverMs(), "seen", 1]],
          over: false,
        };
        say(
          spec.chaser === "officer"
            ? "🚨 An officer is after you! Get out of his sight: round a corner, down a side street, then hide in a market, a buka or a park."
            : "🚨 The police are after you! Lose them: round corners and down side streets, out of their sight, then hide in a market, a buka or a park.",
          true,
        );
      }

      /** Hide in the market, buka or park the hunter is at (out of the police's sight). */
      function chaseHide() {
        const c = chase;
        if (!c || c.over || c.seen || c.hiding) return;
        const spot = spotHere(["eat", "rest"]);
        if (!spot) return say("Nowhere to hide right here: get to a market, a buka or a park.", true);
        c.hiding = { name: spot.name, lng: traveller.pos.lng, lat: traveller.pos.lat };
        stopDriving();
        traveller.v = 0;
        me.object.visible = false;
        c.notes.push([serverMs(), "hide", spot.name]);
        say(`🫥 You slip into ${spot.name} and keep your head down. Stay put: they're searching the streets.`, true);
      }
      /** The way to the nearest hiding place (a market, a buka or a park). */
      function chaseToHide() {
        const sp = nearestHide();
        if (sp) void planDirections({ lng: sp.lng, lat: sp.lat }, sp.name, false, true);
      }
      function nearestHide() {
        let best: Spot | null = null;
        let bestM = 600;
        for (const sp of spots) {
          if (sp.kind !== "eat" && sp.kind !== "rest") continue;
          const m = geo.distanceM([traveller.pos.lng, traveller.pos.lat], [sp.lng, sp.lat]);
          if (m < bestM) {
            bestM = m;
            best = sp;
          }
        }
        return best ? { ...best, metres: Math.round(bestM) } : null;
      }

      /** The vulcanizer brought back to the flat: walks a few metres behind the hunter, along their trail. */
      let helperWalker: { name: string; avatar: ReturnType<typeof models.buildAvatar>; entity: import("@/game/ThreeMapLayer").MapEntity; d: number } | null = null;
      function helperTick(dt: number, t: number) {
        const want = inWorld || ride ? null : (flatVehicle()?.flat_helper ?? null);
        if (helperWalker && helperWalker.name !== want) {
          layer.remove(helperWalker.entity);
          helperWalker = null;
        }
        if (!want) return;
        if (!trail.length) trailTick();
        const playerD = trail[trail.length - 1].d;
        const gap = 2.5 * layer.enlargement(); // people are drawn enlarged: a body length or two behind, as seen
        if (!helperWalker) {
          const avatar = models.buildAvatar({ ...keeperLook(want), topColour: "#5B4636", extra: "cap" });
          const tag = layer.billboard(models.makeNameplate(want, "#5B4636"));
          tag.position.y = 2.9;
          avatar.root.add(tag);
          const at = trailAt(playerD - gap);
          helperWalker = { name: want, avatar, entity: layer.add({ object: avatar.root, lng: at.lng, lat: at.lat, heading: traveller.heading }), d: playerD - gap };
        }
        const h = helperWalker;
        const before = trailAt(h.d);
        // Just behind; quicker when left further back (the hunter can't lose them).
        h.d = Math.max(trail[0].d, Math.min(playerD - gap, h.d + Math.max(2, (playerD - gap - h.d) * 4) * dt));
        const at = trailAt(h.d);
        const ahead = trailAt(h.d + 2);
        h.entity.lng = at.lng;
        h.entity.lat = at.lat;
        if (ahead.lng !== at.lng || ahead.lat !== at.lat) h.entity.heading = geo.headingOf([at.lng, at.lat], [ahead.lng, ahead.lat]);
        const moved = geo.distanceM([before.lng, before.lat], [at.lng, at.lat]);
        models.animateAvatar(h.avatar, { mode: "walk", phase: "idle", moving: moved > 0.01 ? 1 : 0, distance: moved / layer.enlargement() }, dt, t);
      }

      function chaseTick(now: number, dt: number, t: number) {
        trailTick();
        if (!chase || chase.over) return;
        const c = chase;
        const here: [number, number] = [traveller.pos.lng, traveller.pos.lat];
        // Out of hiding by moving off: seen again on the street
        if (c.hiding && geo.distanceM([c.hiding.lng, c.hiding.lat], here) > 12) {
          c.hiding = null;
          c.notes.push([serverMs(), "unhide", ""]);
        }
        if (!c.hiding && !ride && !visit) me.object.visible = true;
        // Who can see them (a few times a second)
        if (now - c.lastSight > 300) {
          const step = (now - c.lastSight) / 1000;
          c.lastSight = now;
          const seen = c.cops.some((cop) => copSees(cop, !!c.hiding));
          if (seen) {
            if (!c.seen) {
              c.notes.push([serverMs(), "seen", 1]);
              if (c.hiding) {
                say(`🚨 Found! They spotted you in ${c.hiding.name}. Run!`, true);
                c.hiding = null;
              } else say("🚨 They've seen you again!", true);
            }
            c.seen = true;
            c.lastSeen = { lng: here[0], lat: here[1] };
            c.seenS += Math.min(1, step);
            c.searchLeft = CHASE_SEARCH_S[c.level];
            for (const cop of c.cops) cop.searchTo = null;
          } else {
            if (c.seen) {
              c.notes.push([serverMs(), "seen", 0]);
              say("👀 Out of their sight! They'll search where they last saw you. Hide in a market, a buka or a park, or keep out of view.", true);
            }
            c.seen = false;
            c.searchLeft -= Math.min(1, step) * (c.hiding ? 1.7 : 1);
          }
          // The stars: ★★ after 30 s in their sight (a second car, from ahead), ★★★ after 60 s (a roadblock on the way)
          if (c.level < 2 && c.seenS >= 30) {
            c.level = 2;
            c.notes.push([serverMs(), "level", 2]);
            const from = aheadOnRoads(700);
            if (from) {
              c.cops.push(makeCop("patrol", from, traveller.heading + Math.PI));
              say("🚨🚨 ★★ Another patrol car is coming at you from ahead!", true);
            }
          }
          if (c.level < 3 && c.seenS >= 60) {
            c.level = 3;
            c.notes.push([serverMs(), "level", 3]);
            const at = aheadOnRoads(450);
            if (at) {
              const block = models.makeRoadblock();
              c.roadblock = { lng: at.lng, lat: at.lat, entity: layer.add({ object: block.group, lng: at.lng, lat: at.lat, heading: traveller.heading }), flash: block.flash };
              c.notes.push([serverMs(), "roadblock", JSON.stringify([+at.lng.toFixed(6), +at.lat.toFixed(6), +traveller.heading.toFixed(2)])]);
              say("🚧 ★★★ A roadblock on the road ahead! Turn off before it, or you're caught.", true);
            }
          }
        }
        // Where each cop goes: at the hunter when seen; else to where they last saw them, then the streets round it
        for (const cop of c.cops) {
          let to: LngLat = { lng: here[0], lat: here[1] };
          if (!c.seen) {
            if (!cop.searchTo && geo.distanceM([cop.lng, cop.lat], [c.lastSeen.lng, c.lastSeen.lat]) > 30) to = c.lastSeen;
            else {
              if (!cop.searchTo || geo.distanceM([cop.lng, cop.lat], [cop.searchTo.lng, cop.searchTo.lat]) < 25) {
                const a = Math.random() * Math.PI * 2, r = 80 + Math.random() * (CHASE_SEARCH_M - 80);
                const p = { lng: c.lastSeen.lng + (Math.sin(a) * r) / (111320 * Math.cos((c.lastSeen.lat * Math.PI) / 180)), lat: c.lastSeen.lat + (Math.cos(a) * r) / 110574 };
                const rp = network ? roads.snapToNetwork(network, p, 0) : null;
                cop.searchTo = rp && network ? roads.positionOf(network, rp) : p;
              }
              to = cop.searchTo;
            }
          }
          copAim(cop, to, now);
          copMove(cop, dt);
          cop.car?.flash(Math.floor(t * 4) % 2 === 0);
        }
        c.roadblock?.flash(Math.floor(t * 4) % 2 === 0);
        if (now - c.lastSiren > (c.seen ? 900 : 2200)) {
          c.lastSiren = now;
          cue("siren");
        }
        // For the broadcast: where the police are, a few times a second, and what happened (sent each second)
        if (now - c.lastTrack > 250) {
          c.lastTrack = now;
          const ms = serverMs();
          c.cops.forEach((cop, i) => c.track.push([ms, i, +cop.lng.toFixed(6), +cop.lat.toFixed(6), +cop.heading.toFixed(2)]));
        }
        if (now - c.lastPut > 1000 && (c.track.length || c.notes.length)) {
          c.lastPut = now;
          const track = c.track.splice(0, 120), notes = c.notes.splice(0, 30);
          void supabase.rpc("chase_put", { p_event: c.event, p_track: track, p_notes: notes, p_level: c.level }).then(() => undefined);
        }
        const near = Math.min(...c.cops.map((cop) => geo.distanceM([cop.lng, cop.lat], here)));
        const left = Math.max(0, Math.ceil((c.started + c.seconds * 1000 - now) / 1000));
        if (now - c.lastHud > 200) {
          c.lastHud = now;
          const hide = !c.seen && !c.hiding ? spotHere(["eat", "rest"]) : null;
          const toward = !c.seen && !c.hiding && !hide ? nearestHide() : null;
          const view = {
            stars: c.level,
            status: c.hiding ? ("hiding" as const) : c.seen ? ("seen" as const) : ("unseen" as const),
            gap: Math.round(near),
            search: c.seen ? null : Math.max(0, Math.ceil(c.searchLeft)),
            hideAt: hide?.name ?? null,
            hideNear: toward ? { name: toward.name, metres: toward.metres } : null,
            hiding: c.hiding?.name ?? null,
            chaser: c.chaser,
            left,
          };
          setHud((h) => (JSON.stringify(h.chase) === JSON.stringify(view) ? h : { ...h, chase: view }));
        }
        // How it ends
        const caughtBy = c.seen && c.cops.some((cop) => geo.distanceM([cop.lng, cop.lat], here) <= (cop.kind === "patrol" ? 10 : 4));
        const atBlock = !!c.roadblock && geo.distanceM([c.roadblock.lng, c.roadblock.lat], here) <= 20;
        if (caughtBy || atBlock) void endChase("caught", atBlock);
        else if (!c.seen && c.searchLeft <= 0) void endChase("escaped");
        else if (now >= c.started + c.seconds * 1000) void endChase("called_off");
      }

      async function endChase(how: "caught" | "escaped" | "called_off", atBlock = false) {
        const c = chase;
        if (!c || c.over) return;
        c.over = true;
        setHud((h) => ({ ...h, chase: null }));
        me.object.visible = true;
        const caught = how === "caught";
        if (caught) {
          traveller.v = 0;
          stopDriving();
          stuckUntil = Math.max(stuckUntil, performance.now() + 60_000);
          cue("stop");
        } else cue("solved");
        // The last of the track, then how it ended
        if (c.track.length || c.notes.length) await supabase.rpc("chase_put", { p_event: c.event, p_track: c.track.splice(0, 120), p_notes: c.notes.splice(0, 30), p_level: c.level });
        const { data } = await supabase.rpc("police_chase_end", { p_event: c.event, p_caught: caught, p_outcome: how });
        const r = data as { ok: boolean; fine?: number; balance?: number; holdS?: number; level?: number; arrested?: boolean; parked?: VehicleKind | null } | null;
        if (r?.balance != null) setHud((h) => ({ ...h, coins: Number(r.balance) }));
        const stars = "★".repeat(r?.level ?? c.level);
        if (caught && r?.arrested) {
          // Arrested (owner, 13 Nov 2026: "I should be taking away with my vehicle parked on the road, and the police car"):
          // the patrol car to the station and the cell, as the idling law's arrest
          stuckUntil = 0;
          say(`🚔 Caught${atBlock ? " at the roadblock" : ""}! (${stars}) "Running a checkpoint, eh?" That's ${r.fine ?? 0} coins, and you're coming with us.`, true);
          void refreshVehicles();
          void checkLaw();
        } else if (caught) {
          if (r?.holdS) stuckUntil = Math.max(stuckUntil, performance.now() + r.holdS * 1000);
          say(`🚔 Caught${atBlock ? " at the roadblock" : ""}! (${stars}) "Running a checkpoint, eh?" That's ${r?.fine ?? 0} coins, and you wait ${Math.round((r?.holdS ?? 60) / 60)} min while it's written up.`, true);
        } else if (how === "called_off") say(`🏁 The police called it off. You got away! (${stars})`, true);
        else say(`🏁 You lost them! (${stars}) No fine this time.`, true);
        // The police stay a moment (beside you if caught), then go
        window.setTimeout(() => {
          for (const cop of c.cops) layer.remove(cop.entity);
          if (c.roadblock) layer.remove(c.roadblock.entity);
          if (chase === c) chase = null;
        }, caught ? 6000 : 1500);
      }
      setRoadActions({
        answer: async (e, choice) => {
          const { data } = await supabase.rpc("road_event_answer", { p_event: e.id, p_choice: choice });
          const r = data as ({ ok: boolean; balance?: number; holdS?: number } & RoadEventResult) | null;
          if (disposed || !r?.ok) return null;
          const balance = r.balance;
          if (balance != null) setHud((h) => ({ ...h, coins: balance }));
          if (r.holdS) stuckUntil = Math.max(stuckUntil, performance.now() + r.holdS * 1000);
          if (r.outcome === "chase" && r.chase) pendingChase = { event: e.id, chase: r.chase }; // starts as the scene closes
          if (r.hint) say(`🧭 Key ${r.hint.key}'s area: ${r.hint.direction} of where you met ${e.npc}, ${r.hint.band} away.`, true);
          if (r.gift && r.gift.kind !== "coins") {
            countRelics(); // a relic, a tyre kit
            if (r.gift.kind === "keg") void loadCondition(); // a full jerry can
          }
          return r;
        },
        start: async (e) => {
          const { data } = await supabase.rpc("road_event_game_start", { p_event: e.id });
          return !!(data as { ok: boolean } | null)?.ok;
        },
        play: async (e, move) => {
          const { data } = await supabase.rpc("road_event_play", { p_event: e.id, p_move: move });
          const r = data as ({ ok: boolean; balance?: number } & RoadGameResult) | null;
          if (disposed || !r?.ok) return null;
          const balance = r.balance;
          if (balance != null) setHud((h) => ({ ...h, coins: balance }));
          return { won: r.won, reward: r.reward, answer: r.answer, san: r.san, late: r.late };
        },
        close: () => roadDone(),
      });

      // ---- Resting by the road: sitting at its edge, not in the lane, the bicycle standing beside ----
      let restBike: import("@/game/ThreeMapLayer").MapEntity | null = null;
      const restingNow = () => traveller.resting && traveller.phase === "idle" && traveller.v < 0.3 && !ride && !visit;
      /**
       * Where to sit while resting: off the road, on whichever side is furthest from any road (a dual carriageway's
       * other half, a parallel street), facing the road. Worked out once per spot.
       */
      let seat: { key: string; at: LngLat; bike: LngLat; heading: number } | null = null;
      function roadsideSeat() {
        const key = `${traveller.pos.lng.toFixed(6)},${traveller.pos.lat.toFixed(6)},${traveller.heading.toFixed(2)}`;
        if (seat?.key === key) return seat;
        const enlarge = layer.enlargement();
        const kx = 111320 * Math.cos((traveller.pos.lat * Math.PI) / 180);
        const ky = 110574;
        /** Metres from a spot to the nearest piece of road (within ~120 m). */
        const clearance = (p: LngLat) => {
          let best = Infinity;
          if (!network) return best;
          const px = p.lng * kx, py = p.lat * ky;
          for (const e of network.edges) {
            const a = network.nodes[e.a], b = network.nodes[e.b];
            const ax = a.lng * kx, ay = a.lat * ky, bx = b.lng * kx, by = b.lat * ky;
            if (Math.min(ax, bx) - px > 120 || px - Math.max(ax, bx) > 120 || Math.min(ay, by) - py > 120 || py - Math.max(ay, by) > 120) continue;
            const len2 = (bx - ax) ** 2 + (by - ay) ** 2 || 1e-9;
            const f = Math.max(0, Math.min(1, ((px - ax) * (bx - ax) + (py - ay) * (by - ay)) / len2));
            best = Math.min(best, Math.hypot(ax + f * (bx - ax) - px, ay + f * (by - ay) - py));
          }
          return best;
        };
        // Both sides, a little out and further out: the clearest spot (the nearer one if it's clear enough).
        let pick = { side: 1, off: 2.4, clear: -1 };
        for (const off of [2.4, 3.4]) {
          for (const side of [1, -1]) {
            const clear = clearance(besideBus(traveller.pos, traveller.heading, side * off * enlarge, 0));
            if (clear > pick.clear + 0.5) pick = { side, off, clear };
          }
          if (pick.clear >= 1.6 * enlarge) break; // clear of the road: no need to go further
        }
        const at = besideBus(traveller.pos, traveller.heading, pick.side * pick.off * enlarge, 0);
        const bike = besideBus(traveller.pos, traveller.heading, pick.side * (pick.off - 0.2) * enlarge, 1.7 * enlarge);
        seat = { key, at, bike, heading: traveller.heading + (pick.side * Math.PI) / 2 }; // facing the road
        return seat;
      }

      /** Waiting for a bus: the spot on the kerb among the others waiting, facing the door (not where the bus pulls in). */
      function busKerb(): { at: LngLat; heading: number } | null {
        if (!ride || ride.trip.mode !== "bus" || ride.s > 0) return null;
        const path = ride.trip.path;
        const stop = { lng: path[0][0], lat: path[0][1] };
        const heading = geo.headingOf(path[0], path[1]);
        const enlarge = layer.enlargement();
        const at = besideBus(stop, heading, 3.6 * enlarge, -0.5 * enlarge);
        const door = besideBus(stop, heading, 1.6 * enlarge, 1.5 * enlarge);
        return { at, heading: geo.headingOf([at.lng, at.lat], [door.lng, door.lat]) };
      }

      /** Where the hunter is drawn: on the road; on the kerb waiting for a bus; sitting at the roadside resting. Where they are doesn't change. */
      function placeMe() {
        const sitting = restingNow();
        const kerb = busKerb();
        if (kerb) {
          me.lng = kerb.at.lng;
          me.lat = kerb.at.lat;
          me.heading = kerb.heading;
        } else if (sitting) {
          const spot = roadsideSeat();
          me.lng = spot.at.lng;
          me.lat = spot.at.lat;
          me.heading = spot.heading;
          if (traveller.mode === "bicycle") {
            const stand = spot.bike;
            if (!restBike) {
              const bike = models.makeVehicleModel("bicycle");
              bike.rotation.z = 0.12; // leaning on its stand
              restBike = layer.add({ object: bike, lng: stand.lng, lat: stand.lat, heading: traveller.heading });
            }
            restBike.lng = stand.lng;
            restBike.lat = stand.lat;
            restBike.heading = traveller.heading;
          }
        } else {
          me.lng = traveller.pos.lng;
          me.lat = traveller.pos.lat;
          me.heading = traveller.heading;
        }
        if (restBike && (!sitting || traveller.mode !== "bicycle")) {
          layer.remove(restBike);
          restBike = null;
        }
      }

      // ---- Game loop -------------------------------------------------------
      let frame = 0;
      let last = performance.now();
      let lastHud = 0;
      let lastServices = 0;
      let lastGuide = 0;

      // In a hidden tab the browser stops animation frames, and the game with them (owner, 12 Nov 2026: "if user switch
      // tab, the movement on the broadcast stops"): a little worker's clock keeps it going there (along the way, the
      // broadcast's motion), ten times a second; back on the tab, the frames again.
      let looping = false;
      let backTicker: Worker | null = null;
      let backTickerUrl = "";
      const stopBackTicker = () => {
        backTicker?.terminate();
        backTicker = null;
        if (backTickerUrl) URL.revokeObjectURL(backTickerUrl);
        backTickerUrl = "";
      };
      const tabShownOrHidden = () => {
        if (!looping || disposed) return;
        if (document.visibilityState === "hidden") {
          if (backTicker) return;
          try {
            backTickerUrl = URL.createObjectURL(new Blob(["setInterval(() => postMessage(0), 100);"], { type: "text/javascript" }));
            backTicker = new Worker(backTickerUrl);
            backTicker.onmessage = () => {
              if (!disposed && document.visibilityState === "hidden") step(performance.now());
            };
            cancelAnimationFrame(frame);
          } catch {
            stopBackTicker(); // (no workers here: it rests while hidden, as before)
          }
        } else if (backTicker) {
          stopBackTicker();
          cancelAnimationFrame(frame);
          frame = requestAnimationFrame(loop);
        }
      };
      document.addEventListener("visibilitychange", tabShownOrHidden);

      const loop = (now: number) => {
        frame = requestAnimationFrame(loop);
        looping = true;
        step(now);
      };
      const step = (now: number) => {
        const dt = Math.min(backTicker ? 0.25 : 0.05, (now - last) / 1000); // (the worker's ticks are further apart)
        last = now;
        const t = now / 1000;
        const c = controls.current;
        // On a bus, train or plane, the vehicle moves the hunter (and the player can't).
        const riding = ride ? rideStep(now, dt) : visit ? visitStep(now, dt) : arrestRide ? arrestStep(now, dt) : false;

        // Keep a road network around the player as they travel, and refresh it
        // as more map tiles load (the first build may only see one tile).
        const stale =
          !network ||
          now - lastNetworkCheck > 5000 ||
          geo.distanceM([network.centre.lng, network.centre.lat], [traveller.pos.lng, traveller.pos.lat]) > 300;
        if (!riding && stale && now - lastNetworkCheck > 1000) {
          lastNetworkCheck = now;
          buildRoads(true);
        }
        if (!riding) mapTheRestOfTheWay(now);
        if (!riding) keepOnOurRoads();
        lawTick(now);

        // The hunter moves by themselves along the drawn way (not steered: owner, 8 Nov 2026).
        const canMove = !frozen && !huntHold && !sceneHold && !inWorld && !houseOpenRef.current && now >= stuckUntil && Date.now() >= frozenUntil && !inCell && !arrestRide && !ride && !visit && !!onRoad;
        const driven = driving && !!trip && !trip.straight;
        // On the dev server only, a held ↑ walks straight on (the automated tests move the hunter so; never on the site)
        const go = driven || (DEV_WALK && c.go);
        // SPRINT only quickens the going (owner, 9 Nov 2026: with it on, "the avatar stops for nothing… tapping on stop
        // could not stop an avatar on sprint"): held, it once moved the hunter by itself; on its own now it does nothing.
        const { distance, events } = movement.step(traveller, { go, sprint: go && c.sprint }, dt, t, canMove);
        for (const event of events) {
          if (event === "fainted") void savePosition(true); // the server confirms (it counts energy too); then the ambulance
        }

        if (!riding && network && onRoad) {
          // Facing away from the way (setting off, or after a dead end): turn round, where the road allows.
          if (driven && now - lastAimCheck > 1000) {
            lastAimCheck = now;
            const want = routeAim(traveller.pos);
            const off = Math.abs(((want - roads.positionOf(network, onRoad).heading) % (2 * Math.PI) + 3 * Math.PI) % (2 * Math.PI) - Math.PI);
            if (off > 2.2 && !roads.isOneWay(network, onRoad)) onRoad = roads.reverse(onRoad);
          }
          if (distance > 0) {
            // Along the drawn way at junctions; with none, straight on.
            const aim = driven ? routeAim : roads.positionOf(network, onRoad).heading;
            const before = onRoad;
            const { position, deadEnd, turned, passed } = roads.advance(network, onRoad, distance, aim, pendingTurn);
            const blockedBy = domeInTheWay(traveller.pos, roads.positionOf(network, position));
            if (blockedBy) {
              // A Lockdown dome: outsiders stop at its edge.
              traveller.v = 0;
              if (now - lastDomeWarning > 6000) {
                lastDomeWarning = now;
                const left = Math.max(1, Math.ceil((new Date(blockedBy.endsAt).getTime() - Date.now()) / 60000));
                say(`A Lockdown dome blocks the way for ${left} more min. Attack it with other hunters to break it, or wait it out.`, true);
              }
            }
            // A red light ahead: stop at the line until it's green.
            const red = blockedBy ? null : redLightAhead(distance);
            if (red) holdAtRed(red, now);
            const held = !!blockedBy || !!red;
            if (turned && !held) setTurn(0);
            if (passed && !held) justPassed = passed;
            else if (justPassed && !held) justPassed.metresSince += distance;
            onRoad = held ? before : position;
            if (!held) noteProgress(now, distance);
            if (deadEnd && !held) {
              traveller.v = 0;
              if (now - lastDeadEndCheck > 2000) {
                // Often just the edge of what's loaded: reload the roads and keep going if they continue.
                lastDeadEndCheck = now;
                lastNetworkCheck = now;
                buildRoads();
              } else if (onRoad) {
                onRoad = roads.reverse(onRoad);
                noteDeadEnd(now);
                if (driven && trip) void planDirections(trip.to, trip.name, true); // another way from here
                else say("This road ends here. Tap the map or search a place to go on.");
              }
            }
          }
          if (network && onRoad) {
            // Face along the road, turning on the spot too (e.g. after ↓).
            const p = roads.positionOf(network, onRoad);
            traveller.pos = { lng: p.lng, lat: p.lat };
            traveller.heading = geo.turnTowards(traveller.heading, p.heading, Math.min(1, 8 * dt));
          }
        }
        relicTick(now);
        if (!riding && now - lastGuide > 250) {
          lastGuide = now;
          updateGuide();
        }

        flightsTick(now, dt);
        // On foot while the vehicle stands at the roadside: the jerry can in hand.
        avatar.jerrycan.visible = traveller.mode === "walk" && !!keg && owned.some((v) => v.stranded_at);
        avatar.wheel.visible = traveller.mode === "walk" && owned.some((v) => !!v.flat_wheel) && !avatar.jerrycan.visible;
        models.animateAvatar(
          avatar,
          {
            mode: traveller.mode,
            phase: traveller.phase,
            moving: traveller.v / movement.baseSpeed(traveller.mode),
            distance: distance / layer.enlargement(),
            sitting: restingNow(),
          },
          dt,
          t,
        );
        placeMe();
        motionTick(now);
        marker.halo.scale.setScalar(1 + Math.sin(t * 4) * 0.1);

        // Spin the finds, and pick up anything within reach.
        for (const [id, { item, model }] of onMap) {
          model.spin.rotation.y += dt * 2;
          if (riding || picking.has(id) || (retryAfter.get(id) ?? 0) > now) continue;
          if (geo.distanceM([traveller.pos.lng, traveller.pos.lat], [item.lng, item.lat]) < PICKUP_RADIUS_M) void pickUp(id);
        }
        if (!riding && (now - lastSync > 15000 || (syncedAt && geo.distanceM([syncedAt.lng, syncedAt.lat], [traveller.pos.lng, traveller.pos.lat]) > 200))) {
          lastSync = now;
          void syncWorld();
        }

        // Chase camera: behind the hunter, turned by however far the player has
        // looked around. Moving off swings it back behind them.
        if (!dragging && traveller.v > 0.5 && lookOffset !== 0) {
          lookOffset *= Math.exp(-1.5 * dt);
          if (Math.abs(lookOffset) < 0.5) lookOffset = 0;
        }
        const want = geo.compassFromHeading(traveller.heading) + lookOffset;
        const diff = ((want - camBearing) % 360 + 540) % 360 - 180;
        camBearing += dragging ? diff : diff * Math.min(1, 2.5 * dt);
        if (inWorld) placeStep(now, dt, t);
        else map.jumpTo({ center: [traveller.pos.lng, traveller.pos.lat], bearing: camBearing, zoom: ride ? rideZoom() : undefined, padding: chasePad() });

        if (!ride && !visit && now - lastSave > SAVE_EVERY_MS) {
          lastSave = now;
          void savePosition();
        }

        // The street you're on, petrol stations and food within reach, and the rental meter ticking.
        if (!riding && now - lastServices > 1000) {
          lastServices = now;
          scanStreet();
          if (rental) showVehicle();
          checkLimits();
          computeActions();
          detourTick();
          relicTipTick(now);
        }

        announce(now, riding); // aboard: to the live show only (others just see the hunter leave and arrive)
        moveOthers(now, dt, t);
        nearTick(now);
        spotsTick(now);
        if (pickup && !ride) pickupTick(now, dt, t);
        skyAndTrafficTick(now);
        lampTick(now);
        repairTick(now);
        ticketTick(now);
        journeyTick(now);
        djinnTick(now);
        wondersTick(now);
        mirrorTick(now, dt, t);
        pocketTick(now);
        pulseTick(now, t);
        tiredTick(now);
        chaseTick(now, dt, t);
        showdownTick(now);
        helperTick(dt, t);
        void roadTick(now);

        if (now - lastHud > 100) {
          lastHud = now;
          const energy = Math.round(traveller.energy);
          const hunters = heard.size;
          const huntersShown = others.size;
          const radarLeft = Math.max(0, Math.round((radarUntil - Date.now()) / 1000));
          const turnTo = (p: Pointer | null) => (p ? { ...p, bearing: Math.round(p.bearing - map.getBearing()) } : null);
          const radar = radarLeft > 0 ? { secondsLeft: radarLeft, relic: turnTo(radarSeen.relic), key: turnTo(radarSeen.key) } : null;
          const dome = domeStatus();
          const speedKmh = Math.round((traveller.v / movement.TIME_SCALE) * 3.6);

          // Only re-render the display when something visible changed.
          setHud((h) =>
            h.energy === energy &&
            h.speedKmh === speedKmh &&
            h.hunters === hunters &&
            h.huntersShown === huntersShown &&
            JSON.stringify(h.radar) === JSON.stringify(radar) &&
            JSON.stringify(h.dome) === JSON.stringify(dome)
              ? h
              : { ...h, energy, speedKmh, hunters, huntersShown, radar, dome },
          );
        }
      };

      map.on("load", () => {
        // "load" = the first map is drawn, its tiles in; a moment later what was held back from the first load comes in
        // the background. (Not on "idle": the 3D layer repaints every frame, so the map is never idle.)
        setTimeout(() => !disposed && preloadGameExtras(), 1500);
        map.addSource("route", { type: "geojson", data: { type: "FeatureCollection", features: [] } });
        // Above every road, bridge and tunnel line (the style puts some labels before
        // the bridges, so "before the first label" would hide the route under bridges),
        // but below the labels that follow them.
        const styleLayers = map.getStyle().layers;
        let lastRoad = -1;
        styleLayers.forEach((l, i) => {
          if (l.type === "line" && /^(road|bridge|tunnel)_/.test(l.id)) lastRoad = i;
        });
        const firstSymbol = styleLayers.slice(lastRoad + 1).find((l) => l.type === "symbol")?.id;
        // Night: the ground darkens under the roads (they stay lit), and everything a little over them.
        // Buildings go under the roads first, so the dark covers them too.
        const firstRoad = styleLayers.find((l) => l.type === "line" && /^(road|bridge|tunnel)_/.test(l.id))?.id;
        if (firstRoad && map.getLayer("building")) map.moveLayer("building", firstRoad);
        const world: GeoJSON.Feature = {
          type: "Feature",
          properties: {},
          geometry: { type: "Polygon", coordinates: [[[-180, -85], [180, -85], [180, 85], [-180, 85], [-180, -85]]] },
        };
        map.addSource("night", { type: "geojson", data: world });
        map.addLayer({ id: "night-ground", type: "fill", source: "night", paint: { "fill-color": "#0B1630", "fill-opacity": 0 } }, firstRoad);
        map.addLayer({ id: "night-dim", type: "fill", source: "night", paint: { "fill-color": "#0B1630", "fill-opacity": 0 } }, firstSymbol);
        // Traffic jams, over the roads. (Moved over the route below: a jam on your way shows inside the blue line.)
        map.addSource("traffic", { type: "geojson", data: { type: "FeatureCollection", features: [] } });
        map.addLayer(
          {
            id: "traffic",
            type: "line",
            source: "traffic",
            layout: { "line-cap": "round", "line-join": "round" },
            paint: {
              "line-color": ["match", ["get", "jam"], 2, "#D62828", "#F28C28"],
              "line-width": ["interpolate", ["linear"], ["zoom"], 12, 2, 17, 6, 20, 9],
              "line-opacity": 0.9,
            },
          },
          firstSymbol,
        );
        // The route: a blue line with a white edge, so it stands out from yellow main roads and coins.
        map.addLayer(
          {
            id: "route-edge",
            type: "line",
            source: "route",
            layout: { "line-cap": "round", "line-join": "round" },
            paint: { "line-color": "#FFFFFF", "line-width": ["interpolate", ["linear"], ["zoom"], 12, 6, 20, 20] },
          },
          firstSymbol,
        );
        map.addLayer(
          {
            id: "route-line",
            type: "line",
            source: "route",
            layout: { "line-cap": "round", "line-join": "round" },
            paint: { "line-color": "#2F6FEB", "line-width": ["interpolate", ["linear"], ["zoom"], 12, 3.5, 20, 13] },
          },
          firstSymbol,
        );
        // Jams over the route, narrower than it: on your way, an orange or red stripe inside the blue line.
        map.moveLayer("traffic", firstSymbol);
        // The Eye of the Djinn (a Wonder): other hunters, and the key areas they chase.
        map.addSource("eye", { type: "geojson", data: { type: "FeatureCollection", features: [] } });
        const isArea: import("maplibre-gl").FilterSpecification = ["==", ["geometry-type"], "Polygon"];
        const isHunter: import("maplibre-gl").FilterSpecification = ["==", ["geometry-type"], "Point"];
        map.addLayer({ id: "eye-area", type: "fill", source: "eye", filter: isArea, paint: { "fill-color": "#9B5DE5", "fill-opacity": 0.15 } }, firstSymbol);
        map.addLayer(
          { id: "eye-edge", type: "line", source: "eye", filter: isArea, paint: { "line-color": "#C3A6FF", "line-width": 2, "line-dasharray": [2, 2] } },
          firstSymbol,
        );
        map.addLayer({
          id: "eye-hunter",
          type: "circle",
          source: "eye",
          filter: isHunter,
          paint: {
            "circle-radius": ["case", ["==", ["get", "focus"], 1], 10, 7],
            "circle-color": ["case", ["==", ["get", "focus"], 1], "#F4B41A", "#9B5DE5"],
            "circle-stroke-color": "#FFFFFF",
            "circle-stroke-width": 2,
          },
        });
        map.addLayer({
          id: "eye-name",
          type: "symbol",
          source: "eye",
          filter: isHunter,
          layout: { "text-field": ["get", "label"], "text-font": ["Noto Sans Bold"], "text-size": 12, "text-offset": [0, 1.2], "text-anchor": "top", "symbol-sort-key": ["get", "rank"] },
          paint: { "text-color": ["case", ["==", ["get", "focus"], 1], "#FFD45C", "#FFFFFF"], "text-halo-color": "#2A1747", "text-halo-width": 2 },
        });
        // A supply drop: the zone, the column of light, its name
        map.addSource("drop", { type: "geojson", data: { type: "FeatureCollection", features: [] } });
        map.addLayer({ id: "drop-zone", type: "fill", source: "drop", filter: ["==", ["get", "part"], "zone"], paint: { "fill-color": "#F4B41A", "fill-opacity": 0.18 } }, firstSymbol);
        map.addLayer({
          id: "drop-beam",
          type: "fill-extrusion",
          source: "drop",
          filter: ["==", ["get", "part"], "beam"],
          paint: { "fill-extrusion-color": "#FFD45C", "fill-extrusion-height": ["get", "height"], "fill-extrusion-base": 0, "fill-extrusion-opacity": 0.6 },
        });
        map.addLayer({
          id: "drop-pin",
          type: "circle",
          source: "drop",
          filter: ["==", ["get", "part"], "pin"],
          paint: { "circle-radius": 9, "circle-color": "#F4B41A", "circle-stroke-color": "#FFFFFF", "circle-stroke-width": 3 },
        });
        map.addLayer({
          id: "drop-name",
          type: "symbol",
          source: "drop",
          filter: ["==", ["get", "part"], "pin"],
          layout: { "text-field": ["get", "label"], "text-font": ["Noto Sans Bold"], "text-size": 13, "text-offset": [0, 1.4], "text-anchor": "top", "text-allow-overlap": true },
          paint: { "text-color": "#FFE7A3", "text-halo-color": "#2A1A00", "text-halo-width": 2 },
        });
        styleMapForGame(map);
        map.addLayer(layer);
        frame = requestAnimationFrame(loop);
      });

      // Keyboard (owner, 8 Nov 2026: no steering on the map): Space stops or goes on along the way; hold Shift to sprint.
      const holdKeys: Record<string, keyof typeof controls.current> = {
        ShiftLeft: "sprint",
        ShiftRight: "sprint",
        ...(DEV_WALK ? ({ ArrowUp: "go", KeyW: "go" } as const) : {}),
      };
      const tapKeys: Record<string, () => void> = {
        Space: () => toggleDrive(),
      };
      const typing = (e: KeyboardEvent) =>
        e.target instanceof HTMLElement && (e.target.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(e.target.tagName));
      const keyDown = (e: KeyboardEvent) => {
        if (typing(e) || houseOpenRef.current) return; // in the key's world, the keys walk the hunter there
        if (document.documentElement.classList.contains("loota-guard")) return; // hidden out of full screen (FullscreenGuard): no playing blind
        if (holdKeys[e.code]) {
          e.preventDefault();
          controls.current[holdKeys[e.code]] = true;
        } else if (tapKeys[e.code]) {
          e.preventDefault();
          if (!e.repeat) tapKeys[e.code]();
        }
      };
      const keyUp = (e: KeyboardEvent) => {
        if (!holdKeys[e.code]) return;
        if (!typing(e)) e.preventDefault();
        controls.current[holdKeys[e.code]] = false;
      };
      window.addEventListener("keydown", keyDown);
      window.addEventListener("keyup", keyUp);

      cleanup = () => {
        void savePosition();
        cancelAnimationFrame(frame);
        stopBackTicker();
        document.removeEventListener("visibilitychange", tabShownOrHidden);
        document.removeEventListener("visibilitychange", lawOnShow);
        window.clearTimeout(hintTimer);
        window.removeEventListener("keydown", keyDown);
        window.removeEventListener("keyup", keyUp);
        window.removeEventListener("loota:scene-talk", sceneTalk);
        window.removeEventListener("loota:scene-pick", scenePick);
        window.removeEventListener("loota:world", worldTalk);
        window.removeEventListener("loota:scene-moment", sceneMomentShown);
        lookArea.removeEventListener("pointerdown", lookStart);
        window.removeEventListener("pointermove", lookMove);
        window.removeEventListener("pointerup", lookEnd);
        window.removeEventListener("pointercancel", lookEnd);
        stopSteering();
        document.removeEventListener("visibilitychange", saveOnHide);
        actions.current = null;
        huntActions.current = null;
        sayBye();
        window.removeEventListener("pagehide", sayBye);
        document.removeEventListener("visibilitychange", leaving);
        window.clearInterval(clanTimer);
        for (const channel of areaChannels.values()) void supabase.removeChannel(channel);
        areaChannels.clear();
        window.removeEventListener("loota:hunt-changed", pulseSoon);
        window.removeEventListener("loota:key-earned", keyWon);
        window.removeEventListener("loota:trial", trialEvent);
        window.removeEventListener("loota:trial-step", trialStep);
        map.remove();
      };
    })().catch(() => setFailed(true));

    return () => {
      disposed = true;
      cleanup();
    };
  }, [startAtLng, startAtLat, startAtMode, lookKey, playerId, username, huntId, device]);

  // The "do it here" buttons answer only a deliberate tap (owner, 28 Oct 2026: "my hands are mistakenly pressing the
  // prompts on the screen like refuel"): not in their first moment on screen (a tap meant for the map as one appears
  // under the thumb), and not the end of a hold (a thumb resting there to move) or of a swipe.
  const hereKey = [
    hud.dome?.siege ? "siege" : "",
    hud.djinnHere?.place,
    hud.heat?.chest || hud.heat?.trap ? "chest" : "",
    hud.ticketHere?.name,
    hud.repairHere?.shop,
    hud.detourHere?.title,
    ...hud.actions.map((a) => a.id),
  ].join("|");
  const hereArmedAt = useRef(0);
  const herePress = useRef<{ at: number; x: number; y: number } | null>(null);
  useEffect(() => {
    hereArmedAt.current = performance.now() + HERE_ARM_MS;
  }, [hereKey]);
  const hereDown = (e: ReactPointerEvent) => {
    herePress.current = { at: performance.now(), x: e.clientX, y: e.clientY };
  };
  const hereClick = (e: ReactMouseEvent) => {
    if (e.detail === 0) return; // from the keyboard: always meant
    const press = herePress.current;
    herePress.current = null;
    const now = performance.now();
    const meant = now >= hereArmedAt.current && !!press && now - press.at <= HERE_TAP_MS && Math.hypot(e.clientX - press.x, e.clientY - press.y) <= 12;
    if (!meant) {
      e.preventDefault();
      e.stopPropagation();
    }
  };

  // On a phone the status cards (a taxi coming, a trip, directions…) fold into a row of icons with a short badge
  // (owner, 28 Oct 2026: "we cannot keep too many toast on the screen on mobile… calling a taxi, we can just show taxi
  // icon and the time badge"). One card opens at a time: the one tapped, else one waiting for the player (Get in,
  // Board), else a new one for a few seconds so it's noticed.
  const phone = useSyncExternalStore(onPhoneChange, isPhone, () => false);
  const sideways = useSyncExternalStore(onSidewaysChange, isSideways, () => false);
  const statusCards: StatusPill[] = [];
  if (hud.journey && !inside && !hud.ride && !hud.care)
    statusCards.push({
      id: "journey",
      icon: "🧭",
      badge: `${hud.journey.step}/${hud.journey.total}`,
      tone: "bg-[#14324A] ring-1 ring-[#5FA8E6]",
      call: !!hud.journey.board || hud.journey.lost,
      label: `Your journey to ${hud.journey.place}`,
      place: hud.journey.place,
    });
  if (hud.guide && !inside)
    statusCards.push({
      id: "guide",
      icon: (
        <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" style={{ transform: `rotate(${hud.guide.arrow}deg)` }}>
          <path d="M12 2l7 9h-4.5v11h-5V11H5z" />
        </svg>
      ),
      badge: hud.guide.step.match(/^In ([\d.,]+ ?k?m)/i)?.[1] ?? "now",
      tone: "bg-[#1E9E62]",
      call: false,
      label: hud.guide.step,
    });
  if (hud.care) statusCards.push({ id: "care", icon: hud.care.icon, badge: shortTime(hud.care.status), tone: "bg-[#D62828]", call: false, label: hud.care.title });
  if (hud.pickup && !inside && !hud.ride && !hud.care)
    statusCards.push({
      id: "pickup",
      icon: hud.pickup.icon,
      badge: hud.pickup.action ? "here" : (shortTime(hud.pickup.status) ?? hud.pickup.status.match(/[\d.,]+ ?k?m\b/)?.[0] ?? null),
      tone: "bg-[#1E9E62]",
      call: !!hud.pickup.action,
      label: hud.pickup.title,
    });
  if (hud.advice && !inside && !hud.care) statusCards.push({ id: "advice", icon: "⚠", badge: null, tone: "bg-[#3B2F0A] ring-1 ring-gold text-gold", call: false, label: hud.advice.title });
  if (hud.relicTip && !inside && !hud.care)
    statusCards.push({ id: "relic-tip", icon: RELIC_ICON[hud.relicTip.relic], badge: "Use", tone: "bg-ink ring-1 ring-[#C3A6FF]", call: true, label: hud.relicTip.title });
  if (hud.stuck && !inside && !hud.ride) statusCards.push({ id: "stuck", icon: "🧭", badge: "Stuck?", tone: "bg-ink ring-1 ring-gold", call: false, label: "Going nowhere?" });
  if (hud.ride && !inside)
    statusCards.push({
      id: "ride",
      icon: hud.ride.icon,
      badge: [hud.ride.toGo, shortTime(hud.ride.status)].filter(Boolean).join(" · ") || null,
      tone: "bg-[#2F6FEB]",
      call: false,
      label: hud.ride.title,
      place: hud.ride.to,
    });
  const cardIds = statusCards.map((c) => c.id).join("|");
  const [cardChoice, setCardChoice] = useState<string | null>(null); // tapped open, or "none" (all folded)
  const [noticePick, setNoticePick] = useState<string | null>(null); // a card tapped open from its icon (MAX_LEFT_CARDS)
  const [cardPeek, setCardPeek] = useState<string | null>(null);
  const seenCards = useRef<string[]>([]);
  useEffect(() => {
    const ids = cardIds ? cardIds.split("|") : [];
    const fresh = ids.find((id) => !seenCards.current.includes(id));
    seenCards.current = ids;
    if (!fresh) return;
    setCardChoice(null);
    setCardPeek(fresh);
    const timer = window.setTimeout(() => setCardPeek((p) => (p === fresh ? null : p)), CARD_PEEK_MS);
    return () => window.clearTimeout(timer);
  }, [cardIds]);
  const openCard = !phone
    ? null
    : cardChoice === "none"
      ? null
      : (statusCards.find((c) => c.id === cardChoice) ?? statusCards.find((c) => c.call) ?? statusCards.find((c) => c.id === cardPeek))?.id ?? null;
  /** Whether a status card shows in full: always on a laptop; on a phone, the one open. */
  const cardShown = (id: string) => !phone || openCard === id;
  // Three cards at most down the left on a phone (owner, 23 Dec 2026: "the toast notification that shows on the left
  // screen on mobile. We can limit that to 3 not to overcrowd the screen"): the status card that's open first (it may
  // want a tap: Get in, Board, Use), then the Tracker, the Eye, the Radar and a hunt to join, in that order. The rest
  // wait as icons in the row of icons; tapping one opens it, in place of the last one open.
  type Notice = { id: string; icon: string; badge: string | null; label: string; tone: string };
  const notices: Notice[] = [];
  const left = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
  if (tracker && !showdown) notices.push({ id: "tracker", icon: "🎯", badge: String(tracker.holders.length), label: "Tracker", tone: "bg-ink ring-1 ring-[#FF4D6D]" });
  if (hud.wonders.eye) notices.push({ id: "eye", icon: "👁", badge: left(hud.wonders.eye.seconds), label: "The Eye of the Djinn", tone: "bg-[#2A1747] ring-1 ring-[#9B5DE5]" });
  if (hud.radar) notices.push({ id: "radar", icon: "📡", badge: left(hud.radar.secondsLeft), label: "Radar", tone: "bg-[#3B2F0A] ring-1 ring-gold" });
  if (!huntId && openHunt && !inviteOff && !inside && !touring && !helpOpen) notices.push({ id: "invite", icon: "🔑", badge: "Join", label: "A hunt is live", tone: "bg-ink ring-1 ring-gold" });
  // (held sideways the status cards all show, so they count against the three)
  const noticeRoom = phone ? Math.max(0, MAX_LEFT_CARDS - (openCard ? 1 : 0)) : sideways ? Math.max(0, MAX_LEFT_CARDS - statusCards.length) : notices.length;
  const noticeOrder = noticePick ? [...notices.filter((n) => n.id === noticePick), ...notices.filter((n) => n.id !== noticePick)] : notices;
  const noticesOpen = new Set(noticeOrder.slice(0, noticeRoom).map((n) => n.id));
  const noticesFolded = notices.filter((n) => !noticesOpen.has(n.id));
  /** Whether one of those cards shows in full: always on a laptop; on a phone, upright or sideways, three at most. */
  const noticeShown = (id: string) => noticesOpen.has(id);

  if (failed) {
    return (
      <div className="flex h-dvh flex-col items-center justify-center gap-4 p-6 text-center">
        <p className="max-w-sm">This device couldn&apos;t start the 3D map. Try a recent version of Chrome, Edge or Safari.</p>
        <Link href="/lobby" className="text-gold">Back to the lobby</Link>
      </div>
    );
  }

  const energyColour = hud.energy < 20 ? "#D93B3B" : hud.energy < 50 ? "#F4B41A" : "#1E9E62";
  /** A square icon button (top bar and the tools on the right). */
  const tool = "pointer-events-auto flex size-11 shrink-0 items-center justify-center rounded-xl";
  /** A small count on an icon button's corner. */
  const badge = "absolute -right-1.5 -top-1.5 flex h-5 min-w-5 items-center justify-center rounded-full px-1 text-[11px] font-extrabold leading-none";
  /** A small status chip under the top bar. */
  const chip = "pointer-events-auto flex h-8 items-center gap-1.5 rounded-lg px-2.5 text-xs font-bold";
  /** Something to do right here (above the street name). */
  const here = "pointer-events-auto flex h-10 items-center rounded-full bg-gold px-3.5 text-sm font-bold text-ink shadow-lg disabled:opacity-50";
  // No joystick on the map (owner, 8 Nov 2026: "on the map, players should not steer"): it's only in the key's world. On a
  // phone with a way drawn, STOP / GO and SPRINT fill the bottom row, so the messages go above them (in the street's place).
  const phoneRow = handheld && !inside && !hud.ride && !hud.care && hud.drive.has;
  // The way done or ended: SPRINT goes off with it (the next way starts at a walk).
  if (sprintFor !== hud.drive.has) {
    setSprintFor(hud.drive.has);
    if (!hud.drive.has && sprinting) setSprinting(false);
  }
  const hinting = !!hud.hint && !hud.rush;
  const distanceText = (m: number) => (m >= 1000 ? `${(m / 1000).toFixed(1)} km` : `${m} m`);
  const mmss = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;

  return (
    <div className="loota-shell bg-map">
      {/* MapLibre sets its container to position: relative, so it gets its own full-size box. */}
      <div className="absolute inset-0">
        <div ref={container} className="h-full w-full" />
      </div>

      {/* On a phone, edge to edge (owner, 8 Nov 2026: "the health, the timer, the coin, are tightly close together. Maybe
          there should be no body margin or padding, so each item can utilize the space on both sides"). */}
      <div className="pointer-events-none absolute inset-x-1 top-2 flex flex-col gap-2 sm:inset-x-3 sm:top-3" style={{ paddingTop: "env(safe-area-inset-top)" }}>
        {/* Top bar: back (with the logo), energy, the hunt's clock, coins, bag (help is with the tools below) */}
        <div className="flex items-center justify-between gap-1">
          <Link
            href="/lobby"
            aria-label="Back to the lobby"
            title="Back to the lobby"
            className="pointer-events-auto flex h-11 shrink-0 items-center gap-0.5 rounded-xl bg-ink pl-1 pr-2 text-paper"
          >
            <BackIcon />
            <LootaLogo height={28} priority />
          </Link>
          {/* Energy: a ring that empties (owner, 25 Oct 2026: smaller, a circle) */}
          <div
            className="pointer-events-auto relative flex size-11 shrink-0 items-center justify-center rounded-full bg-ink"
            role="meter"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={hud.energy}
            aria-label={`Energy ${hud.energy} of 100`}
            title={`Energy ${hud.energy}`}
          >
            <svg viewBox="0 0 44 44" className="absolute inset-0 size-full -rotate-90" aria-hidden="true">
              <circle cx="22" cy="22" r="18" fill="none" stroke="#29324A" strokeWidth="4" />
              <circle
                cx="22"
                cy="22"
                r="18"
                fill="none"
                stroke={energyColour}
                strokeWidth="4"
                strokeLinecap="round"
                strokeDasharray={`${(2 * Math.PI * 18 * Math.max(0, Math.min(100, hud.energy))) / 100} ${2 * Math.PI * 18}`}
                className="transition-[stroke-dasharray] duration-500"
              />
            </svg>
            <span className="relative flex flex-col items-center leading-none">
              <svg width="10" height="10" viewBox="0 0 24 24" fill={energyColour} aria-hidden="true">
                <path d="M13 2L4 14h7l-1 8 9-12h-7z" />
              </svg>
              <span className="text-[11px] font-extrabold">{hud.energy}</span>
            </span>
          </div>
          {/* The hunt's clock, in the middle, with your keys on its left and the hunters in the hunt on its right */}
          <div className="flex min-w-0 flex-1 items-center justify-center gap-1.5">
            {huntId && huntHud?.keys && (
              <div className="pointer-events-auto hidden h-11 shrink-0 flex-col items-center justify-center rounded-xl bg-ink px-2 leading-none min-[560px]:flex" aria-label={`Keys: ${huntHud.keys.replace("/", " of ")}`} title="Your keys" data-hud-keys={huntHud.keys}>
                <span className="text-[9px] font-extrabold uppercase tracking-wide text-muted">Keys</span>
                <span className="mt-0.5 flex items-center gap-1 font-display text-[15px] font-extrabold tabular-nums text-gold">
                  <svg width="13" height="13" viewBox="0 0 24 24" fill="#F4B41A" stroke="#F4B41A" strokeWidth="2" aria-hidden="true">
                    <circle cx="8" cy="8" r="5" />
                    <path d="M11.5 11.5L20 20M16 16l2.5-2.5M18 18l2-2" />
                  </svg>
                  {huntHud.keys}
                </span>
              </div>
            )}
            {huntClock && <HuntClock startsAt={huntClock.startsAt} endsAt={huntClock.endsAt} allDay={huntClock.allDay} />}
            {huntId && huntHud?.hunters != null && (
              <div className="pointer-events-auto hidden h-11 shrink-0 flex-col items-center justify-center rounded-xl bg-ink px-2 leading-none min-[560px]:flex" aria-label={`${huntHud.hunters} hunter${huntHud.hunters === 1 ? "" : "s"} in this hunt`} title="Hunters in this hunt" data-hud-hunters={huntHud.hunters}>
                <span className="text-[9px] font-extrabold uppercase tracking-wide text-muted">Hunters</span>
                <span className="mt-0.5 flex items-center gap-1 font-display text-[15px] font-extrabold tabular-nums text-paper">
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                    <circle cx="9" cy="8" r="3.5" />
                    <path d="M2.5 19c.6-3.6 3.3-5.5 6.5-5.5s5.9 1.9 6.5 5.5z" />
                    <circle cx="17" cy="9" r="2.8" opacity="0.7" />
                    <path d="M15.5 13.7c3 .1 5.4 1.9 6 5.3h-4.4c-.3-2-1-3.8-1.6-5.3z" opacity="0.7" />
                  </svg>
                  {huntHud.hunters}
                </span>
              </div>
            )}
          </div>
          <button
            type="button"
            onClick={() => setCoinShop({ notice: null })}
            className="pointer-events-auto relative flex h-11 shrink-0 items-center gap-1.5 rounded-xl bg-ink px-3 text-sm font-bold"
            aria-label={`${hud.coins} coins: ${COINS_FREE ? "get more free" : "buy more"}`}
            title={COINS_FREE ? "Coins: get more free" : "Coins: buy more"}
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#F4B41A" strokeWidth="2.4" aria-hidden="true">
              <circle cx="12" cy="12" r="8.5" />
            </svg>
            {hud.coins.toLocaleString("en-NG")}
            {COINS_FREE && (
              <span className="absolute -bottom-1.5 left-1/2 -translate-x-1/2 animate-pulse rounded-full bg-[#3DD68C] px-1.5 text-[9px] font-extrabold leading-4 text-ink">FREE</span>
            )}
          </button>
          <button
            type="button"
            onClick={() => {
              setBagOwned(actions.current?.vehicles() ?? []);
              setBagOpen(true);
            }}
            aria-label={`Inventory${hud.relics + hud.wondersHeld > 0 ? `: ${[hud.relics ? `${hud.relics} relic${hud.relics === 1 ? "" : "s"}` : "", hud.wondersHeld ? `${hud.wondersHeld} Wonder${hud.wondersHeld === 1 ? "" : "s"}` : ""].filter(Boolean).join(", ")}` : ""}`}
            title="Inventory: gear, papers, relics, Wonders"
            className={`${tool} relative bg-ink text-[#C3A6FF]`}
          >
            <BagIcon />
            {hud.relics + hud.wondersHeld > 0 && <span data-bag-badge className={`${badge} bg-paper text-ink`}>{hud.relics + hud.wondersHeld}</span>}
          </button>
        </div>
        {/* A phone held upright has no room beside the clock: the keys and the hunters in a strip under it */}
        {huntId && (huntHud?.keys || huntHud?.hunters != null) && (
          <div className="-mt-1 flex justify-center min-[560px]:hidden">
            <div className="pointer-events-auto flex h-7 items-center gap-3 rounded-full bg-ink px-3 text-xs font-extrabold tabular-nums" data-hud-strip>
              {huntHud.keys && (
                <span className="text-gold" aria-label={`Keys: ${huntHud.keys.replace("/", " of ")}`}>
                  🗝 {huntHud.keys}
                </span>
              )}
              {huntHud.hunters != null && (
                <span className="text-paper" aria-label={`${huntHud.hunters} hunter${huntHud.hunters === 1 ? "" : "s"} in this hunt`}>
                  👥 {huntHud.hunters}
                </span>
              )}
            </div>
          </div>
        )}

        <div className="flex items-start gap-2">
          {/* Left: what's going on (small chips), then the cards (narrow and compact on a phone held sideways: loota-side) */}
          <div className="loota-side flex min-w-0 flex-1 flex-col gap-2">
            {(hud.clock ||
              hud.vehicle ||
              hud.radar ||
              hud.dome ||
              hud.rain ||
              hud.weather ||
              hud.hunters > 0 ||
              hud.turn !== 0 ||
              hud.wonders.frozen ||
              hud.wonders.sand ||
              hud.wonders.drought ||
              hud.wonders.eye ||
              hud.wonders.cloaked ||
              hud.wonders.mirrored ||
              hud.heat ||
              hud.lounge) && (
              <div className="flex flex-wrap items-center gap-1.5">
                {/* The time and the weather in one (owner, 22 Dec 2026: "the time already shows the weather icon, so
                    having a separate one do not make sense"): the sky's icon (rain or a storm, real or a Rain Charm's,
                    first), the local time, the temperature, how much the rain slows them, rush hour. */}
                {(hud.clock || hud.weather || hud.rain) &&
                  (() => {
                    const night = !!hud.clock?.night;
                    const rain = hud.rain;
                    const icon = rain ? (rain.storm ? "⛈️" : "🌧") : hud.weather ? weatherIcon(hud.weather, night) : night ? "🌙" : "☀️";
                    const sky = rain ? (rain.storm ? "A storm" : "Rain") : hud.weather ? weatherWords(hud.weather) : null;
                    const temp = hud.weather?.temp != null ? `${Math.round(hud.weather.temp)}°` : null;
                    const slow = rain?.slowed ? (rain.storm ? "−30%" : "−20%") : null;
                    const label = [
                      hud.clock && `${hud.clock.text}${night ? ", night" : ""}${hud.clock.rush ? ", rush hour" : ""}`,
                      sky && `${sky}${temp ? `, ${temp}` : ""}${slow ? `, ${rain?.storm ? 30 : 20}% slower on foot or bike` : ""}`,
                    ].filter(Boolean).join(". ");
                    const title = [
                      hud.clock && (night ? "Night: taxis charge a night fare, buses come less often" : "Local time"),
                      rain?.slowed ? `${rain.storm ? "A storm" : "Rain"}: ${rain.storm ? 30 : 20}% slower on foot or bike` : sky && hud.weather ? `${sky} (MET Norway)` : sky,
                    ].filter(Boolean).join(" · ");
                    return (
                      <div
                        className={`${chip} ${rain ? (rain.storm ? "bg-[#2A1F4A]" : "bg-[#173B5C]") : night ? "bg-[#0B1630] text-[#C9D6FF]" : "bg-ink"}`}
                        aria-label={label}
                        title={title}
                        data-clock={hud.clock?.text ?? ""}
                        data-weather={rain ? (rain.storm ? "storm" : "rain") : (hud.weather?.kind ?? "")}
                      >
                        <span aria-hidden="true">{icon}</span>
                        {hud.clock ? hud.clock.text : !temp && sky}
                        {temp && <span className={hud.clock ? "text-paper/70" : ""}>{temp}</span>}
                        {slow && <span className="text-[#F28C28]">{slow}</span>}
                        {hud.clock?.rush && <span className="text-[#F28C28]">· rush hour</span>}
                      </div>
                    );
                  })()}
                {hud.redLight !== null && (
                  <div className={`${chip} bg-danger`} aria-label={`Red light: green in ${hud.redLight} seconds`} title="Stopped at a red light">
                    <span aria-hidden="true">🚦</span>
                    Red light · {hud.redLight} s
                  </div>
                )}
                {hud.jam > 0 && (
                  <div
                    className={`${chip} ${hud.jam === 2 ? "bg-danger" : "bg-[#F28C28] text-ink"}`}
                    aria-label={hud.jam === 2 ? "Traffic jam: at a standstill" : "Slow traffic"}
                    title={hud.jam === 2 ? "Go-slow: traffic at a standstill" : "Slow traffic"}
                  >
                    <span aria-hidden="true">🚦</span>
                    {hud.jam === 2 ? "Go-slow" : "Slow traffic"}
                    {/* How much it holds you back: your speed now, and your vehicle's usual top speed. */}
                    {hud.vehicle && (
                      <span className="font-semibold opacity-90 max-sm:hidden">
                        · {hud.speedKmh} of {MODES[hud.vehicle.kind].kmh} km/h
                      </span>
                    )}
                  </div>
                )}
                {hud.turn !== 0 && (
                  <button
                    type="button"
                    onClick={() => actions.current?.turn(hud.turn as -1 | 1)}
                    className={`${chip} bg-gold text-ink`}
                    aria-label={`Turning ${hud.turn === -1 ? "left" : "right"} at the next junction. Press to cancel.`}
                  >
                    <span aria-hidden="true" className="text-base">{hud.turn === -1 ? "↰" : "↱"}</span>
                    {hud.turn === -1 ? "Left" : "Right"}
                    <CloseIcon size={12} />
                  </button>
                )}
                {hud.vehicle && (hud.vehicle.fuel != null || hud.vehicle.tyre != null || hud.vehicle.meter) && (
                  <div className={`${chip} bg-ink`} aria-label={`Your ${VEHICLES[hud.vehicle.kind].name.toLowerCase()}`}>
                    {hud.vehicle.fuel != null && (
                      <span className={hud.vehicle.fuel < 15 ? "text-danger" : ""} title="Fuel">⛽ {Math.round(hud.vehicle.fuel)}%</span>
                    )}
                    {hud.vehicle.tyre != null && (
                      <span className={hud.vehicle.tyre < 40 ? "text-danger" : ""} title="Tyres" data-hud-tyre={Math.round(hud.vehicle.tyre)}>{hud.vehicle.tyre <= 0 ? "🛞 flat" : `🛞 ${Math.round(hud.vehicle.tyre)}%`}</span>
                    )}
                    {hud.vehicle.engine != null && (
                      <span className={hud.vehicle.engine < 30 ? "text-danger" : ""} title="Engine" data-hud-engine={Math.round(hud.vehicle.engine)}>🔧 {Math.round(hud.vehicle.engine)}%</span>
                    )}
                    {hud.vehicle.meter && <span className="font-semibold text-muted" title="Rental meter">{hud.vehicle.meter}</span>}
                  </div>
                )}
                {hud.lounge && loungeHiddenFor === hud.lounge.id && !ticketOpen && (
                  <button type="button" onClick={() => setLoungeHiddenFor(null)} className={`${chip} bg-[#2F6FEB] text-paper`} aria-label="Back to the lounge">
                    <span aria-hidden="true">🛋</span>
                    Lounge · {hud.lounge.left > 20 ? `boards in ${mmss(hud.lounge.left - 20)}` : "boarding!"}
                  </button>
                )}
                {hud.heat?.exact && (
                  <span className={`${chip} bg-gold text-ink`} aria-label="This is the place">
                    📍 This is the place
                  </span>
                )}
                {hud.heat && !hud.heat.exact && (
                  <div
                    className={`${chip} ${hud.heat.level >= 0.7 ? "bg-danger" : hud.heat.level >= 0.35 ? "bg-[#F28C28] text-ink" : "bg-[#7A3A10]"}`}
                    aria-label={`The key's heat: ${Math.round(hud.heat.level * 100)}%`}
                    title="Hotter as you get closer to the key"
                  >
                    <span aria-hidden="true">🔥</span>
                    {hud.heat.level >= 0.85 ? "Burning!" : hud.heat.level >= 0.6 ? "Hot" : hud.heat.level >= 0.3 ? "Warm" : "In the area"}
                    {hud.heat.trend !== "steady" && <span className="font-semibold opacity-90">· {hud.heat.trend === "warmer" ? "↑ warmer" : "↓ colder"}</span>}
                    {hud.heat.level >= 0.6 && !hud.heat.chest && !hud.heat.trap && <span className="font-semibold opacity-90 max-sm:hidden">· the chest rises within 60 m</span>}
                  </div>
                )}
                {hud.wonders.frozen && (
                  <div className={`${chip} bg-[#16324F] text-[#CFE6FF] ring-1 ring-[#8EC5FF]`} aria-label="Frozen by the Hourglass of Ages" title="Frozen by the Hourglass of Ages">
                    <span aria-hidden="true">⌛</span>
                    Frozen {mmss(hud.wonders.frozen)}
                  </div>
                )}
                {hud.wonders.sand && (
                  <div className={`${chip} bg-[#6B4A16] text-paper`} aria-label="Sandstorm: half speed" title={`${hud.wonders.sand.by ?? "Someone"}'s Sandstorm Crown: half speed`}>
                    <span aria-hidden="true">🌪</span>
                    Sandstorm · half speed {mmss(hud.wonders.sand.seconds)}
                  </div>
                )}
                {hud.wonders.drought && (
                  <div className={`${chip} bg-[#5A2A0E] text-paper`} aria-label="Drought: no fuel for sale" title="A Drought Orb: no fuel for sale. Fuel already in a jerry can still pours.">
                    <span aria-hidden="true">⛽</span>
                    No fuel {mmss(hud.wonders.drought)}
                  </div>
                )}
                {hud.wonders.cloaked && (
                  <div className={`${chip} bg-[#2A1747] text-[#C3A6FF]`} aria-label="Cloaked: nobody can see you" title="The Phantom Cloak: off everyone's map">
                    <span aria-hidden="true">🧥</span>
                    Unseen
                  </div>
                )}
                {mirrorView ? (
                  <MirrorChip view={mirrorView} api={mirrorApi} className={chip} />
                ) : (
                  hud.wonders.mirrored && (
                    <div className={`${chip} bg-[#2A1747] text-[#C3A6FF]`} aria-label="Mirrored: you and two copies" title="The Mirror of Many: you and two copies">
                      <span aria-hidden="true">🪞</span>×3
                    </div>
                  )
                )}
                {hud.wonders.eye &&
                  noticeShown("eye") &&
                  (() => {
                    const eye = hud.wonders.eye;
                    const h = eye.hunter;
                    return (
                      <div
                        className="pointer-events-auto flex w-[17.5rem] max-w-full flex-col gap-1 rounded-lg bg-[#2A1747] px-2.5 py-2 text-xs font-bold text-paper ring-1 ring-[#9B5DE5]"
                        aria-label="The Eye of the Djinn"
                        data-eye-card
                      >
                        <span className="flex items-center gap-1.5 text-[#C3A6FF]">
                          <span aria-hidden="true">👁</span>
                          <span>The Eye sees · {mmss(eye.seconds)}</span>
                          {eye.total > 0 && (
                            <span className="ml-auto tabular-nums text-paper/70" data-eye-count>
                              {eye.index} of {eye.total}
                            </span>
                          )}
                        </span>
                        {!h ? (
                          <span className="font-semibold text-paper/70">No other hunter in the hunt</span>
                        ) : (
                          <>
                            <span className="flex items-center gap-1.5">
                              <svg width="13" height="13" viewBox="0 0 24 24" fill="#C3A6FF" aria-hidden="true" className="shrink-0" style={{ transform: `rotate(${h.bearing}deg)` }}>
                                <path d="M12 2l6 18-6-4-6 4z" />
                              </svg>
                              <span className="min-w-0 flex-1 truncate text-sm" data-eye-name>
                                {h.name}
                              </span>
                              <span className="shrink-0 text-gold" data-eye-keys>
                                🗝 {h.keysHeld} {h.keysHeld === 1 ? "key" : "keys"}
                              </span>
                            </span>
                            <span className="truncate font-semibold text-paper/85" data-eye-where>
                              📍 {h.where ?? "Looking…"}
                            </span>
                            <span className="flex items-center gap-1.5 font-semibold text-paper/80">
                              <span data-eye-coins>🪙 {h.coins === null ? "?" : h.coins.toLocaleString()} coins</span>
                              <span className="truncate text-paper/60">· {distanceText(h.metres)} away</span>
                              {eye.total > 1 && (
                                <span className="ml-auto flex shrink-0 gap-1">
                                  <button type="button" onClick={() => actions.current?.eyeStep(-1)} aria-label="The hunter before" className="grid h-7 w-7 place-items-center rounded-full bg-paper/10 text-paper">
                                    ◀
                                  </button>
                                  <button type="button" onClick={() => actions.current?.eyeStep(1)} aria-label="The next hunter" className="grid h-7 w-7 place-items-center rounded-full bg-paper/10 text-paper" data-eye-next>
                                    ▶
                                  </button>
                                </span>
                              )}
                            </span>
                            {/* Their time on the card, running down */}
                            <span className="h-0.5 overflow-hidden rounded bg-paper/15" aria-hidden="true">
                              <span key={eye.since} className="loota-dodge-bar block h-full bg-[#C3A6FF]" style={{ animationDuration: `${eye.dwell}s` }} />
                            </span>
                          </>
                        )}
                      </div>
                    );
                  })()}
                {hud.radar && noticeShown("radar") && (
                  // Simpler (owner, 25 Dec 2026: "I don even know where to move too"): a big arrow, how far, and one tap
                  // that draws the road there, like any place picked in Directions
                  <div className={`${chip} pointer-events-auto flex-wrap bg-[#3B2F0A] text-paper ring-1 ring-gold`} aria-label="Radar">
                    <span className="text-gold">📡 Radar</span>
                    {(
                      [
                        ["relic", hud.radar.relic, "#F4B41A", "Nearest relic"],
                        ["key", hud.radar.key, "#3DD68C", "The key's chest"],
                      ] as const
                    ).map(([id, ptr, colour, label]) =>
                      ptr ? (
                        <button
                          key={id}
                          type="button"
                          onClick={() => {
                            if (ptr.lng == null || ptr.lat == null) return;
                            actions.current?.goTo({ name: label, detail: "Radar", lng: ptr.lng, lat: ptr.lat });
                          }}
                          className="flex items-center gap-1 rounded-full bg-ink/60 px-2 py-0.5 ring-1 ring-line active:scale-95"
                          aria-label={`${label}, ${distanceText(ptr.metres)}: take me there`}
                        >
                          <svg width="20" height="20" viewBox="0 0 24 24" fill={colour} aria-hidden="true" style={{ transform: `rotate(${ptr.bearing}deg)` }}>
                            <path d="M12 2l6 18-6-4-6 4z" />
                          </svg>
                          {id} {distanceText(ptr.metres)}
                          <span className="rounded-full px-1.5 text-[11px] font-extrabold text-ink" style={{ background: colour }}>
                            Take me there
                          </span>
                        </button>
                      ) : id === "relic" ? (
                        <span key={id} className="font-semibold text-paper/70">no relic within 3 km</span>
                      ) : null,
                    )}
                    <span className="font-semibold text-paper/70">
                      {Math.floor(hud.radar.secondsLeft / 60)}:{String(hud.radar.secondsLeft % 60).padStart(2, "0")}
                    </span>
                  </div>
                )}
                {hud.dome && (
                  <div
                    className={`${chip} bg-[#3A1E5C] ring-1 ring-[#C89BFF]`}
                    aria-label="Lockdown dome"
                    title={hud.dome.inside ? (hud.dome.mine ? "Your dome" : "Inside a dome") : "A dome nearby"}
                  >
                    <span aria-hidden="true">🔒</span>
                    Key {hud.dome.key} · {hud.dome.minutesLeft} min
                  </div>
                )}
                {hud.hunters > 0 && (
                  <div className={`${chip} bg-ink`} aria-label={hud.hunters > hud.huntersShown ? `${hud.hunters} other hunters nearby, the nearest ${hud.huntersShown} on the map` : `${hud.hunters} other hunters nearby`} title={hud.hunters > hud.huntersShown ? `Hunters nearby: the nearest ${hud.huntersShown} on the map, ${hud.hunters - hud.huntersShown} more around` : "Hunters nearby"} data-hunters={hud.hunters} data-hunters-shown={hud.huntersShown}>
                    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="#7FB2FF" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true">
                      <circle cx="9" cy="8" r="3.5" />
                      <path d="M3 20c0-3.3 2.7-6 6-6s6 2.7 6 6M16 4.5a3.5 3.5 0 0 1 0 7M21 20c0-2.6-1.6-4.8-4-5.6" />
                    </svg>
                    {hud.hunters > hud.huntersShown ? (
                      <>
                        {hud.huntersShown}
                        <span className="text-gold">+{hud.hunters - hud.huntersShown}</span>
                      </>
                    ) : (
                      hud.hunters
                    )}
                  </div>
                )}
              </div>
            )}

            {carpetFor && (
              <div className="pointer-events-auto flex w-full max-w-md flex-col gap-2 rounded-2xl bg-[#2A1747] p-3 text-paper ring-2 ring-[#9B5DE5]">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-extrabold">🧞 Where shall the Carpet of Kings fly you? Anywhere in the world.</span>
                  <button
                    type="button"
                    onClick={() => setCarpetFor(null)}
                    aria-label="Not now"
                    className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-ink/60"
                  >
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true">
                      <path d="M6 6l12 12M18 6L6 18" />
                    </svg>
                  </button>
                </div>
                <PlaceSearch
                  inline
                  near={() => actions.current?.where() ?? { lng: startAtLng, lat: startAtLat }}
                  onPick={(place) => {
                    const id = carpetFor;
                    setCarpetFor(null);
                    void actions.current?.useWonder(id, { lng: place.lng, lat: place.lat });
                  }}
                />
              </div>
            )}

            {searchOpen && !inside && (
              <SideDrawer id="directions" label="Get directions" title="Directions" onClose={() => setSearchOpen(false)}>
                <JournalBlock
                  playerId={playerId}
                  owned={journal}
                  coins={hud.coins}
                  onBuy={buyJournal}
                  onPick={(place) => {
                    addToJournal(playerId, place);
                    actions.current?.goTo(place);
                    setSearchOpen(false);
                  }}
                />
                <PlaceSearch
                  inline
                  autoFocus={!journal}
                  near={() => actions.current?.where() ?? { lng: startAtLng, lat: startAtLat }}
                  onPick={(place) => {
                    if (journal) addToJournal(playerId, place); // kept on this phone only (owner, 25 Dec 2026)
                    actions.current?.goTo(place);
                    setSearchOpen(false);
                  }}
                />
              </SideDrawer>
            )}
            {boardOpen && huntId && !inside && (
              <SideDrawer id="leaderboard" label="Leaderboard" title="🏆 Leaderboard" onClose={() => setBoardOpen(false)}>
                <BoardDrawer huntId={huntId} />
              </SideDrawer>
            )}

            {/* On a phone: the status cards as icons with a badge; tap one to open it (the cards below). */}
            {((phone && statusCards.length > 0) || noticesFolded.length > 0) && (
              <div className="flex flex-wrap items-center gap-1.5" aria-label="What's going on">
                {phone && statusCards.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    data-pill={c.id}
                    onClick={() => setCardChoice(openCard === c.id ? "none" : c.id)}
                    aria-expanded={openCard === c.id}
                    aria-label={`${c.label}${c.badge ? ` · ${c.badge}` : ""}`}
                    className={`pointer-events-auto flex min-h-9 items-center gap-1 rounded-full px-2.5 text-sm font-bold text-paper shadow-lg ${c.place ? "py-1 pl-3 pr-3.5" : ""} ${c.tone} ${
                      c.call ? "loota-lamp-glow ring-2 ring-gold" : ""
                    } ${openCard === c.id ? "outline outline-2 outline-offset-1 outline-paper/70" : ""}`}
                  >
                    <span className="flex items-center text-base leading-none" aria-hidden="true">
                      {c.icon}
                    </span>
                    {/* Where to, in small letters above the badge (owner, 29 Oct 2026: "travelling without showing the address one is going" makes no sense) */}
                    {c.place ? (
                      <span className="flex min-w-0 flex-col items-start leading-tight">
                        <span data-pill-place className="max-w-[11rem] truncate text-[10px] font-semibold text-paper/85">
                          {c.place}
                        </span>
                        {c.badge && <span className="text-xs tabular-nums">{c.badge}</span>}
                      </span>
                    ) : (
                      c.badge && <span className="text-xs tabular-nums">{c.badge}</span>
                    )}
                  </button>
                ))}
                {noticesFolded.map((n) => (
                  <button
                    key={n.id}
                    type="button"
                    data-notice-pill={n.id}
                    onClick={() => setNoticePick(n.id)}
                    aria-label={`${n.label}${n.badge ? ` · ${n.badge}` : ""}`}
                    className={`pointer-events-auto flex min-h-9 items-center gap-1 rounded-full px-2.5 text-sm font-bold text-paper shadow-lg ${n.tone}`}
                  >
                    <span className="flex items-center text-base leading-none" aria-hidden="true">
                      {n.icon}
                    </span>
                    {n.badge && <span className="text-xs tabular-nums">{n.badge}</span>}
                  </button>
                ))}
              </div>
            )}

            {/* A journey under way: which step, and the Board button at the stop. */}
            {hud.journey && !inside && !hud.ride && !hud.care && cardShown("journey") && (
              <div className="pointer-events-auto flex w-full max-w-md flex-col gap-2 rounded-2xl bg-[#14324A] p-3 text-paper ring-1 ring-[#5FA8E6]" role="status" aria-label="Your journey">
                <div className="flex items-center gap-2">
                  <span className="text-xl" aria-hidden="true">
                    🧭
                  </span>
                  <div className="flex min-w-0 flex-1 flex-col">
                    <span className="truncate text-sm font-extrabold">
                      Step {hud.journey.step} of {hud.journey.total} · to {hud.journey.place}
                    </span>
                    <span className="truncate text-xs text-paper/85">{hud.journey.text}</span>
                  </div>
                  <button type="button" aria-label="End the journey" onClick={() => actions.current?.endJourney()} className="flex size-8 shrink-0 items-center justify-center rounded-lg text-paper/70">
                    <CloseIcon />
                  </button>
                </div>
                {hud.journey.lost && (
                  <button type="button" onClick={() => actions.current?.journeyWay()} className="h-10 rounded-xl bg-gold px-3 text-sm font-bold text-ink">
                    🧭 Show the way
                  </button>
                )}
                {hud.journey.board && (
                  <button type="button" disabled={hud.busy} onClick={() => actions.current?.boardJourney()} className="h-10 rounded-xl bg-gold px-3 text-sm font-bold text-ink disabled:opacity-50">
                    {hud.journey.board}
                  </button>
                )}
              </div>
            )}

            {/* Directions: the next turn (taken by itself). */}
            {hud.guide && !inside && cardShown("guide") && (
              <div className="pointer-events-auto flex w-full max-w-md items-center gap-3 rounded-2xl bg-[#1E9E62] p-3 text-paper" role="status" aria-label="Directions">
                <svg width="30" height="30" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" className="shrink-0" style={{ transform: `rotate(${hud.guide.arrow}deg)` }}>
                  <path d="M12 2l7 9h-4.5v11h-5V11H5z" />
                </svg>
                <div className="flex min-w-0 flex-1 flex-col">
                  <span className="font-display text-base font-extrabold leading-tight">{hud.guide.step}</span>
                  <span className="truncate text-xs text-paper/80">{hud.guide.trip}</span>
                  {hud.guide.back && (
                    <button type="button" onClick={() => actions.current?.routeBack()} className="mt-1 self-start rounded-lg bg-paper px-2 py-1 text-xs font-bold text-ink">
                      ↩ Back to {hud.guide.back}
                    </button>
                  )}
                </div>
                <button type="button" onClick={() => actions.current?.endDirections()} className="shrink-0 rounded-lg bg-ink/30 px-2 py-1 text-xs font-bold">
                  End
                </button>
              </div>
            )}

            {/* The ambulance, the hospital, a mechanic on the way. */}
            {hud.care && cardShown("care") && (
              <div className="pointer-events-auto flex w-full max-w-md items-center gap-3 rounded-2xl bg-[#D62828] p-3 text-paper" role="status" aria-label="Being looked after">
                <span className="text-2xl" aria-hidden="true">
                  {hud.care.icon}
                </span>
                <div className="flex min-w-0 flex-1 flex-col">
                  <span className="font-display text-base font-extrabold leading-tight">{hud.care.title}</span>
                  <span className="truncate text-xs text-paper/85">{hud.care.status}</span>
                </div>
              </div>
            )}

            {/* A rental waiting at a bus stop, or a taxi on its way. */}
            {hud.pickup && !inside && !hud.ride && !hud.care && cardShown("pickup") && (
              <div className="pointer-events-auto flex w-full max-w-md flex-col gap-2 rounded-2xl bg-[#1E9E62] p-3 text-paper" role="status" aria-label="Your pickup">
                <div className="flex items-center gap-3">
                  <span className="text-2xl" aria-hidden="true">
                    {hud.pickup.icon}
                  </span>
                  <div className="flex min-w-0 flex-1 flex-col">
                    <span className="font-display text-base font-extrabold leading-tight">{hud.pickup.title}</span>
                    <span className="truncate text-xs text-paper/85">{hud.pickup.status}</span>
                  </div>
                  <button type="button" onClick={() => actions.current?.cancelPickup()} className="shrink-0 rounded-lg bg-ink/30 px-2 py-1 text-xs font-bold">
                    Cancel
                  </button>
                </div>
                {hud.pickup.action && (
                  <button
                    type="button"
                    disabled={hud.busy}
                    onClick={() => actions.current?.pickupAction()}
                    className="h-11 rounded-xl bg-gold px-3 text-sm font-bold text-ink disabled:opacity-50"
                  >
                    {hud.pickup.action}
                  </button>
                )}
              </div>
            )}

            {/* A warning: tired, fuel low, soft tyres, a worn engine; and the nearest place that helps. Tap for the whole story. */}
            {hud.advice && !inside && !hud.care && cardShown("advice") && (
              <div className="pointer-events-auto flex w-full max-w-md items-start gap-2 rounded-2xl bg-[#3B2F0A] p-2.5 text-sm text-paper ring-1 ring-gold" role="alert">
                <button type="button" onClick={() => setAdviceOpen((o) => !o)} aria-expanded={adviceOpen} className="flex min-w-0 flex-1 flex-col text-left">
                  <span className="font-bold text-gold">⚠ {hud.advice.title}</span>
                  {adviceOpen ? (
                    <span className="text-xs">{hud.advice.text}</span>
                  ) : (
                    hud.advice.where && <span className="truncate text-xs text-paper/80">{hud.advice.where}</span>
                  )}
                </button>
                {hud.advice.place && (
                  <button
                    type="button"
                    onClick={() => actions.current?.followAdvice()}
                    aria-label={`Directions to ${hud.advice.place.name}`}
                    title={`Directions to ${hud.advice.place.name}`}
                    className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-gold text-ink"
                  >
                    <DirectionsIcon />
                  </button>
                )}
                <button type="button" aria-label="Dismiss" onClick={() => actions.current?.dismissAdvice()} className="flex size-9 shrink-0 items-center justify-center rounded-lg text-paper/70">
                  <CloseIcon />
                </button>
              </div>
            )}

            {/* A relic in the bag that would help right here: one tap uses it. */}
            {hud.relicTip && !inside && !hud.care && cardShown("relic-tip") && (
              <div className="pointer-events-auto flex w-full max-w-md items-center gap-2 rounded-2xl bg-ink p-2.5 text-sm text-paper ring-1 ring-[#C3A6FF]" role="status" aria-label="Relic tip" data-relic-tip={hud.relicTip.relic}>
                <span className="flex size-10 shrink-0 items-center justify-center rounded-xl text-2xl" style={{ background: `${RELICS[hud.relicTip.relic].colour}33` }} aria-hidden="true">
                  {RELIC_ICON[hud.relicTip.relic]}
                </span>
                <span className="flex min-w-0 flex-1 flex-col">
                  <span className="font-bold text-[#C3A6FF]">{hud.relicTip.title}</span>
                  <span className="text-xs text-paper/85">{hud.relicTip.text}</span>
                </span>
                <button
                  type="button"
                  disabled={hud.busy}
                  onClick={() => actions.current?.takeRelicTip()}
                  aria-label={`Use your ${RELICS[hud.relicTip.relic].name}`}
                  className="h-10 shrink-0 rounded-xl bg-gold px-3 text-sm font-bold text-ink disabled:opacity-50"
                >
                  Use
                </button>
                <button type="button" aria-label="Not now" onClick={() => actions.current?.skipRelicTip()} className="flex size-9 shrink-0 items-center justify-center rounded-lg text-paper/70">
                  <CloseIcon />
                </button>
              </div>
            )}

            {/* Going nowhere: the offer to be put on a road that leads out. */}
            {hud.stuck && !inside && !hud.ride && cardShown("stuck") && (
              <div className="pointer-events-auto flex w-full max-w-md items-center gap-2 rounded-2xl bg-ink p-2.5 text-sm text-paper ring-1 ring-gold" role="alert" aria-label="Stuck">
                <span className="flex min-w-0 flex-1 flex-col">
                  <span className="font-bold text-gold">🧭 Going nowhere?</span>
                  <span className="text-xs text-paper/80">We&apos;ll put you on a road that leads out.</span>
                </span>
                <button type="button" onClick={() => actions.current?.getOut()} className="h-10 shrink-0 rounded-xl bg-gold px-3 text-sm font-bold text-ink">
                  Get me out
                </button>
                <button type="button" aria-label="Dismiss" onClick={() => actions.current?.notStuck()} className="flex size-9 shrink-0 items-center justify-center rounded-lg text-paper/70">
                  <CloseIcon />
                </button>
              </div>
            )}

            {/* On a bus, train or plane: where to, and when it leaves or arrives. */}
            {hud.ride && !inside && cardShown("ride") && (
              <div className="pointer-events-auto flex w-full max-w-md flex-wrap items-center gap-x-3 gap-y-2 rounded-2xl bg-[#2F6FEB] p-3 text-paper" role="status" aria-label="Your trip">
                <span className="text-2xl" aria-hidden="true">
                  {hud.ride.icon}
                </span>
                <div className="flex min-w-0 flex-1 flex-col">
                  <span className="font-display text-base font-extrabold leading-tight">{hud.ride.title}</span>
                  <span className="truncate text-xs text-paper/85">{hud.ride.status}</span>
                </div>
                {/* With a Fast Pass to offer, the buttons get a row of their own (the title and the wait stay readable). */}
                <div className={`flex shrink-0 gap-2 ${hud.ride.pass ? "w-full justify-end" : ""}`}>
                  {hud.ride.pass && (
                    <button
                      type="button"
                      onClick={() => actions.current?.fastPass()}
                      aria-label="Use a Fast Pass: skip the wait"
                      className="shrink-0 rounded-lg bg-[#C3A6FF] px-2 py-1 text-xs font-bold text-ink"
                    >
                      🎟️ Fast Pass
                    </button>
                  )}
                  {hud.ride.canCancel && (
                    <button type="button" onClick={() => actions.current?.cancelTrip()} className="shrink-0 rounded-lg bg-ink/30 px-2 py-1 text-xs font-bold">
                      Cancel
                    </button>
                  )}
                </div>
              </div>
            )}

            {helpOpen && !inside && (
              <SideDrawer id="help" label="How to play" onClose={() => setHelpOpen(false)}>
              <div className="flex flex-col gap-3 text-sm" role="note" aria-label="How to play">
                <div className="flex items-center justify-between">
                  <p className="font-display text-lg font-extrabold">How to play</p>
                  <button type="button" aria-label="Close" onClick={() => setHelpOpen(false)} className="flex size-8 items-center justify-center rounded-lg bg-ink-2 text-paper">
                    ✕
                  </button>
                </div>
                {/* Get help, first (owner, 23 Dec 2026): it goes to support@playloota.com */}
                <GetHelp inHunt={!!huntId} />
                <p className="text-xs font-bold uppercase tracking-wider text-gold">A hunt, step by step</p>
                <ol className="flex flex-col gap-2">
                  {(huntStory.story
                    ? [
                        ["📜", "Read the story", "The scroll (📜 on the right) tells the story. Each key's place is hidden in it, and each key you find opens the next chapter."],
                        ["🗺️", "Find the place, then go", "Search for it with Directions and travel there. The story also tempts you with near misses: stop at one and a trap springs."],
                      ]
                    : [
                        ["📜", "Name the place", "You have 15 seconds to type the place the riddle points to. Miss it and you wait a minute."],
                        ["🗺️", "Get there", "The way to your answer is drawn. Nobody knows if it's right until they arrive: the wrong place means a new 15 seconds."],
                      ]
                  ).concat([
                    ["🔥", "Follow the heat", "In the area the edges glow: Warm, Hot, then Burning as you close in. A metal detector (in your inventory, 300 coins) beeps faster and reaches farther."],
                    ["🗝️", "Open the chest", "Within 60 m of the key it rises out of the ground."],
                    ["🧩", "Beat the Key Trial", "A puzzle or quick questions against the clock. Fail and you're thrown 2 km away."],
                  ]).map(([icon, title, text], i) => (
                    <li key={title} className="flex gap-3 rounded-xl bg-ink-2 p-2.5">
                      <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-ink text-lg" aria-hidden="true">{icon}</span>
                      <span>
                        <b>
                          {i + 1}. {title}
                        </b>
                        <span className="block text-muted">{text}</span>
                      </span>
                    </li>
                  ))}
                </ol>
                {!huntStory.story && (
                  <p className="rounded-xl bg-[#3B1F4F] p-2.5">
                    🎭 <b>Beware the Masquerade:</b> a chest that rises where the heat isn&apos;t <b>Burning</b> is his trap.
                  </p>
                )}
                <p className="rounded-xl bg-[#0B1630] p-2.5 text-[#C9D6FF]">
                  🌙 <b>Hunting hours:</b> 9 am to 9 pm, Lagos time. From 9 pm the hunt rests and you roam freely; your keys and place are kept.
                </p>
                <p className="mt-1 text-xs font-bold uppercase tracking-wider text-gold">Moving</p>
                <MoveDemo />
                <p className="rounded-xl bg-[#1E9E62]/15 p-2.5">
                  🧭 <b>You choose, it goes.</b> Tap the map, or search a place, and the way is drawn: you go along it by yourself, at the pace of how you travel. <b>STOP</b> and <b>GO</b> pause it; it stops by itself where you need fuel, food or rest, and at a key&apos;s place (walk about there with the joystick). Keyboard: Space stops and goes, Shift sprints.
                </p>
                <p className="mt-1 text-xs font-bold uppercase tracking-wider text-gold">Your buttons</p>
                <ul className="flex flex-col gap-1.5">
                  <li className="flex items-center gap-2"><span className="text-paper"><DirectionsIcon /></span> Directions: search a place or tap the map</li>
                  <li className="flex items-center gap-2"><span className="text-paper"><VehicleIcon kind={hud.vehicle?.kind ?? null} /></span> Walk, or ride a bicycle, motorbike or car</li>
                  <li className="flex items-center gap-2"><span className="text-paper"><BusIcon /></span> Bus, train, plane or taxi (gold at a stop)</li>
                  <li className="flex items-center gap-2"><span className="text-gold"><LampIcon /></span> The lamp, in free roam: Detours and finds (it glows) and the Djinn (purple smoke); its arrow points the way. It rests while you race in a hunt</li>
                  <li className="flex items-center gap-2"><span className="text-[#C3A6FF]"><BagIcon /></span> Inventory: gear, papers, relics, Wonders</li>
                  <li className="flex items-center gap-2"><span className="text-[#2EC4B6]"><RadioIcon /></span> Radio: live stations from where you are (and Nigeria&apos;s) while you move</li>
                </ul>
                {/* What every relic and Wonder does (owner, 24 Dec 2026: "so users can be motivated to find one") */}
                <details className="rounded-xl border-[1.5px] border-[#C3A6FF]/50 p-2.5" data-help-relics="">
                  <summary className="cursor-pointer font-bold text-[#C3A6FF]">🎒 Relics and Wonders: what each one does</summary>
                  <div className="mt-2">
                    <ItemGuide />
                  </div>
                </details>
                <details className="rounded-xl bg-ink-2 p-2.5">
                  <summary className="cursor-pointer font-bold">Good to know</summary>
                  <div className="mt-2 flex flex-col gap-2 text-muted">
                    <p>
                      <b className="text-paper">Look around:</b> drag the map sideways to turn the view, up or down to tilt it.
                    </p>
                    <p>Things you can do where you stand (eat, rest, refuel, check in) appear as gold buttons above the street name.</p>
                    <p>
                      <b className="text-paper">Night and day</b> follow the real sun: at night taxis cost more and buses come less often.
                    </p>
                    <p>
                      <b className="text-paper">Traffic:</b> at rush hour main roads jam (red: standstill, orange: slow). Cars crawl, motorbikes weave
                      through; walkers and cyclists aren&apos;t held up.
                    </p>
                  </div>
                </details>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setSound(!sound);
                      setSoundState(!sound);
                    }}
                    aria-pressed={sound}
                    className="rounded-xl bg-ink-2 px-3 py-2 text-sm font-bold"
                  >
                    {sound ? "🔊 Sound: on" : "🔇 Sound: off"}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setHelpOpen(false);
                      setTourAgain(true);
                    }}
                    className="rounded-xl bg-ink-2 px-3 py-2 text-sm font-bold"
                  >
                    ▶ Show the welcome tour again
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setHelpOpen(false);
                      actions.current?.getOut();
                    }}
                    className="rounded-xl bg-ink-2 px-3 py-2 text-sm font-bold"
                  >
                    🧭 Stuck? Get me out
                  </button>
                </div>
                <button type="button" onClick={() => setHelpOpen(false)} className="h-11 rounded-xl bg-gold font-bold text-ink">
                  Got it
                </button>
              </div>
              </SideDrawer>
            )}

            {radioOpen && !inside && <RadioPanel onClose={() => setRadioOpen(false)} />}
            {clanOpen && clan && !inside && (
              <SideDrawer id="clan" label="Your clan" onClose={() => setClanOpen(false)} bare>
              <div className="flex min-h-0 flex-1 flex-col gap-3 p-4 text-paper">
                <div className="flex items-center justify-between">
                  <p className="font-display text-lg font-extrabold">{clan.crest} Clan chat</p>
                  <button type="button" aria-label="Close" onClick={() => setClanOpen(false)} className="flex size-9 items-center justify-center rounded-lg bg-ink-2 text-paper">
                    ✕
                  </button>
                </div>
                <ClanChat className="min-h-0 flex-1" />
              </div>
              </SideDrawer>
            )}
            {chatOpen && huntId && !inside && (
              <SideDrawer id="chat" label="Hunt chat" onClose={() => setChatOpen(false)} bare>
                <HuntChatPanel feed={huntChat.feed} onClose={() => setChatOpen(false)} refresh={huntChat.refresh} />
              </SideDrawer>
            )}
            <UpdateBanner />
            {penalty && <PenaltyCard penalty={penalty} onClose={() => setPenalty(null)} />}
            {hud.jail && <JailCard jail={hud.jail} coins={hud.coins} onBail={() => actions.current?.payBail()} />}
            {tracker && !showdown && noticeShown("tracker") && <TrackerCard holders={tracker.holders} until={tracker.until} mapBearing={mapBearing} chasing={chasing} onChase={sdApi.chase} onStop={sdApi.stopChase} />}
            {!showdown && challengeable.length > 0 && <ChallengeBar targets={challengeable} stake={50} busy={hud.busy} onChallenge={(id) => void sdApi.challenge(id)} />}
            {showdown && <ShowdownPanel view={showdown.view} skew={showdown.skew} api={sdApi} />}
            {mirrorView && <MirrorOverlays view={mirrorView} api={mirrorApi} look={look} />}
            {supplyDrop && !showdown && (
              <SupplyDrop
                key={supplyDrop.news.id}
                drop={supplyDrop.news}
                skew={supplyDrop.skew}
                api={dropApi}
                open={dropOpen && dropLive && !inside}
                onClose={() => setDropOpen(false)}
                playing={dropPlaying}
                onPlay={setDropPlaying}
                onHere={setDropHere}
              />
            )}
            {houseOpen && huntId && (
              <QuarterScene
                huntId={huntId}
                look={look}
                onClose={() => setHouseOpen(false)}
                onOpenChest={() => {
                  setHouseOpen(false);
                  openChest();
                }}
                onPenalty={(p) => {
                  setHouseOpen(false);
                  if (p.balance != null) setHud((h) => ({ ...h, coins: Number(p.balance) }));
                  if (p.moveTo) huntActions.current?.placeAt(p.moveTo.lng, p.moveTo.lat); // sent back: there, on the map too
                  setPenalty(p);
                }}
                onCoins={(balance) => setHud((h) => ({ ...h, coins: balance }))}
                onKey={(award) => {
                  // The key from a room of the treasure building: the city closes, and the hunt card has it as a Key Trial won.
                  setHouseOpen(false);
                  window.dispatchEvent(new CustomEvent("loota:room-key", { detail: award }));
                }}
                onRefused={(text) => {
                  // Not at the place any more (the server says so): closed, said, and the key check asked again.
                  setHouseOpen(false);
                  huntActions.current?.say(text, true);
                  actions.current?.recheckKey();
                }}
                onMoved={(at) => huntActions.current?.placeAt(at.lng, at.lat)}
                onScroll={huntStory.story ? () => setStoryOpen(true) : undefined}
                onBought={(tool) => {
                  // A detector bought in the key's world beeps on the map too
                  if (tool !== "detector") return;
                  setDetector(true);
                  detectorRef.current = true;
                }}
              />
            )}
            {djinnWorld && (
              <QuarterScene
                huntId=""
                look={look}
                onClose={() => setDjinnWorld(false)}
                onPenalty={(p) => {
                  setDjinnWorld(false);
                  if (p.balance != null) setHud((h) => ({ ...h, coins: Number(p.balance) }));
                  setPenalty(p);
                }}
                onCoins={(balance) => setHud((h) => ({ ...h, coins: balance }))}
                onRefused={(text) => {
                  setDjinnWorld(false);
                  huntActions.current?.say(text, true);
                }}
                onMoved={(at) => huntActions.current?.placeAt(at.lng, at.lat)}
                djinn={{
                  onVault: (r) => {
                    // The vault opened: the world closes and the map says right or wrong
                    setDjinnWorld(false);
                    void djinnActions?.state();
                    huntActions.current?.say(
                      r.outcome === "wonder"
                        ? `🧞 The Djinn bows: ${r.place ?? "this"} was the true place. The Djinn's Chest is yours: its coins are in your purse, its relics in your bag.`
                        : r.outcome === "empty"
                          ? `🧞 ${r.place ?? "This place"} was a false place: the vault was empty and the Djinn laughs. Your part in this Wager is over.`
                          : "🧞 The vault was already emptied: another hunter took the treasure first.",
                      true,
                    );
                  },
                }}
              />
            )}
            {storyOpen && huntId && huntStory.story && !inside && <StoryScroll huntId={huntId} story={huntStory.story} reload={huntStory.reload} onClose={() => {
              setStoryOpen(false);
              huntStory.seen();
            }} />}

            {/* The hunt (riddle, keys, Search here) */}
            {/* (Out of the way in a scene, but kept: its race news and timers carry on.) */}
            {!huntId && openHunt && !inviteOff && !inside && !touring && !helpOpen && noticeShown("invite") && <HuntInvite hunt={openHunt} onDismiss={() => setInviteOff(true)} />}
            {huntId && huntShown && (
              <div className={inside && inside !== "trial" ? "hidden" : "contents"}>
                <HuntPanel huntId={huntId} username={username} actions={huntActions} onHide={hideHunt} scene={inside === "trial"} keeper={trialKeeper} inArea={!!hud.heat} storyHunt={!!huntStory.story} />
              </div>
            )}
          </div>

          {/* Right: the tools, as icons. On a short screen (a phone held sideways: owner, 8 Nov 2026) in two columns of up
              to four, so none run off the bottom or sit behind the joystick; the lamp last, under the leaderboard in the far
              right column (owner, 8 Nov 2026: "the joystick blocks… putting it under the leadboard icon"). */}
          <nav className={`flex shrink-0 flex-col gap-2 [@media(max-height:500px)]:grid [@media(max-height:500px)]:grid-flow-col [@media(max-height:500px)]:grid-rows-4 ${inside ? "invisible" : ""}`} aria-label="Tools">
            {/* Help, at the top of the tools (owner, 26 Oct 2026: the inventory takes the end of the top bar) */}
            <button
              type="button"
              aria-label="Help"
              title="Help"
              aria-expanded={helpOpen}
              onClick={() => pickTool(helpOpen, () => setHelpOpen(true))}
              className={`${tool} text-lg font-extrabold ${helpOpen ? "bg-gold text-ink" : "bg-ink"}`}
            >
              ?
            </button>
            <button
              type="button"
              data-tool="directions"
              aria-label="Get directions"
              title="Directions"
              aria-expanded={searchOpen}
              onClick={() => pickTool(searchOpen, () => setSearchOpen(true))}
              className={`${tool} ${searchOpen ? "bg-gold text-ink" : "bg-ink text-paper"}`}
            >
              <DirectionsIcon />
            </button>
            <button
              type="button"
              data-tool="travel"
              aria-label={hud.vehicle ? `Travelling by ${VEHICLES[hud.vehicle.kind].name.toLowerCase()}: change` : "Walking: get a vehicle"}
              title={hud.vehicle ? VEHICLES[hud.vehicle.kind].name : "Walking · Vehicles"}
              aria-expanded={!!garage}
              onClick={() => pickTool(!!garage, () => setGarage(actions.current?.vehicles() ?? []))}
              // Lit for walking as for riding: it shows how you travel now (owner, 24 Dec 2026: "if somebody is walking,
              // walking icon should be highlighted"); open, a ring
              className={`${tool} bg-gold text-ink ${garage ? "ring-2 ring-paper" : ""}`}
            >
              <VehicleIcon kind={hud.vehicle?.kind ?? null} />
            </button>
            <button
              type="button"
              data-tool="transit"
              aria-label={hud.stopHere?.label ?? "Bus, train, plane or taxi"}
              title={hud.stopHere?.label ?? "Bus · Train · Plane · Taxi"}
              disabled={!!hud.ride}
              aria-expanded={transitOpen}
              onClick={() => pickTool(transitOpen, () => setTransitOpen(true))}
              className={`${tool} relative disabled:opacity-50 ${hud.stopHere ? "bg-gold text-ink" : "bg-ink text-paper"}`}
            >
              <BusIcon />
              {hud.stopHere && <span className={`${badge} bg-ink text-paper`} aria-hidden="true">{hud.stopHere.icon}</span>}
            </button>
            {!hud.lamp.off && <button
              type="button"
              data-tool="lamp"
              aria-label={`The lamp${hud.lamp.has ? (hud.lamp.unseen ? ": something new" : ": something waiting") : ""}`}
              title="The lamp"
              aria-expanded={!!lampOpen || !!djinnOpen}
              onClick={() => pickTool(!!lampOpen || !!djinnOpen, () => (hud.djinn?.fresh ? setDjinnOpen({ chamber: null }) : setLampOpen({ quiz: null })))}
              className={`${tool} relative [@media(max-height:500px)]:order-last ${
                hud.djinn && ["summoned", "gate", "seals"].includes(hud.djinn.stage)
                  ? "loota-lamp-djinn bg-[#5B2A9E] text-paper"
                  : hud.lamp.unseen
                    ? "loota-lamp-glow bg-gold text-ink"
                    : hud.lamp.has
                      ? "bg-ink text-gold"
                      : "bg-ink text-paper/60"
              }`}
            >
              <LampIcon />
              {hud.lamp.has && <span className={`absolute -right-1 -top-1 size-3 rounded-full ring-2 ring-ink ${hud.lamp.unseen ? "bg-ink" : "bg-gold"}`} aria-hidden="true" />}
              {/* Which way it points, and how far (owner, 8 Nov 2026: "it points to stuff user can do") */}
              {hud.lamp.point && (
                <span data-lamp-point={hud.lamp.point.deg} className="pointer-events-none absolute -bottom-1.5 -left-1.5 flex items-center gap-0.5 rounded-full bg-ink py-0.5 pl-0.5 pr-1 text-[9px] font-bold leading-none text-gold ring-1 ring-gold/60" aria-hidden="true">
                  <svg width="10" height="10" viewBox="0 0 10 10" style={{ transform: `rotate(${hud.lamp.point.deg}deg)` }}>
                    <path d="M5 0.5 L8.8 9 L5 7 L1.2 9 Z" fill="currentColor" />
                  </svg>
                  {hud.lamp.point.metres >= 10_000 ? `${Math.round(hud.lamp.point.metres / 1000)}k` : hud.lamp.point.metres >= 1000 ? `${(hud.lamp.point.metres / 1000).toFixed(1)}k` : `${hud.lamp.point.metres}m`}
                </span>
              )}
            </button>}
            {/* Loota Radio (owner, 27 Oct 2026: "so users can listen as they move so it is not just boring") */}
            <button
              type="button"
              data-tool="radio"
              aria-label={radio.status === "off" ? "Radio" : "Radio: playing"}
              title="Radio"
              aria-expanded={radioOpen}
              onClick={() => pickTool(radioOpen, () => setRadioOpen(true))}
              className={`${tool} relative ${radioOpen ? "bg-gold text-ink" : radio.status === "off" ? "bg-ink text-paper" : "bg-ink text-[#2EC4B6]"}`}
            >
              <RadioIcon />
              {radio.status !== "off" && <span className="absolute -right-1 -top-1 size-3 animate-pulse rounded-full bg-[#2EC4B6] ring-2 ring-ink" aria-hidden="true" />}
            </button>
            {clan && (
              <button
                type="button"
                data-tool="clan"
                aria-label="Clan chat"
                title="Clan chat"
                aria-expanded={clanOpen}
                onClick={() => pickTool(clanOpen, () => setClanOpen(true))}
                className={`${tool} text-xl ${clanOpen ? "bg-gold text-ink" : "bg-ink"}`}
                style={clanOpen ? undefined : { boxShadow: `inset 0 0 0 2px ${clan.colour}` }}
              >
                <span aria-hidden="true">{clan.crest}</span>
              </button>
            )}
            {huntId && (
              <button
                type="button"
                data-tool="chat"
                aria-label={`Hunt chat${huntChat.unread ? `: ${huntChat.unread} new` : ""}`}
                title="Hunt chat"
                aria-expanded={chatOpen}
                onClick={() => pickTool(chatOpen, () => setChatOpen(true))}
                className={`${tool} relative text-xl ${chatOpen ? "bg-gold text-ink" : "bg-ink"}`}
              >
                <span aria-hidden="true">💬</span>
                {huntChat.unread > 0 && (
                  <span className="absolute -right-1.5 -top-1.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-gold px-1 text-[10px] font-extrabold leading-none text-ink ring-2 ring-ink" aria-hidden="true" data-chat-unread={huntChat.unread}>
                    {huntChat.unread > 9 ? "9+" : huntChat.unread}
                  </span>
                )}
              </button>
            )}
            {huntId && huntStory.story && (
              <button
                type="button"
                data-tool="story"
                aria-label={`The story${huntStory.unseen ? ": not read yet" : ""}`}
                title="The story"
                aria-expanded={storyOpen}
                onClick={() => {
                  pickTool(storyOpen, () => setStoryOpen(true));
                  if (huntStory.story?.chapters.length) huntStory.seen();
                }}
                className={`${tool} relative ${storyOpen ? "bg-gold text-ink" : huntStory.unseen ? "loota-lamp-glow bg-ink text-gold" : "bg-ink text-paper"}`}
              >
                <ScrollIcon />
                {huntStory.unseen && <span className="absolute -right-1 -top-1 size-3 rounded-full bg-gold ring-2 ring-ink" aria-hidden="true" />}
              </button>
            )}
            {dropLive && !showdown && (
              <button
                type="button"
                data-tool="drop"
                aria-label={`Supply drop: race there and crack it${supplyDrop && dropClock + supplyDrop.skew < Date.parse(supplyDrop.news.landsAt) ? " (still falling)" : ""}`}
                title="Supply drop"
                aria-expanded={dropOpen}
                onClick={() => pickTool(dropOpen, () => setDropOpen(true))}
                className={`${tool} relative text-xl ${dropOpen ? "bg-gold text-ink" : "loota-lamp-glow bg-ink text-gold"}`}
              >
                <span aria-hidden="true">📦</span>
                {!dropOpen && <span className="absolute -right-1 -top-1 size-3 rounded-full bg-gold ring-2 ring-ink" aria-hidden="true" />}
                {/* Its clock on the icon's base (owner, 21 Dec 2026): blue while it falls, gold once landed, red in the last minute.
                    One clock, to when it's gone, from the moment it drops (owner, 21 Dec 2026: it showed the fall's seconds, then
                    jumped to the time left); the drawer still says when it lands. */}
                {supplyDrop && (() => {
                  const at = dropClock + supplyDrop.skew;
                  const lands = Date.parse(supplyDrop.news.landsAt);
                  const falling = at < lands;
                  const s = Math.max(0, Math.ceil((Date.parse(supplyDrop.news.endsAt) - at) / 1000));
                  return (
                    <span
                      className={`absolute -bottom-1.5 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full px-1.5 font-sans text-[10px] font-extrabold leading-4 tabular-nums ring-2 ring-ink ${falling ? "bg-[#7FD1FF] text-ink" : s <= 60 ? "bg-danger text-white" : "bg-gold text-ink"}`}
                      data-drop-timer={falling ? "falling" : "open"}
                    >
                      {Math.floor(s / 60)}:{String(s % 60).padStart(2, "0")}
                    </span>
                  );
                })()}
              </button>
            )}
            {huntId && (
              <button
                type="button"
                data-tool="leaderboard"
                aria-label={`Leaderboard${huntHud?.rank != null ? `: you're ${ordinal(huntHud.rank)}` : ""}${boardLit ? ": a key was just taken" : ""}`}
                title="Leaderboard"
                aria-expanded={boardOpen}
                onClick={() => pickTool(boardOpen, openBoard)}
                className={`${tool} relative ${boardLit ? "loota-lamp-glow bg-gold text-ink" : "bg-ink text-paper"}`}
              >
                <TrophyIcon />
                {boardLit && <span className="absolute -right-1 -top-1 size-3 rounded-full bg-ink ring-2 ring-ink" aria-hidden="true" />}
                {/* Your place in the race (owner, 21 Dec 2026: "a badge of the position on the leaderboard icon") */}
                {huntHud?.rank != null && (
                  <span className={`absolute -bottom-1.5 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full px-1.5 text-[10px] font-extrabold leading-4 ring-2 ring-ink ${boardLit ? "bg-paper text-ink" : "bg-gold text-ink"}`} aria-hidden="true" data-rank={huntHud.rank}>
                    {ordinal(huntHud.rank)}
                  </span>
                )}
              </button>
            )}
          </nav>
        </div>
      </div>

      {hud.street && !inside && !(handheld && hinting) && (
        <div
          className={`pointer-events-none absolute bottom-[112px] left-1/2 flex max-w-[calc(100%-200px)] -translate-x-1/2 items-center gap-1.5 px-4 sm:bottom-[100px] rounded-full bg-paper py-1.5 text-sm font-bold text-ink shadow sm:max-w-md [@media(max-height:500px)]:bottom-3! [@media(max-height:500px)]:max-w-[calc(100%-400px)]!`}
          style={{ marginBottom: "env(safe-area-inset-bottom)" }}
          aria-label={`You're on ${hud.street}`}
        >
          <svg width="14" height="14" viewBox="0 0 24 24" fill="#2F6FEB" aria-hidden="true">
            <path d="M12 2a7 7 0 0 0-7 7c0 5 7 13 7 13s7-8 7-13a7 7 0 0 0-7-7zm0 9.5A2.5 2.5 0 1 1 12 6.5a2.5 2.5 0 0 1 0 5z" />
          </svg>
          <span className="truncate">{hud.street}</span>
        </div>
      )}

      <p
        ref={hintRef}
        role="status"
        className={`absolute z-20 ${
          phoneRow
            ? "bottom-[120px] left-3 right-3 sm:bottom-[100px]" // in the street's place (the bottom row is full)
            : `bottom-9 left-3 ${hud.ride || hud.care || !hud.drive.has ? "right-3" : canSprint(hud.mode) ? "right-[176px]" : "right-[96px]"}` // clear of STOP (and SPRINT)
        } rounded-2xl bg-ink px-4 py-3 text-sm max-sm:px-3 max-sm:py-2 max-sm:text-xs [@media(max-height:500px)]:text-xs sm:left-1/2 sm:right-auto sm:w-[min(520px,calc(100%-24px))] sm:-translate-x-1/2 sm:text-center [@media(max-height:500px)]:bottom-3! [@media(max-height:500px)]:left-[72px]! [@media(max-height:500px)]:w-auto! [@media(max-height:500px)]:translate-x-0! ${
          // sideways on a phone: between the compass and STOP / SPRINT, never over them (owner, 21 Dec 2026: "the stop button is partially cut off")
          hud.ride || hud.care || !hud.drive.has ? "[@media(max-height:500px)]:right-[72px]!" : canSprint(hud.mode) ? "[@media(max-height:500px)]:right-[240px]!" : "[@media(max-height:500px)]:right-[156px]!"
        } [@media(max-height:500px)]:py-2! ${
          hud.alert ? "ring-2 ring-gold" : ""
        } ${hinting && !inside ? "" : "invisible"}`}
        style={{ marginBottom: "env(safe-area-inset-bottom)" }}
      >
        {hud.hint}
      </p>

      {/* News: the hunt's, and everyone's finds and lamp prizes. */}
      <NewsToasts hidden={!!inside && inside !== "trial"} />

      {/* The bus rush: quick questions over the map while the crowd pushes for the door. */}
      {hud.rush && (
        <div
          className="pointer-events-auto absolute inset-x-3 bottom-24 z-10 mx-auto flex max-w-md flex-col gap-2 rounded-2xl bg-ink/90 p-3 text-paper shadow-xl ring-2 ring-gold"
          style={{ marginBottom: "env(safe-area-inset-bottom)" }}
          role="group"
          aria-label="Bus rush"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="font-display text-sm font-extrabold text-gold">
              🚌 {hud.rush.outcome ? (hud.rush.outcome.boarded ? "You're on!" : "Bus full!") : "RUSH! Push through the crowd"}
            </span>
            <span className="flex gap-1" aria-label="Your answers">
              {Array.from({ length: hud.rush.total }, (_, i) => {
                const m = hud.rush!.marks[i];
                return (
                  <span
                    key={i}
                    className={`flex size-5 items-center justify-center rounded-full text-[11px] font-bold ${
                      m === "right" ? "bg-[#1E9E62]" : m === "wrong" || m === "late" ? "bg-danger" : m === "done" ? "bg-paper/50" : i === hud.rush!.index ? "bg-gold text-ink" : "bg-paper/15"
                    }`}
                  >
                    {m === "right" ? "✓" : m === "wrong" ? "✗" : m === "late" ? "…" : ""}
                  </span>
                );
              })}
            </span>
          </div>
          {hud.rush.outcome ? (
            <p className="text-sm font-semibold">
              {hud.rush.outcome.boarded
                ? `You squeezed in! ${hud.rush.outcome.score} of ${hud.rush.outcome.of} right.`
                : `The bus filled up before you reached the door (${hud.rush.outcome.score} of ${hud.rush.outcome.of}). Next bus in ${Math.floor((hud.rush.outcome.next ?? 0) / 60)}:${String((hud.rush.outcome.next ?? 0) % 60).padStart(2, "0")}.`}
            </p>
          ) : (
            <>
              <div className="h-1.5 overflow-hidden rounded-full bg-paper/15">
                <div className="h-full rounded-full bg-gold transition-[width] duration-100" style={{ width: `${(100 * hud.rush.left) / hud.rush.per}%` }} />
              </div>
              <p className="text-center font-display text-2xl font-extrabold">{hud.rush.q}</p>
              <div className="grid grid-cols-3 gap-2">
                {hud.rush.choices.map((c, i) => (
                  <button
                    key={`${hud.rush!.index}-${i}`}
                    type="button"
                    disabled={hud.rush!.index >= hud.rush!.total}
                    onClick={() => actions.current?.rushAnswer(i)}
                    className="h-12 rounded-xl bg-gold font-display text-xl font-extrabold text-ink active:scale-95 disabled:opacity-50"
                  >
                    {c}
                  </button>
                ))}
              </div>
            </>
          )}
        </div>
      )}

      {/* Rain from a Rain Charm: falling streaks over the map, a little darker. */}
      {(hud.rain || hud.weather?.kind === "rain" || hud.weather?.kind === "storm") && (
        <div
          className={`loota-rain pointer-events-none absolute inset-0 ${hud.rain?.storm || hud.weather?.kind === "storm" ? "loota-storm" : hud.weather?.heavy ? "loota-rain-heavy" : ""}`}
          aria-hidden="true"
        />
      )}
      {hud.weather?.kind === "fog" && <div className="loota-fog pointer-events-none absolute inset-0" aria-hidden="true" />}
      {hud.weather?.kind === "cloudy" && <div className="loota-cloud pointer-events-none absolute inset-0" aria-hidden="true" />}
      {hud.weather?.kind === "snow" && <div className="loota-snow pointer-events-none absolute inset-0" aria-hidden="true" />}

      {bagOpen && (
        <BagPanel
          detector={detector}
          onBuyDetector={buyDetector}
          journal={journal}
          onBuyJournal={buyJournal}
          leads={hud.leads}
          owned={bagOwned}
          keg={hud.keg}
          tyreKits={hud.tyreKits}
          onUseItem={(item) => actions.current?.useItem(item) ?? Promise.resolve("The map isn't ready yet.")}
          coins={hud.coins}
          onAddon={async (kind, id) => {
            await actions.current?.buyAddon(kind, id);
            setBagOwned(actions.current?.vehicles() ?? []);
          }}
          at={hud.atShops}
          onFind={(where) => {
            actions.current?.findShop(where);
            setBagOpen(false);
          }}
          onUse={(id) => actions.current?.useRelic(id) ?? Promise.resolve("The map isn't ready yet.")}
          onWonder={async (id, wonder) => {
            if (wonder === "carpet_of_kings") {
              setBagOpen(false);
              setCarpetFor(id);
              return null;
            }
            const r = await actions.current?.useWonder(id);
            if (!r) return "The map isn't ready yet.";
            if (!r.ok) return r.text; // refused: the bag stays open with why
            // It worked: the bag closes so the Wonder is seen at work (owner, 23 Dec 2026); its banner says what it did
            setBagOpen(false);
            return null;
          }}
          onClose={() => {
            setBagOpen(false);
            actions.current?.recount();
          }}
        />
      )}
      {garage && (
        <VehiclePanel
          owned={garage}
          riding={hud.vehicle ? { kind: hud.vehicle.kind, source: hud.vehicle.source } : null}
          coins={hud.coins}
          busy={hud.busy}
          onRide={(kind, how) => {
            actions.current?.ride(kind, how);
            setGarage(null);
          }}
          onAddon={(kind, id) => {
            void actions.current?.buyAddon(kind, id).then(() => setGarage(actions.current?.vehicles() ?? []));
          }}
          at={hud.atShops}
          onFind={(where) => {
            actions.current?.findShop(where);
            setGarage(null);
          }}
          onGetOff={() => {
            actions.current?.getOff();
            setGarage(null);
          }}
          onMechanic={() => {
            actions.current?.act("mechanic");
            setGarage(null);
          }}
          onRepairShop={(kind) => {
            actions.current?.findRepairShop(kind);
            setGarage(null);
          }}
          onWayTo={(kind) => {
            actions.current?.wayToParked(kind);
            setGarage(null);
          }}
          onRecover={(kind) => {
            void actions.current?.recover(kind).then(() => setGarage(actions.current?.vehicles() ?? []));
          }}
          onTaxi={() => {
            setGarage(null);
            setTransitOpen(true);
          }}
          onClose={() => setGarage(null)}
        />
      )}

      {journeyPlan && (
        <JourneyPanel
          place={journeyPlan.place}
          options={journeyPlan.options}
          message={journeyPlan.message}
          onChoose={(j) => actions.current?.chooseJourney(j)}
          onRoadOnly={() => actions.current?.roadOnly(journeyPlan.place)}
          onClose={() => setJourneyPlan(null)}
        />
      )}

      {roadEvent && roadActions && (
        <RoadEventScene
          event={roadEvent}
          you={JSON.parse(lookKey) as AvatarLook}
          vehicle={hud.vehicle?.kind ?? null}
          actions={roadActions}
          world={inside === "road"}
          onClose={() => {
            if (inside === "road") return actions.current?.leaveShop();
            roadActions.close();
            setRoadEvent(null);
          }}
        />
      )}
      {rentOpen && rentalActions && (
        <RentalScene
          offer={rentOpen}
          you={JSON.parse(lookKey) as AvatarLook}
          actions={rentalActions}
          world={inside === "hire"}
          onMoment={onMoment}
          onClose={() => (inside === "hire" ? actions.current?.leaveShop() : setRentOpen(null))}
        />
      )}
      {fuelOpen && fuelActions && (
        <FuelScene
          offer={fuelOpen}
          you={JSON.parse(lookKey) as AvatarLook}
          actions={fuelActions}
          world={inside === "fuel"}
          onMoment={onMoment}
          onClose={() => (inside === "fuel" ? actions.current?.leaveShop() : setFuelOpen(null))}
        />
      )}
      {mealOpen && mealActions && (
        <MealScene
          offer={mealOpen}
          you={JSON.parse(lookKey) as AvatarLook}
          actions={mealActions}
          world={inside === "meal"}
          onMoment={onMoment}
          onClose={() => (inside === "meal" ? actions.current?.leaveShop() : setMealOpen(null))}
        />
      )}
      {coinShop && (
        <CoinShop
          coins={hud.coins}
          notice={coinShop.notice}
          onPaid={(balance) => setHud((h) => ({ ...h, coins: balance }))}
          onClose={() => setCoinShop(null)}
        />
      )}
      {serviceOpen && serviceActions && (
        <ServiceScene
          offer={serviceOpen}
          you={JSON.parse(lookKey) as AvatarLook}
          actions={serviceActions}
          world={inside === "service"}
          onMoment={onMoment}
          onClose={() => (inside === "service" ? actions.current?.leaveShop() : setServiceOpen(null))}
        />
      )}
      {flatOpen && flatActions && (
        <FlatScene
          offer={flatOpen}
          you={JSON.parse(lookKey) as AvatarLook}
          actions={flatActions}
          world={inside === "flat"}
          onMoment={onMoment}
          onClose={() => (inside === "flat" ? actions.current?.leaveShop() : setFlatOpen(null))}
        />
      )}
      {/* The lounge once checked in and through (not while still at the desk) */}
      {hud.lounge && loungeHiddenFor !== hud.lounge.id && !ticketOpen && (
        <LoungeScene view={hud.lounge} you={JSON.parse(lookKey) as AvatarLook} onHide={() => setLoungeHiddenFor(hud.lounge?.id ?? null)} />
      )}
      {pourOpen && pourActions && (
        <PourScene
          offer={pourOpen}
          you={JSON.parse(lookKey) as AvatarLook}
          actions={pourActions}
          onClose={() => {
            setPourOpen(null);
            actions.current?.endHold();
          }}
        />
      )}
      {pumpOpen && pumpActions && (
        <PumpScene
          offer={pumpOpen}
          you={JSON.parse(lookKey) as AvatarLook}
          actions={pumpActions}
          world={inside === "pump"}
          onMoment={onMoment}
          onClose={() => (inside === "pump" ? actions.current?.leaveShop() : setPumpOpen(null))}
        />
      )}
      {quizOpen && (
        <QuizScene
          offer={quizOpen.offer}
          you={JSON.parse(lookKey) as AvatarLook}
          actions={quizOpen.actions}
          world={inside === "quiz"}
          onMoment={onMoment}
          onClose={() => (inside === "quiz" ? actions.current?.leaveShop() : setQuizOpen(null))}
        />
      )}
      {ticketOpen && ticketActions && (
        <TicketScene
          offer={ticketOpen}
          you={JSON.parse(lookKey) as AvatarLook}
          actions={ticketActions}
          world={inside === "ticket"}
          onMoment={onMoment}
          onClose={() => (inside === "ticket" ? actions.current?.leaveShop() : setTicketOpen(null))}
        />
      )}
      {treatment && !discharge && <TreatmentScene treatment={treatment} you={JSON.parse(lookKey) as AvatarLook} />}
      {discharge && (
        <NurseScene
          discharge={discharge}
          you={JSON.parse(lookKey) as AvatarLook}
          world={inside === "ward" || inside === "roadside"}
          onClose={() => (inside === "ward" || inside === "roadside" ? actions.current?.leaveShop() : setDischarge(null))}
        />
      )}
      {repairOpen && repairActions && (
        <RepairScene
          job={repairOpen}
          you={JSON.parse(lookKey) as AvatarLook}
          actions={repairActions}
          world={inside === "repair"}
          onClose={() => (inside === "repair" ? actions.current?.leaveShop() : setRepairOpen(null))}
        />
      )}
      {lampOpen && lampActions && (
        <LampPanel
          actions={lampActions}
          quiz={lampOpen.quiz}
          djinn={hud.djinn}
          onDjinn={() => {
            setLampOpen(null);
            setDjinnOpen({ chamber: null });
          }}
          onClose={() => setLampOpen(null)}
        />
      )}

      {djinnOpen && djinnActions && (
        <DjinnPanel
          actions={djinnActions}
          chamber={djinnOpen.chamber}
          world={inside === "vault"}
          onMoment={onMoment}
          onClose={() => (inside === "vault" ? actions.current?.leaveShop() : setDjinnOpen(null))}
        />
      )}

      {/* Carried off by the Djinn's whirlwind; a trap springing. */}
      {whirlwind && (
        <div className="loota-whirlwind-screen pointer-events-none absolute inset-0 z-30 flex items-center justify-center" aria-hidden="true">
          <span className="text-7xl">🌪</span>
        </div>
      )}
      {trapFlash && <div className="loota-trap-flash pointer-events-none absolute inset-0 z-20" aria-hidden="true" />}
      {hud.chase && (
        <>
          <div className="loota-police pointer-events-none absolute inset-0 z-10" aria-hidden="true" />
          <div className="pointer-events-none absolute inset-x-0 top-[124px] z-20 flex justify-center px-3" role="status" aria-label="Police chase" data-chase={hud.chase.status} data-stars={hud.chase.stars}>
            <div className="flex max-w-sm flex-col items-center gap-1.5 rounded-2xl bg-ink/95 px-4 py-2 text-paper shadow-xl ring-2 ring-[#3D7BFF]">
              <p className="flex items-center gap-2 text-sm font-extrabold">
                <span className="tracking-widest text-[#FF4D4D]" aria-label={`Wanted: ${hud.chase.stars} of 3 stars`}>
                  {"★".repeat(hud.chase.stars)}
                  <span className="text-paper/25">{"★".repeat(3 - hud.chase.stars)}</span>
                </span>
                {hud.chase.status === "hiding"
                  ? `🫥 Hiding in ${hud.chase.hiding}`
                  : hud.chase.status === "seen"
                    ? `🚨 ${hud.chase.chaser === "officer" ? "Officer" : "Police"} ${hud.chase.gap} m away: they can see you`
                    : "👀 Out of their sight"}
              </p>
              {hud.chase.search !== null && (
                <p className="text-xs font-bold text-gold" data-chase-search={hud.chase.search}>
                  They give up searching in {hud.chase.search}s{hud.chase.status === "hiding" ? " (faster while you hide)" : ""}
                </p>
              )}
              {hud.chase.hideAt && (
                <button type="button" onClick={() => actions.current?.chaseHide()} className="pointer-events-auto h-10 rounded-xl bg-gold px-4 text-sm font-extrabold text-ink active:scale-95" data-chase-hide>
                  🫥 Hide in {hud.chase.hideAt}
                </button>
              )}
              {!hud.chase.hideAt && hud.chase.hideNear && (
                <button type="button" onClick={() => actions.current?.chaseToHide()} className="pointer-events-auto h-9 rounded-xl bg-ink-2 px-3 text-xs font-bold text-paper ring-1 ring-line active:scale-95" data-chase-to-hide>
                  🫥 Hide at {hud.chase.hideNear.name} · {hud.chase.hideNear.metres} m
                </button>
              )}
            </div>
          </div>
        </>
      )}
      {trapStory && (
        <StoryScene
          lines={trapStory.lines}
          mood="sly"
          onDone={() => {
            actions.current?.dizzy(trapStory.dizzyS);
            setTrapStory(null);
          }}
        />
      )}
      {dizzyUntil && !trapStory && (
        <div className="loota-dizzy pointer-events-none absolute inset-x-0 top-24 z-20 flex justify-center" aria-label="Dizzy" role="status">
          <span className="rounded-full bg-[#9B5DE5] px-4 py-1.5 font-display text-base font-extrabold text-paper shadow-lg">😵 Dizzy! The world is spinning…</span>
        </div>
      )}

      {/* The metal detector: the edges glow and pulse faster as the key gets closer. */}
      {hud.heat && !hud.heat.exact && (
        <div
          className="loota-heat pointer-events-none absolute inset-0"
          style={{ opacity: 0.12 + 0.6 * hud.heat.level, animationDuration: `${(1.6 - 1.25 * hud.heat.level).toFixed(2)}s` }}
          aria-hidden="true"
        />
      )}
      {keyFly && (
        <span key={keyFly} className="loota-key-fly pointer-events-none fixed z-40 text-6xl" aria-hidden="true">
          🗝
        </span>
      )}

      {/* The Djinn's Wonders: news of every use, and what they do to you. */}
      {hud.wonders.sand && <div className="loota-sand pointer-events-none absolute inset-0" aria-hidden="true" />}
      {hud.wonders.frozen && <div className="loota-frost pointer-events-none absolute inset-0" aria-hidden="true" />}
      {wonderBanner?.flash && <div key={`flash-${wonderBanner.n}`} className="loota-cataclysm-flash pointer-events-none absolute inset-0 z-30" aria-hidden="true" />}
      {touring && <WelcomeTour username={username} coins={hud.coins} openHunt={huntId ? null : openHunt} onDone={endTour} />}
      {strikeFx && (
        <div key={strikeFx.n} className="pointer-events-none absolute inset-0 z-30 overflow-hidden" aria-hidden="true" data-strike>
          <div className="loota-strike-flash absolute inset-0" />
          <svg className="loota-strike-bolt absolute left-1/2 top-0 h-[62%] -translate-x-1/2" viewBox="0 0 100 300" fill="none">
            <path d="M62 0 L28 128 L54 128 L22 300 L84 104 L56 104 L80 0 Z" fill="#FFF6B0" stroke="#F4B41A" strokeWidth="4" strokeLinejoin="round" />
          </svg>
          <span className="loota-strike-item absolute left-1/2 top-1/2 text-7xl">{strikeFx.icon}</span>
        </div>
      )}
      {wonderBanner && (
        <div
          key={wonderBanner.n}
          role="alert"
          className={`loota-wonder-banner pointer-events-none absolute inset-x-3 top-20 z-30 mx-auto flex max-w-md items-center gap-3 rounded-2xl bg-[#2A1747] p-4 text-paper ring-2 ${
            wonderBanner.hit ? "ring-danger" : "ring-[#9B5DE5]"
          }`}
        >
          <span className="text-4xl" aria-hidden="true">
            {wonderBanner.icon}
          </span>
          <p className="text-sm font-bold">{wonderBanner.text}</p>
        </div>
      )}

      {transitOpen && transitActions && (
        <TransitPanel actions={transitActions} coins={hud.coins} onClose={() => setTransitOpen(false)} />
      )}

      {/* What can be done right here: check in, eat, rest, refuel, kegs, tyres, repairs; and the siege at a dome's edge. */}
      {!inside && ((supplyDrop && dropHere && dropLive && !dropPlaying && !showdown) || hud.dome?.siege || hud.actions.length > 0 || hud.detourHere || hud.djinnHere || (hud.impounded.length > 0 && !hud.jail) || hud.repairHere || hud.ticketHere || hud.heat?.chest || hud.heat?.trap || hud.heat?.house) && (
        <div
          className={`pointer-events-none absolute inset-x-3 ${
            phoneRow && hinting
              ? "bottom-[calc(120px+var(--hint-h)+8px)] sm:bottom-[calc(100px+var(--hint-h)+8px)] [@media(max-height:500px)]:bottom-[calc(12px+var(--hint-h)+8px)]!"
              : "bottom-[156px] sm:bottom-[144px] [@media(max-height:500px)]:bottom-[56px]!"
          } flex flex-wrap items-end justify-center gap-2 [@media(max-height:500px)]:inset-x-[190px]!`}
          style={{ marginBottom: "env(safe-area-inset-bottom)", ["--hint-h" as string]: `${hintH}px` }}
          onPointerDownCapture={hereDown}
          onClickCapture={hereClick}
        >
          {hud.dome?.siege && (
            <button
              type="button"
              onClick={() => actions.current?.attackDome()}
              className="pointer-events-auto flex w-full max-w-xs flex-col items-center rounded-2xl bg-[#9B5DE5] px-6 py-3 font-display text-lg font-extrabold text-paper shadow-lg active:scale-95"
            >
              ⚔ Attack the dome
              <span className="text-xs font-semibold text-paper/85">
                {hud.dome.siege.attackers} of {hud.dome.siege.needed} hunters attacking together
              </span>
            </button>
          )}
          {hud.heat?.house && !houseOpen && (
            <button
              type="button"
              onClick={() => setHouseOpen(true)}
              className="pointer-events-auto flex w-full max-w-xs flex-col items-center rounded-2xl bg-gold px-6 py-3 font-display text-lg font-extrabold text-ink shadow-lg active:scale-95"
            >
              🧭 Explore the place
            </button>
          )}
          {!hud.jail &&
            hud.impounded.map((v) => (
              <button
                key={v.id}
                type="button"
                onClick={() => actions.current?.releaseVehicle(v.id)}
                aria-label={`Release your ${VEHICLES[v.kind].name.toLowerCase()} from the pound for ${v.fee} coins`}
                data-pound={v.kind}
                className="pointer-events-auto flex h-10 items-center gap-1.5 rounded-full bg-[#2F6FEB] px-3.5 text-sm font-bold text-paper shadow-lg active:scale-95"
              >
                🚓 Pound: {VEHICLES[v.kind].name.toLowerCase()} · Release {v.fee}
              </button>
            ))}
          {hud.djinnHere && !djinnWorld && (
            <button
              type="button"
              onClick={() => setDjinnWorld(true)}
              aria-label={`Explore the Djinn's ground at ${hud.djinnHere.place}`}
              data-djinn-explore
              className="pointer-events-auto flex w-full max-w-xs flex-col items-center rounded-2xl bg-[#9B5DE5] px-6 py-3 font-display text-lg font-extrabold text-paper shadow-lg active:scale-95"
            >
              🧞 Explore the place
            </button>
          )}
          {supplyDrop && dropHere && dropLive && !dropPlaying && !showdown && !inside && (
            <button
              type="button"
              onClick={() => {
                closeTools();
                setDropPlaying(true);
              }}
              aria-label="Open the supply drop"
              data-drop-open-map
              className="pointer-events-auto flex h-11 items-center gap-1.5 rounded-full bg-gold px-4 font-display text-base font-extrabold text-ink shadow-lg ring-2 ring-[#FFD45C] active:scale-95"
            >
              📦 Open the drop
            </button>
          )}
          {(hud.heat?.chest || hud.heat?.trap) && (
            <button
              type="button"
              onClick={hud.heat.trap ? () => actions.current?.springTrap() : openChest}
              aria-label="Open the key's chest"
              className="pointer-events-auto flex h-11 items-center gap-1.5 rounded-full bg-gold px-4 font-display text-base font-extrabold text-ink shadow-lg ring-2 ring-[#FFD45C] active:scale-95"
            >
              🗝 Open the chest
            </button>
          )}
          {hud.ticketHere && (
            <button
              type="button"
              onClick={() => actions.current?.enterTicket()}
              aria-label={hud.ticketHere.kind === "plane" ? `Check in at ${hud.ticketHere.name}` : `The ticket office at ${hud.ticketHere.name}`}
              className={`${here} gap-1.5`}
            >
              {hud.ticketHere.kind === "plane" ? "🛫 Check in" : "🎫 Ticket office"}
              {hud.ticketHere.away > 0 && <span className="text-xs font-semibold text-ink/70">· {hud.ticketHere.away} m</span>}
            </button>
          )}
          {hud.repairHere && (
            <button
              type="button"
              onClick={() => hud.repairHere && actions.current?.enterShop(hud.repairHere)}
              aria-label={`Go into ${hud.repairHere.shop}`}
              title={hud.repairHere.shop}
              className={`${here} gap-1.5`}
            >
              🔧 {hud.repairHere.readyAt ? "Back to the shop" : "Go in"}
            </button>
          )}
          {hud.detourHere && (
            <button
              type="button"
              disabled={checkingIn}
              onClick={() => void claimDetour(hud.detourHere!)}
              aria-label={`Claim ${hud.detourHere.title}`}
              title={hud.detourHere.title}
              className={`${here} gap-1.5`}
            >
              <LampIcon size={18} />
              Claim · {hud.detourHere.relic ? RELICS[hud.detourHere.relic].name : `+${hud.detourHere.coins}`}
            </button>
          )}
          {hud.actions.map((a) => (
            <button key={a.id} type="button" disabled={hud.busy} onClick={() => actions.current?.act(a.id)} aria-label={a.label} title={a.label} className={`${here} gap-1`}>
              <span aria-hidden="true">{a.icon}</span>
              {a.short}
            </button>
          ))}
        </div>
      )}

      {/* Stop / Go along the drawn way (owner, 8 Nov 2026: the hunter goes by themselves; this is the choice to stop) */}
      {hud.drive.has && !hud.ride && !hud.care && !inside && (
        <div
          className={`absolute ${canSprint(hud.mode) ? "bottom-11 right-[104px] sm:right-[164px]" : "bottom-9 right-5 sm:right-[80px]"}`}
          style={{ marginBottom: "env(safe-area-inset-bottom)" }}
        >
          <button
            type="button"
            data-drive={hud.drive.on ? "on" : "off"}
            onClick={() => actions.current?.toggleDrive()}
            aria-pressed={hud.drive.on}
            aria-label={hud.drive.on ? "Stop" : "Go on"}
            title={hud.drive.on ? "Stop here" : "Go on along the way"}
            className={`pointer-events-auto flex size-[64px] flex-col items-center justify-center rounded-full leading-none shadow-lg ${hud.drive.on ? "bg-ink text-paper ring-[3px] ring-[#D93B3B]" : "loota-lamp-glow bg-[#1E9E62] text-paper"}`}
          >
            <span className="text-xl" aria-hidden="true">{hud.drive.on ? "■" : "▶"}</span>
            <span className="mt-0.5 text-[11px] font-extrabold tracking-wide">{hud.drive.on ? "STOP" : "GO"}</span>
          </button>
        </div>
      )}

      {/* Running on foot or pedalling harder; motorbikes and cars have no sprint. */}
      {/* A choice, not steering: tap to run (or pedal harder), tap again to ease off */}
      {canSprint(hud.mode) && hud.drive.has && !hud.ride && !hud.care && !inside && (
        <div className="absolute bottom-9 right-5 sm:right-[80px]" style={{ marginBottom: "env(safe-area-inset-bottom)" }}>
          <button
            type="button"
            aria-pressed={sprinting}
            aria-label={hud.mode === "walk" ? (sprinting ? "Running: tap to walk" : "Run") : sprinting ? "Pedalling hard: tap to ease off" : "Pedal faster"}
            onClick={() => {
              controls.current.sprint = !sprinting;
              setSprinting(!sprinting);
            }}
            className={`pointer-events-auto size-[76px] rounded-full border-[3px] border-gold text-[13px] font-extrabold tracking-wide ${sprinting ? "bg-gold text-ink" : "bg-ink text-paper"}`}
          >
            SPRINT
          </button>
        </div>
      )}
    </div>
  );
}
