"use client";

import { useEffect, useRef, useState } from "react";
import { HunterFigure } from "@/components/HunterFigure";
import { createClient } from "@/lib/supabase/client";
import {
  CLOTHES_ROWS,
  EXTRAS,
  HAIR_COLOURS,
  HAIR_STYLES,
  SKIN_TONES,
  TOP_STYLES,
  lookKey,
  randomLook,
  type AvatarLook,
  type Swatch,
} from "@/lib/avatar";

type Choice = { id: string; label: string };
type Unique = "checking" | "yours" | "taken" | "unknown";

/**
 * Avatar customiser with a live preview. Controlled: the parent owns `look`. The preview stays in view while choosing
 * (owner, 4 Dec 2026: "so the user can see when they choose an effect how it will look without having to scroll back
 * up"): pinned to the top on a phone, a column of its own on a wider screen. It also says, as you choose, whether
 * another hunter already wears this exact look (the database refuses a copy: "they can never look alike").
 */
export function LookEditor({ look, onChange }: { look: AvatarLook; onChange: (look: AvatarLook) => void }) {
  const set = <K extends keyof AvatarLook>(key: K, value: AvatarLook[K]) => onChange({ ...look, [key]: value });
  const supabase = useRef(createClient()).current;
  const [unique, setUnique] = useState<Unique>("checking");
  const key = lookKey(look);

  const taken = async (k: string) => {
    const { data, error } = await supabase.rpc("look_taken", { p_key: k });
    return error ? null : Boolean(data);
  };

  // Is this look someone else's? (asked a moment after the last change)
  useEffect(() => {
    let live = true;
    const t = setTimeout(() => {
      void taken(key).then((t2) => live && setUnique(t2 === null ? "unknown" : t2 ? "taken" : "yours"));
    }, 350);
    return () => {
      live = false;
      clearTimeout(t);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- taken() only reads the stable client
  }, [key]);

  async function surprise() {
    // A look nobody wears (a few tries; with ~48 million looks the first almost always is)
    for (let i = 0; i < 6; i++) {
      const next = randomLook();
      if ((await taken(lookKey(next))) !== true) return onChange(next);
    }
    onChange(randomLook());
  }

  return (
    <div className="flex flex-col gap-5 md:grid md:grid-cols-[15rem_minmax(0,1fr)] md:items-start md:gap-8">
      {/* The preview: pinned at the top on a phone while the choices scroll under it; its own column on a wide screen */}
      <div className="sticky top-0 z-20 -mx-4 bg-ink/95 px-4 pb-3 pt-2 backdrop-blur md:top-6 md:mx-0 md:bg-transparent md:p-0 md:backdrop-blur-none" data-preview>
        <div className="relative flex h-40 items-end justify-center overflow-hidden rounded-2xl bg-map md:h-80">
          <div aria-hidden="true" className="absolute left-[-20px] top-20 h-5 w-[120%] -rotate-6 bg-white md:top-44" />
          <div aria-hidden="true" className="absolute bottom-3 h-4 w-24 rounded-[50%] bg-[#cfc6b4] md:bottom-6 md:w-32" />
          <div className="relative mb-3 md:mb-7">
            <div className="md:hidden">
              <HunterFigure look={look} width={64} label="Your hunter preview" />
            </div>
            <div className="hidden md:block">
              <HunterFigure look={look} width={120} label="Your hunter preview (large)" />
            </div>
          </div>
          <button
            type="button"
            onClick={() => void surprise()}
            className="absolute right-2 top-2 flex h-10 items-center gap-2 rounded-xl bg-ink px-3 text-sm font-bold text-paper hover:bg-ink-2"
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#F4B41A" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <rect x="3" y="3" width="18" height="18" rx="3" />
              <circle cx="8" cy="8" r="1.2" fill="#F4B41A" />
              <circle cx="16" cy="16" r="1.2" fill="#F4B41A" />
              <circle cx="12" cy="12" r="1.2" fill="#F4B41A" />
            </svg>
            Surprise me
          </button>
        </div>
        <p
          role="status"
          data-unique={unique}
          className={`mt-2 text-center text-xs font-bold ${unique === "taken" ? "text-danger" : unique === "yours" ? "text-[#3DD68C]" : "text-muted"}`}
        >
          {unique === "taken"
            ? "Another hunter already looks exactly like this: change any one thing."
            : unique === "yours"
              ? "✓ Only you look like this"
              : unique === "checking"
                ? "Checking no one else looks like this…"
                : "No two hunters can look exactly alike."}
        </p>
      </div>

      <div className="flex flex-col gap-5">
        <Swatches legend="Skin tone" options={SKIN_TONES} value={look.skin} cols="grid-cols-8" round onPick={(c) => set("skin", c)} showLabel={false} />
        <Chips legend="Hair" options={HAIR_STYLES} value={look.hair} onPick={(id) => set("hair", id as AvatarLook["hair"])} />
        {look.hair !== "bald" && <Swatches legend="Hair colour" options={HAIR_COLOURS} value={look.hairColour} cols="grid-cols-8" round onPick={(c) => set("hairColour", c)} />}
        <Chips legend="Top" options={TOP_STYLES} value={look.top} onPick={(id) => set("top", id as AvatarLook["top"])} />
        <ClothesColours legend="Top colour" value={look.topColour} onPick={(c) => set("topColour", c)} />
        <ClothesColours legend="Trousers" value={look.bottomsColour} onPick={(c) => set("bottomsColour", c)} />
        <Chips legend="Extra" options={EXTRAS} value={look.extra} onPick={(id) => set("extra", id as AvatarLook["extra"])} />
      </div>
    </div>
  );
}

/** A grid of colours, with the chosen one's name beside the heading. */
function Swatches({
  legend,
  options,
  value,
  round,
  cols,
  onPick,
  showLabel = true,
}: {
  legend: string;
  options: readonly Swatch[];
  value: string;
  round?: boolean;
  cols: string;
  onPick: (color: string) => void;
  showLabel?: boolean;
}) {
  const chosen = options.find((o) => o.color === value);
  return (
    <fieldset className="flex flex-col gap-2">
      <legend className="mb-2 text-sm text-muted">
        {legend}
        {showLabel && chosen ? <span className="text-paper"> · {chosen.label}</span> : null}
      </legend>
      <div className={`grid ${cols} gap-1.5`}>
        {options.map((o) => (
          <SwatchButton key={o.color} legend={legend} o={o} on={value === o.color} round={round} onPick={onPick} />
        ))}
      </div>
    </fieldset>
  );
}

/** The 56 clothes colours: four shades of twelve colours, then the neutrals. */
function ClothesColours({ legend, value, onPick }: { legend: string; value: string; onPick: (color: string) => void }) {
  const chosen = CLOTHES_ROWS.flat().find((o) => o.color === value);
  return (
    <fieldset className="flex flex-col gap-2">
      <legend className="mb-2 text-sm text-muted">
        {legend}
        {chosen ? <span className="text-paper"> · {chosen.label}</span> : null}
      </legend>
      <div className="flex flex-col gap-1">
        {CLOTHES_ROWS.map((row, i) => (
          <div key={i} className="grid grid-cols-12 gap-1">
            {row.map((o) => (
              <SwatchButton key={o.color} legend={legend} o={o} on={value === o.color} onPick={onPick} small />
            ))}
          </div>
        ))}
      </div>
    </fieldset>
  );
}

function SwatchButton({ legend, o, on, round, small, onPick }: { legend: string; o: Swatch; on: boolean; round?: boolean; small?: boolean; onPick: (color: string) => void }) {
  return (
    <button
      type="button"
      aria-label={`${legend}: ${o.label}`}
      aria-pressed={on}
      title={o.label}
      onClick={() => onPick(o.color)}
      className={`aspect-square w-full max-w-11 ${round ? "rounded-full" : small ? "rounded-md" : "rounded-xl"} ${
        on ? "z-10 scale-110 ring-[3px] ring-gold ring-offset-2 ring-offset-ink" : "ring-1 ring-white/15"
      } transition`}
      style={{ background: o.color }}
    />
  );
}

function Chips({ legend, options, value, onPick }: { legend: string; options: readonly Choice[]; value: string; onPick: (id: string) => void }) {
  return (
    <fieldset className="flex flex-col gap-2">
      <legend className="mb-2 text-sm text-muted">{legend}</legend>
      <div className="flex flex-wrap gap-2">
        {options.map((o) => (
          <button
            key={o.id}
            type="button"
            aria-pressed={value === o.id}
            onClick={() => onPick(o.id)}
            className={`h-11 rounded-xl border-2 px-4 text-sm font-bold ${
              value === o.id ? "border-gold bg-gold text-ink" : "border-line bg-ink-2 text-paper hover:border-muted"
            }`}
          >
            {o.label}
          </button>
        ))}
      </div>
    </fieldset>
  );
}
