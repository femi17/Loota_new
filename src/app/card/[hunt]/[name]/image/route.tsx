/* eslint-disable @next/next/no-img-element -- next/og draws plain <img>, not next/image */
import { ImageResponse } from "next/og";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { huntCard, ordinalOf, type HuntCard } from "@/lib/hunt-card";

/**
 * GET /card/<hunt>/<hunter name>/image: the hunter's end-of-hunt card as a picture, in the card's own look (owner,
 * 4 Dec 2026: "I like the other card… it shows each time it takes to get each key. I just want to show the prize on
 * the card and be able to share it"). Default 1080×1350 (4:5, to post on Instagram, Facebook and WhatsApp); ?f=og is
 * 1200×630, the preview a shared link shows.
 */
const fonts = Promise.all([
  readFile(join(process.cwd(), "assets/fonts/BricolageGrotesque-ExtraBold.ttf")),
  readFile(join(process.cwd(), "assets/fonts/DMSans-Medium.ttf")),
  readFile(join(process.cwd(), "assets/fonts/DMSans-Bold.ttf")),
]);
const logo = readFile(join(process.cwd(), "public/brand/loota-dark.png")).then((b) => `data:image/png;base64,${b.toString("base64")}`);

const PAPER = "#F5ECD8";
const BROWN = "#3A2410";
const AMBER = "#8A5A00";
const SOFT = "#5A4020";
const GOLD = "#F4B41A";
const MEDAL = { first: "🥇", golden: "✨", showdown: "⚔️" } as const;

/** "of 230 hunters · 47 minutes · a winner!" */
function subline(c: HuntCard) {
  return [c.place ? `of ${c.hunters} ${c.hunters === 1 ? "hunter" : "hunters"}` : "keys so far", c.minutes != null ? `${c.minutes} minutes` : null, c.winner && !c.won ? "a winner!" : null]
    .filter(Boolean)
    .join(" · ");
}

export async function GET(request: Request, { params }: { params: Promise<{ hunt: string; name: string }> }) {
  const { hunt, name } = await params;
  const card = await huntCard(hunt, decodeURIComponent(name));
  if (!card) return new Response("No such card", { status: 404 });
  const wide = new URL(request.url).searchParams.get("f") === "og";
  const [[bricolage, dmMedium, dmBold], logoSrc] = await Promise.all([fonts, logo]);
  const big = card.place ? ordinalOf(card.place) : `${card.keysHeld}/${card.keys}`;
  const keys = wide ? card.perKey.slice(0, 6) : card.perKey.slice(0, 10);
  const more = card.perKey.length - keys.length;
  const rowSize = wide ? 28 : card.perKey.length > 7 ? 34 : 40;

  const prize = card.winner ? (
    <div style={{ display: "flex", alignItems: "center", gap: 18, background: BROWN, color: GOLD, borderRadius: 24, padding: wide ? "14px 26px" : "22px 34px", alignSelf: "flex-start" }}>
      <span style={{ fontSize: wide ? 46 : 64 }}>🏆</span>
      <span style={{ fontFamily: "Bricolage", fontSize: wide ? 54 : 78, lineHeight: 1 }}>{card.won ? `I won ${card.won}` : "A winner!"}</span>
    </div>
  ) : null;

  const keyList = (
    <div style={{ display: "flex", flexDirection: "column", gap: wide ? 6 : 10, borderTop: `3px solid rgba(58,36,16,0.2)`, paddingTop: wide ? 12 : 20 }}>
      {keys.map((k) => (
        <div key={k.key} style={{ display: "flex", justifyContent: "space-between", fontSize: rowSize }}>
          <span style={{ fontFamily: "DM Sans", fontWeight: 500 }}>🗝 Key {k.key}</span>
          <span style={{ fontFamily: "DM Sans", fontWeight: 700 }}>
            {k.minutes} min{k.tries > 1 ? ` · ${k.tries} tries` : ""}
          </span>
        </div>
      ))}
      {more > 0 && <div style={{ display: "flex", fontSize: rowSize - 6, color: SOFT }}>…and {more} more keys</div>}
    </div>
  );

  const medals =
    card.medals.length > 0 ? (
      <div style={{ display: "flex", flexWrap: "wrap", gap: 18, fontSize: wide ? 26 : 34, fontFamily: "DM Sans", fontWeight: 500 }}>
        {card.medals.slice(0, 6).map((m, i) => (
          <span key={i}>
            {MEDAL[m.kind]} Key {m.key}
          </span>
        ))}
        <span style={{ fontWeight: 700 }}>+{card.bonusCoins} coins</span>
      </div>
    ) : null;

  const footer = (
    <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
      <div style={{ display: "flex", fontSize: wide ? 26 : 34, color: SOFT, fontFamily: "DM Sans", fontWeight: 700 }}>@{card.name}</div>
      <div style={{ display: "flex", alignItems: "center", gap: 12, fontSize: wide ? 26 : 34, fontFamily: "DM Sans", fontWeight: 700 }}>
        <span>Play free at</span>
        <span style={{ background: BROWN, color: PAPER, borderRadius: 14, padding: wide ? "6px 16px" : "8px 20px" }}>playloota.com</span>
      </div>
    </div>
  );

  const head = (
    <div style={{ display: "flex", flexDirection: "column", gap: wide ? 6 : 10 }}>
      <img src={logoSrc} height={wide ? 64 : 100} alt="" style={{ alignSelf: "flex-start" }} />
      <div style={{ display: "flex", color: AMBER, fontSize: wide ? 22 : 30, fontFamily: "DM Sans", fontWeight: 700, textTransform: "uppercase", letterSpacing: 4 }}>{card.title}</div>
      <div style={{ display: "flex", fontFamily: "Bricolage", fontSize: wide ? 120 : 190, lineHeight: 1, marginTop: wide ? 0 : 6 }}>{big}</div>
      <div style={{ display: "flex", fontSize: wide ? 28 : 40, fontFamily: "DM Sans", fontWeight: 500 }}>{subline(card)}</div>
    </div>
  );

  const body = wide ? (
    <div style={{ display: "flex", width: "100%", height: "100%", padding: "44px 56px", flexDirection: "column", justifyContent: "space-between" }}>
      <div style={{ display: "flex", gap: 48 }}>
        <div style={{ display: "flex", flexDirection: "column", gap: 18, width: 560 }}>
          {head}
          {prize}
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 14, flex: 1, paddingTop: 70 }}>
          {keyList}
          {medals}
        </div>
      </div>
      {footer}
    </div>
  ) : (
    <div style={{ display: "flex", width: "100%", height: "100%", padding: "80px 84px", flexDirection: "column", justifyContent: "space-between" }}>
      <div style={{ display: "flex", flexDirection: "column", gap: 28 }}>
        {head}
        {prize}
        {keyList}
        {medals}
        {card.roadEvents > 0 && <div style={{ display: "flex", fontSize: 28, color: SOFT, fontFamily: "DM Sans", fontWeight: 500 }}>{card.roadEvents} adventures on the road</div>}
      </div>
      {footer}
    </div>
  );

  return new ImageResponse(
    (
      <div style={{ display: "flex", width: "100%", height: "100%", background: "#0F1420", padding: wide ? 16 : 24 }}>
        <div style={{ display: "flex", width: "100%", height: "100%", background: PAPER, color: BROWN, borderRadius: wide ? 28 : 44 }}>{body}</div>
      </div>
    ),
    {
      width: wide ? 1200 : 1080,
      height: wide ? 630 : 1350,
      fonts: [
        { name: "Bricolage", data: bricolage, weight: 800, style: "normal" },
        { name: "DM Sans", data: dmMedium, weight: 500, style: "normal" },
        { name: "DM Sans", data: dmBold, weight: 700, style: "normal" },
      ],
      headers: { "Cache-Control": "public, max-age=300, s-maxage=300" },
    },
  );
}
