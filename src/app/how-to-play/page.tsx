import type { Metadata } from "next";
import Link from "next/link";
import Image from "next/image";
import { COINS_FREE } from "@/game/coinPacks";
import freeCoinsPaystack from "../../../public/how-to-play/free-coins-paystack.png";
import { LegalPage } from "@/components/LegalPage";
import { HowToPlaySteps, IconTiles } from "@/components/HowToPlaySteps";
import { ItemGuide } from "@/components/ItemGuide";

export const metadata: Metadata = {
  title: "How to play · Loota",
  description: "How a Loota treasure hunt works, in six pictures: join free, read the riddle, travel the map, find the spot, open the chest, first to every key wins.",
};

const GOOD_TO_KNOW = [
  { icon: "🚶", text: "Walking is always free" },
  { icon: "🪙", text: "Coins pay for rides and fuel" },
  { icon: "⚡", text: "Low energy? Rest or eat" },
  { icon: "⚠️", text: "Wrong houses can be traps" },
  { icon: "🌙", text: "Hunts rest 9 pm to 9 am" },
  { icon: "👥", text: "Friends can help. One account each" },
];

/**
 * How to play (owner, 18 Dec 2026: a link in the lobby, so players understand while they wait; 19 Dec 2026: "people don't
 * like to read… make it graphics, they see what they are expected to do"): six pictures with a few words, then the full
 * guide folded away for those who want it. It names no hunt, city or prize, so every new hunt uses it as it is.
 */
export default function HowToPlayPage() {
  return (
    <LegalPage
      path="/how-to-play"
      title="How to play"
      updated="20 December 2026"
      intro={<p>Six steps. You play on your phone or computer: you never go anywhere in person.</p>}
    >
      <HowToPlaySteps />

      <div className="flex flex-col gap-3">
        <h2>Good to know</h2>
        <IconTiles items={GOOD_TO_KNOW} />
      </div>

      {/* Every relic and Wonder, and where it's found (owner, 24 Dec 2026) */}
      <div id="relics" className="flex scroll-mt-6 flex-col gap-3">
        <h2>Relics and Wonders</h2>
        <p>Find them, keep them, use them at the right moment. Here is what each one does.</p>
        <ItemGuide />
      </div>

      {COINS_FREE && (
        <section id="free-coins" className="flex scroll-mt-6 flex-col gap-3 rounded-2xl bg-[#1E9E62]/15 p-4 ring-1 ring-[#3DD68C]">
          <h2>🎁 Coins are free during launch</h2>
          <ol className="list-decimal pl-5">
            <li>Tap your <b>coins</b> (the one marked <b>FREE</b>) and pick any pack.</li>
            <li>In the Paystack window, tick <b>Success</b>.</li>
            <li>Tap <b>Pay</b>. It shows a naira price, but <b>nothing is charged</b> and you need no card. Your coins arrive straight away.</li>
          </ol>
          <Image
            src={freeCoinsPaystack}
            alt="The Paystack window: tick Success, then tap the green Pay button"
            className="h-auto w-full max-w-md rounded-xl ring-1 ring-line"
            sizes="(max-width: 480px) 100vw, 448px"
          />
        </section>
      )}

      <div className="flex flex-wrap gap-3">
        <Link href="/lobby" className="inline-flex h-12 items-center rounded-2xl bg-gold px-6 font-bold text-ink hover:bg-gold-hover">
          Go to the hunt
        </Link>
        <Link href="/rules" className="inline-flex h-12 items-center rounded-2xl border-[1.5px] border-line px-5 font-bold hover:border-muted">
          Hunt rules
        </Link>
      </div>

      <details className="group rounded-2xl bg-ink-2 p-4 ring-1 ring-line/60 [&>section]:mt-2">
        <summary className="cursor-pointer list-none font-bold text-gold">
          <span className="group-open:hidden">Prefer to read? Open the full guide ▾</span>
          <span className="hidden group-open:inline">The full guide ▴</span>
        </summary>

        <section>
          <h2>1. Join before it starts</h2>
          <ul>
            <li>Press <b>Join the hunt</b> in the lobby. It&apos;s free, and it saves your place.</li>
            <li>Nobody can open a key before the start time, so joining early gives nobody a head start. The lobby counts down to the start.</li>
            <li>While you wait, choose your look and, if you like, start or join a clan with friends.</li>
          </ul>
        </section>

        <section>
          <h2>2. Read the scroll</h2>
          <ul>
            <li>When the hunt opens, tap the <b>scroll</b> on the map. Its first page tells you the story and gives the first riddle.</li>
            <li>Each riddle points to <b>one real place</b> in the hunt&apos;s area (the hunt&apos;s card says where: the whole world, a country or a state). It also warns you off the wrong places nearby. Read every line: the trick is in the wording.</li>
            <li>When you find a key, the next page of the scroll opens with the next riddle.</li>
          </ul>
        </section>

        <section>
          <h2>3. Travel the map</h2>
          <ul>
            <li>Search for a place, or tap the map, and travel there: walk, cycle, ride or drive, or take a taxi, okada, bus, train or plane.</li>
            <li>Walking and cycling use <b>energy</b>. When it runs low, rest (faster at a park or somewhere to eat).</li>
            <li><b>Coins</b> pay for rides, tickets, fuel and repairs. You start with some and earn more as you play.</li>
            <li>Roads have traffic, flat tyres and other surprises, so plan your route.</li>
          </ul>
        </section>

        <section>
          <h2>4. Find the right spot</h2>
          <ul>
            <li>At the place, you&apos;re in the key&apos;s own small street or square, with a few buildings and open spots.</li>
            <li>The riddle&apos;s last lines tell you where the treasure is: <i>search</i> a building (walk into it), or <i>dig</i> at an open spot. A metal detector from the shop beeps faster as you get closer.</li>
            <li>Wrong buildings can hold coins, or nothing, or a <b>trap</b> that costs you time and energy. The places the riddle warns you about are traps too.</li>
          </ul>
        </section>

        <section>
          <h2>5. Open the chest</h2>
          <ul>
            <li>Each lock is a quick puzzle against the clock: a word ladder, flags, logos, a grammar fix, countries by a letter, and more.</li>
            <li>A wrong answer lets you try again while the clock runs. <b>Run out of time and you are thrown about 2 km away</b>: travel back, and a new puzzle waits.</li>
            <li>Open it and the key is yours. On to the next page of the scroll.</li>
          </ul>
        </section>

        <section>
          <h2>6. Win</h2>
          <ul>
            <li>The first hunters to collect <b>every</b> key win, in the order our server records them. The hunt&apos;s card shows the prize and how many winners there are.</li>
            <li>Hunts run in set hours, Lagos time. Outside them the hunt rests and your progress waits for you.</li>
            <li>Winners get an email with a prize code. To claim, share your hunt card on your socials and reply with the link. The <Link href="/rules" className="text-gold">hunt rules</Link> explain who can win, fair play and how prizes are paid.</li>
          </ul>
        </section>

        <section>
          <h2>Supply drops</h2>
          <ul>
            <li>During a live hunt, a <b>supply drop</b> falls somewhere in the hunt&apos;s area, far from everyone: each time the leader opens a new chapter, and at random times in between. Everyone sees where it lands and which orb is inside: a column of light on the map. Every major orb (the Wonders, the Lockdown Orb, the Rain Charm and the Tracker) comes only from drops, so everyone has the same chance at them.</li>
            <li>Get within 55 m and open it: <b>3 puzzles in a row</b>. The first hunter to solve all 3 takes the orb, theirs to use until the hunt ends. Run out of time and you&apos;re thrown about 2 km away (the puzzles you solved still count).</li>
            <li>Others racing for it? Challenge one to a <b>duel</b> at the drop. The loser&apos;s drop puzzles are wiped and they&apos;re thrown 2 km away.</li>
          </ul>
        </section>

        <section>
          <h2>Tips</h2>
          <ul>
            <li>Solve the riddle before you set off: a long trip to the wrong place costs more than a minute&apos;s thinking.</li>
            <li>Keep some coins for a ride and some energy for the last walk.</li>
            <li>Talking riddles over with friends is allowed. One account each, and no bots.</li>
          </ul>
        </section>
      </details>
    </LegalPage>
  );
}
