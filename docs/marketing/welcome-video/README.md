# The welcome video (4 Dec 2026)

`loota-welcome.mp4` (56 s, 1280×720, MP4, no sound yet): a hunter called "YourName" rides a bicycle up Ikorodu Road in
Lagos, as the live broadcast shows it in daylight, with an opening card, captions and an end card ("Create your hunter, free ·
playloota.com"). The captions are the voice-over below, at its times, so a voice recorded to this script lines up.

## Voice-over (about 110 words; warm, upbeat, unhurried)

| Time | Line |
|---|---|
| 0:00 – 0:06 | Welcome to Loota: the treasure hunt on the real map of Nigeria. |
| 0:06 – 0:13 | Meet YourName. That could be you, riding a real Lagos road. |
| 0:13 – 0:21 | Every hunt hides keys at real places: bus stops, markets, landmarks. |
| 0:21 – 0:30 | A riddle and a story tell you where. Get there on foot, by bike, okada, bus, train or plane. |
| 0:30 – 0:38 | Beat the Key Trial at each spot, and watch out for the police and rival hunters. |
| 0:38 – 0:45 | Collect every key first, and win real cash prizes. |
| 0:45 – 0:53 | Create your hunter free at playloota.com. The hunt is waiting. |

Add the voice (and music, quietly under it) in CapCut or any editor: drop the video in, then the voice from 0:00.

## Making it again (a new route, other words, other times)

1. `npx next build`, then `npx next start -p 3001` (the broadcast, smooth) and `npx next dev -p 3000` (the hunter's game;
   only the development build lets a script tap its map).
2. `OUT=<folder> SECONDS=70 DPR=1 ZOOM=19 node scripts/video/welcome-record.mjs`: a throwaway hunter and hunt (deleted
   after), the hunter riding by themselves, the broadcast following them at `?sky=day&zoom=19`. Only that page's own
   frames are kept (Chrome's screencast of the page, never the screen).
3. `IN=<that folder> FILE=docs/marketing/welcome-video/loota-welcome node scripts/video/welcome-compose.mjs`: the
   frames played back in a page of their own with the cards and captions (`LINES` in the script) drawn over, recorded
   from that page's canvas.

The broadcast's `?sky=day` (daylight at any hour) and `?zoom=16…19.5` (closer in on a hunter on foot or riding their
own) are for promo recordings like this one; the broadcast is owner-only.
