import type { Metadata } from "next";
import Link from "next/link";
import { LegalPage } from "@/components/LegalPage";

export const metadata: Metadata = {
  title: "How to play · Loota",
  description: "How a Loota treasure hunt works: read the story, crack the riddle, travel the map, open the chest, first to every key wins.",
};

/**
 * How to play (owner, 18 Dec 2026: "include the how to play, the rules, link in the lobby, so as they wait, they
 * understand it"): the hunt in plain steps, for players waiting for the Christmas hunt to open.
 */
export default function HowToPlayPage() {
  return (
    <LegalPage
      path="/how-to-play"
      title="How to play"
      updated="18 December 2026"
      intro={
        <p>
          A Loota hunt is a story that hides real places. Crack each riddle, travel there on the game&apos;s map, open the chest and
          take the key. The first hunters to collect every key win the prize. You play on your phone or computer: you never go
          anywhere in person.
        </p>
      }
    >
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
          <li>Each riddle points to <b>one real place</b> in the hunt&apos;s area (for the Christmas hunt, somewhere in Lagos State). It also warns you off the wrong places nearby. Read every line: the trick is in the wording.</li>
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
          <li>Run out of time and the lock jams for 30 seconds, then gives you a new puzzle.</li>
          <li>Open it and the key is yours. On to the next page of the scroll.</li>
        </ul>
      </section>

      <section>
        <h2>6. Win</h2>
        <ul>
          <li>The first hunters to collect <b>every</b> key win, in the order our server records them. The hunt&apos;s card shows the prize and how many winners there are.</li>
          <li>Hunts run in set hours, Lagos time. Outside them the hunt rests and your progress waits for you.</li>
          <li>Winners get an email with a prize code to claim with. The <Link href="/rules" className="text-gold">hunt rules</Link> explain who can win, fair play and how prizes are paid.</li>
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
    </LegalPage>
  );
}
