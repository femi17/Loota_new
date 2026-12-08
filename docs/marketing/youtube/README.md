# The Loota YouTube channel (4 Dec 2026)

Everything to set the channel up. Pictures are made by `node docs/marketing/youtube/make.mjs` from the .html files here.

| File | Where it goes in YouTube Studio | Size |
|---|---|---|
| `avatar.png` | Customisation → Branding → Picture | 800×800 (shown as a circle) |
| `banner.jpg` | Customisation → Branding → Banner image | 2560×1440; the words sit in the middle 1546×423 every device shows |
| `watermark.png` | Customisation → Branding → Video watermark ("Entire video") | 150×150 |
| `live-thumbnail.jpg` | The thumbnail of Saturday's scheduled live stream | 1280×720. The date is in `live-thumbnail.html`: change it and re-run `make.mjs` |

## 1. Create the channel (about 10 minutes, then a wait of up to 24 hours)

1. On youtube.com, signed in with the Google account you'll manage Loota from: your picture → **Create a channel**. Choose
   to use a custom name and type **Loota**. (This makes a Brand Account, so you can add helpers later without sharing your password.)
2. **Handle:** try `@playloota` (it matches the website). If it's taken: `@lootahunts` or `@playlootang`.
3. **Verify the channel with your phone number:** YouTube Studio → Settings → Channel → Feature eligibility →
   Intermediate features. Without this you can't go live or upload custom thumbnails.
4. **Turn on live streaming now:** YouTube Studio → Create → **Go live**. The first time, YouTube can take **up to 24 hours**
   to enable it, so don't leave it until Saturday. (Streaming from a computer with OBS or StreamYard has no subscriber minimum;
   streaming from the YouTube phone app needs 50 subscribers.)
5. Upload the three branding pictures above, then paste the description, links and keywords below.

## 2. Channel description (Customisation → Basic info → Description)

> Loota is a treasure hunt on the real map of Nigeria. Every hunt hides keys at real places (bus stops, markets,
> landmarks) behind riddles and a story. Hunters travel there on their phones by foot, okada, bus, train or plane, crack
> the Key Trials, outrun the police and race each other to the chest. The first to collect every key win real cash prizes.
>
> On this channel we stream every prize hunt LIVE: the whole map, every hunter, the chases, the steals and the moment
> someone opens the last chest, with our narrator calling every moment. Cheer on your favourite hunter in the chat (no
> spoilers: hunters are playing) and watch the winners crowned.
>
> ▶ Play free: https://www.playloota.com
> 🔔 Subscribe and tap the bell so you never miss a live hunt.

## 3. Links (Customisation → Basic info → Links)

- **Play Loota free** → `https://www.playloota.com`
- **Facebook** → the Loota Facebook Page's address
- Contact e-mail (optional, shown to visitors): `support@playloota.com`, once that mailbox exists

## 4. Keywords (Settings → Channel → Keywords)

`Loota, treasure hunt, Nigeria, Lagos, live game show, win cash, riddles, puzzle game, mobile game, naija game, play to win, live stream`

## 5. Each hunt's live stream

Schedule it a few days before: YouTube Studio → Create → Go live → **Schedule stream**. YouTube then gives you the link
straight away, with a countdown and a "Notify me" button. **Paste that link into Owner tools** (the "📺 Live stream link" box on
the hunt's card): every hunter and visitor then sees "Watch live on YouTube" in the lobby and on the home page.

**Title** (under 100 characters):

> 🔴 LIVE: ₦100,000 Treasure Hunt across Nigeria | Loota

**Description** (no "guess the place in the chat": players watch too, so a right guess would give a key away):

```
5 winners. ₦20,000 each. Real places all over Nigeria. 🗝️

Welcome to Loota Live! Tonight's hunters chase the keys of a brand-new story on the real map of Nigeria. They crack the riddles, travel there on foot, by bike, okada, bus, train or plane, beat the Key Trials and race for the prize.

Watch it all live, with our narrator calling every moment: keys found, trials failed, police chases, arrests, new leaders and the winners crowned at the end.

▶ Play free: https://www.playloota.com
Create your hunter in a minute and join the next hunt.

🔔 Subscribe and tap the bell so you don't miss the next live hunt.

💬 CHAT RULES
• Cheer your favourite hunter!
• No spoilers: don't post where a key is or answer a riddle. Hunters are playing right now.
• Be respectful. Spam and insults will be removed.

🏆 Winners are confirmed after the hunt, once every win has passed our fair-play checks.

Map data © OpenStreetMap contributors · OpenMapTiles · OpenFreeMap

#Loota #TreasureHunt #Nigeria
```

Change the prize line (and the title) to match each hunt. The map credit is required. Blocked words for the chat: YouTube
Studio → Settings → Community → Blocked words.

**Thumbnail:** `live-thumbnail.jpg`.

**Streaming:** capture Owner tools → **● Broadcast** (the hunt's spectator screen) with OBS or StreamYard. StreamYard and
Restream (free plans) can send the same stream to the Loota Facebook Page at the same time, where our ads' audience already is.
