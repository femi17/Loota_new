/**
 * Christmas season (owner, 18 Dec 2026: "add xmas to the logo, as a cap to wear"): from 1 December to 6 January,
 * Lagos time, the logo wears a Santa hat (public/brand/loota-*-xmas.png, made by scripts/build-xmas-logo.mjs).
 */
export function isXmasSeason(now = Date.now()) {
  const lagos = new Date(now + 3_600_000); // Lagos is UTC+1 all year
  const month = lagos.getUTCMonth();
  return month === 11 || (month === 0 && lagos.getUTCDate() <= 6);
}

/** The logo image for a tone: the Santa-hat one in the Christmas season. */
export const logoSrc = (tone: "light" | "dark" | "gold", now = Date.now()) => `/brand/loota-${tone}${isXmasSeason(now) ? "-xmas" : ""}.png`;
