/**
 * The hunter's share card (owner, 4 Dec 2026): helpers the server (drawing it) and the phone (sharing it) both use.
 */

/** The first money amount in a prize line: "₦20,000 each to 5 winners" → "₦20,000"; "N50k" → "₦50,000". */
export function prizeAmount(prize: string): string | null {
  const m = prize.match(/(₦|NGN\s?|N(?=\d))\s?(\d[\d,]*(?:\.\d+)?)(\s?(k|K|m|M)\b)?/) ?? prize.match(/([$£€])\s?(\d[\d,]*(?:\.\d+)?)/);
  if (!m) return null;
  const symbol = /[$£€]/.test(m[1]) ? m[1] : "₦";
  const n = Number(m[2].replace(/,/g, "")) * (m[4] ? (/k/i.test(m[4]) ? 1_000 : 1_000_000) : 1);
  return Number.isFinite(n) && n > 0 ? `${symbol}${n.toLocaleString("en-NG")}` : null;
}

/** "1st", "2nd"… */
export const ordinalOf = (n: number) => {
  const rest = n % 100;
  return `${n}${rest >= 11 && rest <= 13 ? "th" : (["th", "st", "nd", "rd"][n % 10] ?? "th")}`;
};

/** The card's public page: the link people share (its preview is the card). */
export const cardPath = (huntId: string, name: string) => `/card/${huntId}/${encodeURIComponent(name)}`;

/** The words that go with the card when it's shared. */
export function shareText(o: { won: string | null; winner: boolean; place: number | null; hunters: number; keys: number; title: string }) {
  if (o.winner && o.won) return `I just won ${o.won} in Loota's treasure hunt! 🗝️🏆 Crack the riddles, race to the keys. Play free:`;
  if (o.winner) return `I just won Loota's treasure hunt! 🗝️🏆 Play free:`;
  if (o.place) return `I found all ${o.keys} keys in Loota's treasure hunt, ${ordinalOf(o.place)} of ${o.hunters} ${o.hunters === 1 ? "hunter" : "hunters"}! 🗝️ Play free:`;
  return `I'm hunting for keys in Loota's treasure hunt 🗝️ Play free:`;
}
