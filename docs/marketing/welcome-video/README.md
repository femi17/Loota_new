# The welcome video (5 Dec 2026)

`loota-welcome.mp4` (39.5 s, 1280×720, MP4 with sound): a hunter called "YourName" rides a bicycle from Lekki over the
Lekki–Ikoyi Bridge into Ikoyi, as the live broadcast shows it in daylight, with John's voice-over (ElevenLabs, "John -
Authoritative Nigerian Explainer"), an opening card, captions and an end card ("Create your hunter, free ·
playloota.com"). The map's credit is the broadcast's small ⓘ; the words (Map data © OpenStreetMap contributors ·
OpenMapTiles · OpenFreeMap) are on the end card. Add them to the YouTube description too.

The ride is played at 0.8× (calmer than real time) and recorded zoomed out a little (zoom 18), so it doesn't race.

## Voice-over (36 s) and captions

The captions start at John's own pauses (`LINES` in `scripts/video/welcome-compose.mjs`); the voice starts at 0:00.5.

| Video time | Line |
|---|---|
| 0:00 – 0:05 | Welcome to Loota: the treasure hunt on the real map of Nigeria. (opening card) |
| 0:05 – 0:10 | Meet YourName. That could be you, riding a real Lagos road. |
| 0:10 – 0:15 | Every hunt hides keys at real places: bus stops, markets, landmarks. |
| 0:16 – 0:22 | A riddle and a story tell you where. Get there on foot, by bike, okada, bus, train or plane. |
| 0:23 – 0:27 | Beat the Key Trial at each spot, and watch out for the police and rival hunters. |
| 0:28 – 0:31 | Collect every key first, and win real cash prizes. |
| 0:31 – 0:39 | Create your hunter free at playloota.com. The hunt is waiting. (end card) |

Music: add it quietly under the voice in CapCut or YouTube's audio library if wanted.

## Making it again (a new route, other words, another voice)

1. `npx next build`, then `npx next start -p 3001` (the broadcast, smooth) and `npx next dev -p 3000` (the hunter's game;
   only the development build lets a script tap its map).
2. `OUT=<folder> SECONDS=60 DPR=1 ZOOM=18 NTH=2 START="3.4555,6.4405" TARGET="3.4340,6.4510" node scripts/video/welcome-record.mjs`:
   a throwaway hunter and hunt (deleted after), the hunter riding from START to TARGET (lng,lat), the broadcast
   following them at `?sky=day&zoom=18`. Only that page's own frames are kept (Chrome's screencast of the page, never the
   screen). It prints the gaps between frames: fewer than about 30 over 100 ms is smooth.
3. `IN=<that folder> FILE=docs/marketing/welcome-video/loota-welcome VOICE=<the mp3> RATE=0.8 node scripts/video/welcome-compose.mjs`:
   the frames played back in a page of their own with the voice, cards and captions drawn over, recorded from that
   page's canvas and the voice. A new voice means new times in `LINES` (where each sentence starts and ends).

The broadcast's `?sky=day` (daylight at any hour) and `?zoom=16…19.5` (closer in on a hunter on foot or riding their
own) are for promo recordings like this one; the broadcast is owner-only.

## The script with ElevenLabs audio tags (for a new take on Eleven v4 or v3)

```
[excited] Welcome to Loota… the treasure hunt on the real map of Nigeria!
[playful] Meet YourName. That could be you… riding a real Lagos road.
[curious] Every hunt hides keys at real places… bus stops, markets, landmarks.
[mysteriously] A riddle and a story tell you where. [excited] Get there on foot, by bike, okada, bus, train… or plane!
[serious] Beat the Key Trial at each spot… [mischievously] and watch out for the police and rival hunters.
[excited] Collect every key first, and win real cash prizes!
[warmly] Create your hunter free at play loota dot com. [excited] The hunt is waiting!
```

A new take means new pauses: send it to me and I'll time the captions to it (the `LINES` times in
`scripts/video/welcome-compose.mjs`) and compose the video again.
