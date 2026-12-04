/* eslint-disable @next/next/no-img-element -- next/og draws plain <img>, not next/image */
import { ImageResponse } from "next/og";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { huntCard, ordinalOf, type HuntCard } from "@/lib/hunt-card";

/**
 * GET /card/<hunt>/<hunter name>/image: the hunter's share card as a picture (owner, 4 Dec 2026). Default 1080×1350
 * (4:5, for Instagram, Facebook and WhatsApp posts); ?f=og is 1200×630, the preview a shared link shows.
 */
const fonts = Promise.all([
  readFile(join(process.cwd(), "assets/fonts/BricolageGrotesque-ExtraBold.ttf")),
  readFile(join(process.cwd(), "assets/fonts/DMSans-Medium.ttf")),
  readFile(join(process.cwd(), "assets/fonts/DMSans-Bold.ttf")),
]);
const logo = readFile(join(process.cwd(), "public/brand/loota-gold.png")).then((b) => `data:image/png;base64,${b.toString("base64")}`);

const GOLD = "#F4B41A";
const INK = "#0F1420";
const PAPER = "#FFF8E8";
const SOFT = "#E8DCC4";

function headline(c: HuntCard) {
  if (c.winner) return { kicker: "Treasure hunt winner", big: c.won ? "I won" : "I won the hunt!", prize: c.won };
  if (c.place) return { kicker: "Treasure hunt complete", big: `I found all ${c.keys} keys`, prize: null };
  return { kicker: "On the hunt", big: `${c.keysHeld} of ${c.keys} keys`, prize: null };
}

function stats(c: HuntCard) {
  return [
    c.place ? `${ordinalOf(c.place)} of ${c.hunters} hunters` : `${c.hunters} hunters`,
    `${c.place ? c.keys : c.keysHeld} keys`,
    ...(c.minutes ? [`${c.minutes} min`] : []),
  ];
}

export async function GET(request: Request, { params }: { params: Promise<{ hunt: string; name: string }> }) {
  const { hunt, name } = await params;
  const card = await huntCard(hunt, decodeURIComponent(name));
  if (!card) return new Response("No such card", { status: 404 });
  const wide = new URL(request.url).searchParams.get("f") === "og";
  const [[bricolage, dmMedium, dmBold], logoSrc] = await Promise.all([fonts, logo]);
  const h = headline(card);
  const s = stats(card);

  const glow = {
    position: "absolute" as const,
    left: 0,
    top: 0,
    width: "100%",
    height: "100%",
    display: "flex",
    backgroundImage: `radial-gradient(circle at ${wide ? "78% 50%" : "50% 42%"}, rgba(244,180,26,0.30), rgba(15,20,32,0) 60%)`,
  };
  const prizeBlock = h.prize ? (
    <div style={{ display: "flex", fontFamily: "Bricolage", fontSize: wide ? 150 : 210, color: GOLD, lineHeight: 1, letterSpacing: -4 }}>{h.prize}</div>
  ) : null;
  const statRow = (
    <div style={{ display: "flex", gap: 16, flexWrap: "wrap", justifyContent: wide ? "flex-start" : "center" }}>
      {s.map((t) => (
        <div key={t} style={{ display: "flex", padding: wide ? "10px 20px" : "14px 26px", borderRadius: 999, border: `3px solid ${GOLD}`, color: PAPER, fontSize: wide ? 28 : 36, fontFamily: "DM Sans", fontWeight: 700 }}>
          {t}
        </div>
      ))}
    </div>
  );
  const cta = (
    <div style={{ display: "flex", alignItems: "center", gap: 14, fontFamily: "DM Sans", fontWeight: 700, fontSize: wide ? 30 : 40, color: PAPER }}>
      <span>Play free at</span>
      <span style={{ color: INK, background: GOLD, padding: wide ? "8px 18px" : "10px 24px", borderRadius: 16 }}>playloota.com</span>
    </div>
  );

  const body = wide ? (
    <div style={{ display: "flex", width: "100%", height: "100%", padding: "56px 64px", flexDirection: "column", justifyContent: "space-between" }}>
      <div style={{ display: "flex", alignItems: "center", gap: 24 }}>
        <img src={logoSrc} height={72} alt="" />
        <div style={{ display: "flex", color: GOLD, fontSize: 30, fontFamily: "DM Sans", fontWeight: 700, textTransform: "uppercase", letterSpacing: 3 }}>{h.kicker}</div>
      </div>
      <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
        <div style={{ display: "flex", fontFamily: "Bricolage", fontSize: h.prize ? 70 : 96, color: PAPER, lineHeight: 1 }}>{h.big}</div>
        {prizeBlock}
        <div style={{ display: "flex", color: SOFT, fontSize: 32, fontFamily: "DM Sans", fontWeight: 500, marginTop: 8 }}>@{card.name} · {card.title}</div>
      </div>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        {statRow}
        {cta}
      </div>
    </div>
  ) : (
    <div style={{ display: "flex", width: "100%", height: "100%", padding: "90px 70px", flexDirection: "column", alignItems: "center", justifyContent: "space-between", textAlign: "center" }}>
      <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 22 }}>
        <img src={logoSrc} height={130} alt="" />
        <div style={{ display: "flex", color: GOLD, fontSize: 38, fontFamily: "DM Sans", fontWeight: 700, textTransform: "uppercase", letterSpacing: 4 }}>{h.kicker}</div>
      </div>
      <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 10 }}>
        <div style={{ display: "flex", fontFamily: "Bricolage", fontSize: h.prize ? 110 : 120, color: PAPER, lineHeight: 1.02, textAlign: "center", justifyContent: "center" }}>{h.big}</div>
        {prizeBlock}
        <div style={{ display: "flex", color: PAPER, fontSize: 52, fontFamily: "DM Sans", fontWeight: 700, marginTop: 26 }}>@{card.name}</div>
        <div style={{ display: "flex", color: SOFT, fontSize: 34, fontFamily: "DM Sans", fontWeight: 500, maxWidth: 900, justifyContent: "center" }}>{card.title}</div>
      </div>
      <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 40 }}>
        {statRow}
        {cta}
      </div>
    </div>
  );

  return new ImageResponse(
    (
      <div style={{ display: "flex", width: "100%", height: "100%", background: INK, position: "relative", fontFamily: "DM Sans" }}>
        <div style={glow} />
        {body}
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
