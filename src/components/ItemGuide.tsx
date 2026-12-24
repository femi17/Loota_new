import { RELICS, RELIC_ICON, RELIC_WEIGHTS, type RelicId } from "@/game/items";
import { DJINN_CHEST, WONDERS, wonderOf, type WonderId } from "@/game/wonders";

/**
 * What every relic and Wonder does, and where it's found (owner, 24 Dec 2026: "There is no page or in the ? icon that talks
 * about each orb, relics what they do. So users can be motivated to find one"). Drawn from the game's own lists
 * (items.ts, wonders.ts), so it never says something the game doesn't do. In the ? drawer and on /how-to-play.
 */

const RARITY_TONE: Record<string, string> = { Common: "text-muted", Rare: "text-[#5BC0EB]", Legendary: "text-gold" };

/** The relics that turn up on the map, commonest first. */
const MAP_RELICS = RELIC_WEIGHTS.map(([id]) => id);

/** What only a supply drop gives (in a hunt): the major orbs and every Wonder (the Seer's Seal no longer falls anywhere). */
const DROP_ONLY: { id: string; name: string; icon: string; effect: string }[] = [
  ...(["rain_charm", "tracker", "lockdown_orb"] as const).map((id) => ({ id, ...wonderOf(id) })),
  ...(Object.keys(WONDERS) as WonderId[]).filter((id) => id !== "seers_seal").map((id) => ({ id, ...WONDERS[id] })),
];

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

function Row({ icon, name, effect, tag, tone }: { icon: string; name: string; effect: string; tag?: string; tone?: string }) {
  return (
    <li className="flex gap-3 rounded-xl bg-ink-2 p-2.5">
      <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-ink text-lg" aria-hidden="true">
        {icon}
      </span>
      <span className="min-w-0">
        <b>{name}</b>
        {tag && <span className={`ml-1.5 text-[10px] font-extrabold uppercase tracking-wider ${tone ?? "text-muted"}`}>{tag}</span>}
        <span className="block text-muted">{effect}</span>
      </span>
    </li>
  );
}

export function ItemGuide() {
  return (
    <div className="flex flex-col gap-3 text-sm" data-item-guide="">
      <div className="flex flex-col gap-1.5">
        <p className="font-bold">🎒 Relics: found on the map</p>
        <p className="text-muted">
          Hidden in the side streets. In free roam your lamp glows when something is near and its arrow points the way (a Radar
          points to the nearest relic). Walk to it to pick it up: it keeps in your bag until you use it, then most last an hour.
        </p>
        <ul className="flex flex-col gap-1.5">
          {MAP_RELICS.map((id: RelicId) => (
            <Row key={id} icon={RELIC_ICON[id]} name={RELICS[id].name} effect={RELICS[id].effect} tag={RELICS[id].rarity} tone={RARITY_TONE[RELICS[id].rarity]} />
          ))}
        </ul>
      </div>
      <div className="flex flex-col gap-1.5">
        <p className="font-bold">📦 Wonders and major orbs: only from supply drops</p>
        <p className="text-muted">
          During a hunt, supply drops fall from the sky (📦 flashes on the side of your screen). Get there and crack its puzzles
          first, and what&apos;s inside is yours. One of each Wonder in the world: whoever holds one keeps it secret.
        </p>
        <ul className="flex flex-col gap-1.5">
          {DROP_ONLY.map((w) => (
            <Row key={w.id} icon={w.icon} name={cap(w.name.replace(/^the /, ""))} effect={w.effect} tag="Legendary" tone={RARITY_TONE.Legendary} />
          ))}
        </ul>
      </div>
      <div className="flex flex-col gap-1.5">
        <p className="font-bold">🧞 The Djinn, in free roam</p>
        <ul className="flex flex-col gap-1.5">
          <Row icon={DJINN_CHEST.icon} name={cap(DJINN_CHEST.name.replace(/^the /, ""))} effect={`Win the Djinn's Wager (follow the purple smoke of your lamp): ${DJINN_CHEST.effect.charAt(0).toLowerCase()}${DJINN_CHEST.effect.slice(1)}`} />
        </ul>
      </div>
    </div>
  );
}
