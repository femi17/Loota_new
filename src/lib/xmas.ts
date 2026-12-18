/**
 * Christmas season (owner, 18 Dec 2026: "add xmas to the logo, as a cap to wear"): from 1 December to 6 January,
 * Lagos time, the logo wears a Santa hat (public/brand/loota-*-xmas.png, made by scripts/build-xmas-logo.mjs).
 */
export function isXmasSeason(now: number) {
  const lagos = new Date(now + 3_600_000); // Lagos is UTC+1 all year
  const month = lagos.getUTCMonth();
  return month === 11 || (month === 0 && lagos.getUTCDate() <= 6);
}

/**
 * Pages are prerendered (cacheComponents), where reading the clock isn't allowed, so the season is decided when the
 * site is built (next.config.ts sets NEXT_PUBLIC_XMAS): a deploy in the season has the hat, the first one after
 * 6 January takes it off.
 */
export const XMAS = process.env.NEXT_PUBLIC_XMAS === "1";

/** The logo image for a tone: the Santa-hat one in the Christmas season. */
export const logoSrc = (tone: "light" | "dark" | "gold") => `/brand/loota-${tone}${XMAS ? "-xmas" : ""}.png`;
