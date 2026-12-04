# Prize-first flyers (4 Dec 2026)

A second set for the launch campaign that leads with the money and a date, beside the three game-led flyers in
../2026-12-launch/. Meta shows both sets and spends more on whichever brings cheaper sign-ups.

- **prize**: "₦20,000 could be yours this Saturday", with the real open-the-chest game screen.
- **card**: "Find every key first. Get paid.", with a real winner's card from the game (labelled "Your card?"; the
  name is "YourName", so it reads as a sample, not a claim that someone has already won).

Each comes square (1080×1080, feeds) and tall (1080×1920, Stories and Reels; everything sits between 220 and 1490 px,
clear of Instagram's buttons). The date (SAT 13 DEC · 7 PM) is in each .html: change it there, then
`node docs/marketing/2026-12-prize/render.mjs` (PNGs here, JPEGs in public/ads/prize-dec26/ for Meta).
`make-card.mjs` remakes sample-card.png from the card route on a local `next start`.
