import type { AvatarLook } from "@/lib/avatar";

/** The flat standing hunter of HunterFigure.tsx as an SVG string, for map markers built without React (the broadcast's
 * crowd, owner 19 Dec 2026: "show their avatar standing with their name"). Keep the two drawings in step. */
export function hunterFigureSvg(look: AvatarLook, width: number): string {
  const { skin, hair, hairColour, top, topColour, bottomsColour, extra } = look;
  const sleeves = top === "hoodie";
  const parts: string[] = [];
  const add = (s: string) => parts.push(s);

  // Hair behind the head
  if (hair === "afro") add(`<circle cx="20" cy="10" r="12.5" fill="${hairColour}"/>`);
  if (hair === "braids")
    add(
      `<rect x="8.5" y="9" width="3.2" height="18" rx="1.6" fill="${hairColour}"/>` +
        `<rect x="28.3" y="9" width="3.2" height="18" rx="1.6" fill="${hairColour}"/>`,
    );
  if (hair === "bun") add(`<circle cx="20" cy="1.5" r="4.2" fill="${hairColour}"/>`);
  if (top === "hoodie") add(`<rect x="13" y="19" width="14" height="6" rx="3" fill="${topColour}"/>`);

  // Head
  add(`<circle cx="20" cy="12" r="10" fill="${skin}"/>`);
  if (hair !== "bald") add(`<path d="M10 11a10 10 0 0 1 20 0z" fill="${hairColour}"/>`);
  add(`<circle cx="16.3" cy="13" r="1.1" fill="#111"/><circle cx="23.7" cy="13" r="1.1" fill="#111"/>`);

  // Extras
  if (extra === "cap")
    add(`<path d="M9.6 10.5a10.4 10.4 0 0 1 20.8 0z" fill="#222831"/><rect x="19" y="8.6" width="13" height="2.6" rx="1.3" fill="#222831"/>`);
  if (extra === "glasses")
    add(
      `<g fill="none" stroke="#111" stroke-width="0.9"><rect x="13.6" y="11" width="5.2" height="4" rx="1.2"/>` +
        `<rect x="21.2" y="11" width="5.2" height="4" rx="1.2"/><path d="M18.8 12.6h2.4"/></g>`,
    );
  if (extra === "headphones")
    add(
      `<path d="M9 13a11 11 0 0 1 22 0" fill="none" stroke="#222831" stroke-width="1.8"/>` +
        `<rect x="7.2" y="11" width="3.6" height="6" rx="1.6" fill="#222831"/><rect x="29.2" y="11" width="3.6" height="6" rx="1.6" fill="#222831"/>`,
    );

  // Arms: skin with short sleeves, or full hoodie sleeves
  const arm = sleeves ? topColour : skin;
  add(`<rect x="7" y="24" width="4.5" height="16" rx="2" fill="${arm}"/><rect x="28.5" y="24" width="4.5" height="16" rx="2" fill="${arm}"/>`);
  if (sleeves) add(`<circle cx="9.25" cy="40.5" r="2" fill="${skin}"/><circle cx="30.75" cy="40.5" r="2" fill="${skin}"/>`);
  else add(`<rect x="7" y="24" width="4.5" height="5" rx="2" fill="${topColour}"/><rect x="28.5" y="24" width="4.5" height="5" rx="2" fill="${topColour}"/>`);

  // Body
  add(`<rect x="12" y="23" width="16" height="20" rx="3" fill="${topColour}"/>`);
  if (top === "jersey")
    add(
      `<path d="M17 23l3 4 3-4" fill="none" stroke="#F4F1EA" stroke-width="1.2"/>` +
        `<rect x="14.5" y="23" width="1.6" height="20" fill="#F4F1EA" opacity="0.55"/><rect x="23.9" y="23" width="1.6" height="20" fill="#F4F1EA" opacity="0.55"/>`,
    );
  if (top === "hoodie") add(`<path d="M15 37h10" stroke="#000" stroke-opacity="0.25" stroke-width="1"/>`);

  // Legs and shoes
  add(`<rect x="13" y="43" width="6" height="16" rx="2" fill="${bottomsColour}"/><rect x="21" y="43" width="6" height="16" rx="2" fill="${bottomsColour}"/>`);
  add(`<rect x="12.5" y="58" width="7" height="3" rx="1.2" fill="#222"/><rect x="20.5" y="58" width="7" height="3" rx="1.2" fill="#222"/>`);

  const h = Math.round((width * 66) / 40);
  return `<svg width="${width}" height="${h}" viewBox="0 -2 40 66" aria-hidden="true">${parts.join("")}</svg>`;
}
