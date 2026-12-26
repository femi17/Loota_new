/**
 * More typed puzzles (owner, 26 Dec 2026: "add every one of them"): Name the Characteristics (the owner's own idea: "give
 * a word, CAT, and the player types things about it: meow, milk, kitten, jump…"), Scrambled Sentences (tap the words
 * into order), the Mini Crossword (each word typed in turn, the crossings filling in) and the Logic Grid (three people,
 * clues, who has what). Asked one at a time like the other typed puzzles (typed.ts).
 */
import type { Rng } from "./rng.ts";
import type { TypedItem } from "./names.ts";
import { WORD_BANKS } from "./bank-words.ts";
import { CAPITALS } from "./bank-capitals.ts";
import { KNOWLEDGE_BANKS } from "./bank-knowledge.ts";

type Q = { item: TypedItem; answers: string[] };
const pick = <T,>(rng: Rng, list: readonly T[]) => list[rng.int(list.length)];

// ——— Name the Characteristics ———
/** [what it is shown as, the words that count]. Generous lists: anything a fair player would say about it. */
const TRAITS: [string, string][] = [
  ["🐱 CAT", "meow miaow purr purrs whiskers whisker milk kitten kittens fur furry tail claws claw mouse mice pet paws paw scratch scratches jump jumps nap naps sleep sleeps fish lion tiger feline cute hunt hunts night eyes litter ball yarn wool soft lick licks climb climbs pounce hiss hisses tabby fluffy agile curious independent lazy playful lap rat rats grooming groom whiskered"],
  ["🐶 DOG", "bark barks woof puppy puppies pup bone bones tail wag wags fetch loyal pet paws paw fur furry leash lead walk walks guard guards sniff sniffs nose bite bites growl growls friend kennel collar run runs lick licks dig digs chew chews ball play playful hound howl howls fluffy cute smart obedient sit stay"],
  ["🐘 ELEPHANT", "trunk tusks tusk ivory big huge large heavy grey gray ears ear africa african asia asian herd memory calf calves trumpet trumpets savanna jungle mammal heavyweight tall wrinkled wrinkly skin water bath mud peanuts leaves grass slow strong gentle zoo circus safari endangered wise"],
  ["🌞 SUN", "hot heat light bright star yellow day daytime shine shines sunshine summer warm warmth solar energy rays ray sky burn burns sunburn sunrise sunset rise rises set sets orange gas fire round centre center planets gravity tan vitamin dawn noon east west beach glow glows huge"],
  ["🌧️ RAIN", "wet water drops drop drip clouds cloud umbrella puddle puddles storm storms thunder lightning flood floods grey gray cold season rainy drizzle shower showers raincoat wellies boots splash pour pours falls fall sky rainbow farm farmers crops plants grow puddles mud muddy weather"],
  ["⚽ FOOTBALL", "goal goals ball kick kicks penalty pitch field team teams player players referee ref whistle score scores striker keeper goalkeeper defender midfielder fans fan stadium match game league cup world cup boots jersey shirt corner offside foul card red yellow header pass passes dribble net post win draw lose coach"],
  ["📱 PHONE", "call calls ring rings text texts message messages screen apps app camera photos photo battery charge charger charging internet wifi data contact contacts touch smart smartphone mobile cell selfie games music video videos signal sim keyboard chat chats whatsapp email alarm clock torch calendar notifications vibrate"],
  ["🏫 SCHOOL", "teacher teachers pupils pupil students student class classroom lesson lessons book books exam exams test tests homework uniform bell desk desks chalk board blackboard whiteboard learn learning read write maths english science break lunch playground principal headteacher friends grade grades marks pen pencil bag assembly library holidays"],
  ["🍚 RICE", "grain grains white brown boil boiled cook cooked pot jollof fried food eat eaten plate bowl asia china india paddy paddies field fields farm farmer water starch carbs carbohydrate sack bag kernels sticky steam steamed curry beans stew pilau pilaf biryani sushi risotto chopsticks spoon cheap staple"],
  ["🌳 TREE", "leaf leaves branch branches trunk roots root bark wood wooden green tall shade forest forests fruit fruits seed seeds grow grows oxygen bird birds nest nests climb timber paper oak palm mango apple rings old tall plant plants sap acorn twig twigs log logs axe cut forest jungle"],
  ["🚗 CAR", "wheels wheel tyres tires engine drive drives driver road roads fuel petrol diesel horn seat seats seatbelt steering door doors brakes brake gear gears fast speed garage park parking traffic boot bonnet windscreen mirror mirrors lights travel taxi motor key keys race racing electric battery"],
  ["🐔 CHICKEN", "egg eggs hen hens rooster cock cockerel chick chicks feather feathers beak wings wing cluck clucks crow crows farm coop peck pecks corn grain meat fried soup stew bird poultry lay lays nest comb claws legs drumstick roast pepper"],
  ["🌊 SEA", "water salt salty waves wave fish blue beach sand shore ship ships boat boats swim swimming sail sailing deep ocean tide tides shark sharks whale whales coral island islands sailor sailors storm horizon shells shell crab crabs octopus seaweed surf surfing coast port harbour harbor"],
  ["🎂 BIRTHDAY", "cake candles candle party presents present gifts gift balloons balloon song sing happy age older card cards friends family celebrate celebration wish wishes blow surprise year years hat hats dance music food sweets ice cream invite invitation"],
  ["🏥 HOSPITAL", "doctor doctors nurse nurses patient patients sick ill bed beds ward wards medicine drugs pills injection surgery operation ambulance emergency x ray xray blood test tests clinic care heal healing pain stethoscope bandage wheelchair visit visitors baby babies born"],
  ["🍕 PIZZA", "cheese tomato dough crust slice slices oven italy italian round pepperoni toppings topping mushrooms olives delivery box hot sauce bake baked baking flat ham onions pepper peppers chicken order takeaway mozzarella basil restaurant party"],
  ["❄️ SNOW", "cold white ice frozen freeze winter flakes flake snowflake snowflakes snowman snowball snowballs ski skiing sledge sled mountains mountain frost cold boots gloves scarf melt melts christmas blizzard avalanche north pole polar penguin igloo"],
  ["🦁 LION", "roar roars mane king jungle savanna africa big cat cats pride hunt hunts hunter meat prey zebra cubs cub claws teeth fierce brave strong golden yellow tail lioness safari predator carnivore zoo"],
  ["📚 BOOK", "pages page read reading reader story stories author writer words cover chapter chapters library paper print printed novel title spine bookmark shelf shop learn knowledge fiction nonfiction poems poetry ink letters school study textbook kindle hardback paperback"],
  ["🍌 BANANA", "yellow fruit peel skin monkey monkeys sweet soft long curved tree bunch bunches potassium plantain ripe green brown spots smoothie split bread breakfast tropical slippery"],
  ["✈️ PLANE", "fly flies flying sky wings wing pilot pilots airport airports passenger passengers travel ticket tickets seat seats engine engines jet clouds cloud takeoff landing land lands runway luggage baggage suitcase holiday cabin crew steward stewardess hostess fast high window abroad trip"],
  ["🐝 BEE", "buzz buzzes honey hive hives sting stings stinger flower flowers pollen nectar queen worker workers wax yellow black stripes wings insect busy colony swarm"],
  ["🥭 MANGO", "fruit sweet yellow orange green juicy juice tree trees seed stone ripe tropical summer india africa smoothie peel skin pulp soft delicious fibrous"],
  ["⏰ CLOCK", "time tick tock ticks hands hand hour hours minute minutes second seconds alarm wall face numbers twelve round watch battery wake bell ring rings morning early late midnight noon"],
  ["👑 KING", "crown throne palace queen prince princess royal rule rules ruler kingdom castle power rich gold robe sceptre scepter subjects court knight knights servants majesty reign oba emir chief army land"],
  ["🌙 MOON", "night sky white round full crescent half new light stars star orbit earth astronaut astronauts space craters crater tide tides month phases dark shine silver lunar wolf howl rocket apollo"],
  ["💧 WATER", "drink drinks wet liquid clear rain river rivers sea ocean lake ice steam thirst thirsty tap bottle glass swim swimming wash washing clean h2o life fish boil cold flow flows wave waves pure well rain"],
  ["🎸 GUITAR", "strings string music play plays playing song songs rock band bands chords chord strum strums acoustic electric pick plectrum frets fret neck sound amp amplifier tune tuning musician sing concert stage bass"],
  ["🐟 FISH", "swim swims water sea river lake fins fin scales gills tail bones bubbles net nets hook fishing fisherman bait catch tank aquarium pond salmon tuna shark ocean pet food fry fried grilled smoked stew"],
  ["🔥 FIRE", "hot heat burn burns burning flame flames smoke ash ashes wood light red orange yellow match matches cook cooking camp campfire danger firefighter fireman alarm warm warmth spark sparks fuel coal oxygen candle"],
  ["🏠 HOUSE", "home roof roofs door doors window windows room rooms wall walls bed bedroom kitchen family live living rent build built brick bricks key keys garden yard floor stairs gate fence address shelter cozy cosy safe warm sleep sleeps comfort furniture chair table sofa landlord mortgage owner neighbour neighbor street"],
  ["🚌 BUS", "wheels wheel driver drivers passenger passengers seat seats stop stops station fare fares ticket tickets road roads travel trip journey school route routes ride rides big yellow red long transport public city town horn engine diesel fuel late queue crowded crowd conductor window windows door doors stand standing danfo"],
  ["🍞 BREAD", "flour wheat yeast bake bakes baked baking baker bakery oven loaf loaves slice slices toast toaster butter jam sandwich crust soft brown white sliced breakfast dough knead rise rises sugar salt fresh warm eat food carbs carbohydrate bun buns roll rolls agege tea egg eggs"],
  ["🐄 COW", "moo moos milk milking dairy farm farmer farmers grass graze grazes field cattle beef meat calf calves bull bulls horns horn udder hooves hoof tail barn herd cheese butter leather big heavy slow spots spotted chew chews cud mammal fulani eat eats meadow"],
  ["🐍 SNAKE", "hiss hisses hissing slither slithers scales scaly venom venomous poison poisonous bite bites fangs fang long reptile cobra python mamba viper skin shed sheds tongue forked eggs grass coil coils crawl crawls cold blooded dangerous scary rattle rattlesnake squeeze prey mouse mice rat legless sly"],
  ["💻 COMPUTER", "keyboard mouse screen monitor laptop internet email emails type typing program programs software code coding games game files file data click clicks memory chip chips electric electricity power battery charger work office windows apple mac google browse browsing download upload wifi printer fast smart digital desk tech technology virus"],
  ["🌈 RAINBOW", "colours colors colour color red orange yellow green blue indigo violet purple seven sky rain sun sunlight arc arch bow light prism beautiful bright pretty after storm clouds cloud water drops droplets curved gold pot leprechaun wish wishes magic hope pride stripes"],
  ["👶 BABY", "cry cries crying nappy nappies diaper diapers milk bottle bottles feed feeds sleep sleeps sleeping crawl crawls cute small tiny little mother mum mom father dad parents born birth newborn infant cradle cot pram stroller toys toy rattle laugh smile giggle soft teeth teething mama dada wash bath"],
  ["🚲 BICYCLE", "wheels wheel pedal pedals chain ride rides riding bike bikes cycle cycling cyclist seat saddle handlebars brakes brake bell helmet tyre tyres tire tires spokes gears gear balance fast exercise race racing road path pump puncture kids fun green two"],
  ["🥚 EGG", "chicken hen hens shell shells yolk yolks white boil boiled fry fried scrambled omelette omelet breakfast nest lay lays laid hatch hatches chick chicks bird birds crack cracks protein oval round fragile cook cooking bake cake food easter basket fresh dozen crate"],
  ["🍫 CHOCOLATE", "sweet sugar cocoa cacao bar bars brown dark milk white melt melts melting candy dessert cake cakes treat treats delicious yummy tasty snack eat valentine gift gifts ghana ivory cream hot drink box sweets bean beans fat fattening chew bitter"],
  ["🎵 MUSIC", "song songs sing sings singing singer singers dance dancing beat beats rhythm melody tune tunes notes note sound sounds radio play plays listen listening band bands concert concerts drum drums guitar piano lyrics album albums artist artists loud quiet afrobeats jazz pop rap hiphop gospel reggae headphones speaker dj"],
  ["🐒 MONKEY", "banana bananas tree trees climb climbs climbing swing swings jungle forest tail tails cheeky funny clever smart play playful jump jumps primate ape apes mammal fur hairy zoo baby chimp chimpanzee gorilla baboon noisy noise screech fruit nuts mischief mischievous grooming groom hands"],
  ["🏖️ BEACH", "sand sea ocean waves wave water swim swimming sun sunny hot holiday holidays vacation shells shell towel umbrella sunscreen sunbathe surf surfing boat boats palm palms coconut coast shore tide tides fish crab crabs swimsuit relax fun football volleyball castle castles bar seagull seagulls"],
  ["👟 SHOE", "feet foot laces lace sole soles heel heels walk walks walking run running wear wears pair pairs leather sneaker sneakers trainer trainers boot boots sandal sandals socks sock size sizes shop polish shine buckle comfortable new old smelly step steps tie tied fashion"],
];
// What counts as the same word: lower case, letters only; a plural (cats → cat) or "-ing" form counts too.
export function traitRight(set: unknown[], typed: string): boolean {
  const t = typed.toLowerCase().replace(/[^a-z ]/g, "").trim().replace(/\s+/g, " ");
  if (!t) return false;
  const words = new Set(set.map(String));
  const forms = [t, t.replace(/ /g, ""), t.replace(/ies$/, "y"), t.replace(/es$/, ""), t.replace(/s$/, ""), t.replace(/ing$/, ""), t.replace(/ing$/, "e")];
  return forms.some((f) => f.length >= 2 && words.has(f));
}
export function makeTraits(rng: Rng, count: number, level: number, penalty?: (q: TypedItem) => number): Q[] {
  const make = ([shown, words]: [string, string]): Q[] =>
    Array.from({ length: count }, (_, k) => ({
      item: { clue: `Type one word about it: what it is, does, has, eats or sounds like. Word ${k + 1} of ${count}, each different.`, big: shown },
      answers: ["#set", ...words.split(" ")],
    }));
  void level;
  // A subject they have not had first (the first question's key, as puzzleItems gives it)
  const order = rng.shuffle(TRAITS).map(make);
  const sorted = penalty ? [...order].sort((a, b) => penalty(a[0].item) - penalty(b[0].item)) : order;
  return sorted[0];
}

export const TRAIT_BANK = TRAITS;

// ——— Scrambled Sentences ———
// The proverbs, whole: their order is fixed, so only one way is right
const proverbsWhole = (level: number) =>
  (level >= 3 ? WORD_BANKS.proverbs.hard : WORD_BANKS.proverbs.mid).map((e) => String(e[2]).replace("___", e[1][0]).replace(/[.,!?;:]+$/, ""));
export function makeSentence(rng: Rng, level: number): Q {
  const sentence = pick(rng, proverbsWhole(level));
  const words = sentence.split(/\s+/);
  let mixed = words;
  for (let k = 0; k < 20 && mixed.join(" ") === words.join(" "); k++) mixed = rng.shuffle(words);
  return {
    item: { clue: "Tap the words in the right order to make a well-known saying (or type it).", chips: mixed },
    answers: ["!exact", sentence],
  };
}

// ——— Mini Crossword ———
type ClueWord = { word: string; clue: string };
const clueWords: (ClueWord[] | null)[] = [null, null];
/** Words with clues: the easier banks for keys 1–2, all of them from key 3. */
function crosswordWords(level: number): ClueWord[] {
  const hard = level >= 3 ? 1 : 0;
  const kept = clueWords[hard];
  if (kept) return kept;
  const out: ClueWord[] = [];
  const add = (w: string, clue: string) => {
    const word = w.toUpperCase();
    if (/^[A-Z]{3,7}$/.test(word) && !out.some((o) => o.word === word)) out.push({ word, clue });
  };
  for (const e of [...WORD_BANKS.opposites.mid, ...(hard ? WORD_BANKS.opposites.hard : [])]) add(e[1][0], `Opposite of ${String(e[2]).toLowerCase()}`);
  for (const e of [...CAPITALS.mid, ...(hard ? CAPITALS.hard : [])]) if (!/trick/.test(e[0])) add(e[1][0], e[0].replace("What is the capital of ", "Capital of ").replace(/\?$/, ""));
  for (const e of [...KNOWLEDGE_BANKS.animals.mid]) add(e[1][0], e[0].replace(/\?$/, ""));
  for (const e of [...KNOWLEDGE_BANKS.science.mid]) add(e[1][0], e[0].replace(/\?$/, ""));
  clueWords[hard] = out;
  return out;
}
export type CrossWord = { r: number; c: number; down: boolean; len: number; n: number };
export function makeCrossword(rng: Rng, level: number): Q[] {
  const words = crosswordWords(level);
  const downs = level >= 3 ? 3 : 2;
  for (let attempt = 0; attempt < 400; attempt++) {
    const across = pick(rng, words.filter((w) => w.word.length >= (downs === 3 ? 6 : 5)));
    const len = across.word.length;
    // Columns for the down words, two or more apart, so they never touch
    const cols = rng.shuffle(Array.from({ length: len }, (_, k) => k)).filter((c, _, all) => all.indexOf(c) >= 0);
    const chosen: number[] = [];
    for (const c of cols) if (chosen.length < downs && chosen.every((x) => Math.abs(x - c) >= 2)) chosen.push(c);
    if (chosen.length < downs) continue;
    chosen.sort((a, b) => a - b);
    const used = new Set([across.word]);
    const placed: { w: ClueWord; col: number; at: number }[] = [];
    for (const col of chosen) {
      const letter = across.word[col];
      const fits = rng.shuffle(words.filter((w) => !used.has(w.word) && w.word.length >= 3 && w.word.length <= 6 && w.word.includes(letter)));
      const w = fits[0];
      if (!w) break;
      const spots = [...w.word].map((ch, i) => (ch === letter ? i : -1)).filter((i) => i >= 0);
      placed.push({ w, col, at: pick(rng, spots) });
      used.add(w.word);
    }
    if (placed.length < downs) continue;
    const top = Math.max(...placed.map((p) => p.at));
    const height = Math.max(...placed.map((p) => top - p.at + p.w.word.length), top + 1);
    if (height > 7) continue;
    // Numbered in reading order, as crosswords are
    const all = [
      { w: across, r: top, c: 0, down: false },
      ...placed.map((p) => ({ w: p.w, r: top - p.at, c: p.col, down: true })),
    ];
    const starts = [...new Set(all.map((a) => a.r * 10 + a.c))].sort((a, b) => a - b);
    const laid: (CrossWord & { w: ClueWord })[] = all.map((a) => ({ r: a.r, c: a.c, down: a.down, len: a.w.word.length, n: starts.indexOf(a.r * 10 + a.c) + 1, w: a.w }));
    laid.sort((a, b) => a.n - b.n || Number(a.down) - Number(b.down));
    const grid = { w: len, h: height, words: laid.map((x) => ({ r: x.r, c: x.c, down: x.down, len: x.len, n: x.n })) };
    return laid.map((x, k) => ({
      item: { clue: `${x.n} ${x.down ? "Down" : "Across"} (${x.len} letters): ${x.w.clue}`, cross: { ...grid, at: k } },
      answers: ["!exact", x.w.word.toLowerCase()],
    }));
  }
  throw new Error("No crossword");
}

// ——— Logic Grid ———
const NAMES = ["Ada", "Bola", "Chen", "Dami", "Emeka", "Fatima", "Kofi", "Lina", "Musa", "Nia", "Omar", "Priya", "Sam", "Tunde", "Yuki", "Zara", "Amara", "Leo"];
const SETS: { name: string; has: (x: string) => string; ask: (p: string) => string; who: (x: string) => string; items: string[] }[] = [
  { name: "pet", has: (x) => `has the ${x}`, ask: (p) => `Which pet does ${p} have?`, who: (x) => `Who has the ${x}?`, items: ["cat", "dog", "parrot", "goat", "rabbit", "tortoise"] },
  { name: "drink", has: (x) => `drinks ${x}`, ask: (p) => `What does ${p} drink?`, who: (x) => `Who drinks ${x}?`, items: ["tea", "coffee", "juice", "milk", "water", "cocoa"] },
  { name: "colour", has: (x) => `likes ${x}`, ask: (p) => `Which colour does ${p} like?`, who: (x) => `Who likes ${x}?`, items: ["red", "blue", "green", "yellow", "purple", "white"] },
  { name: "sport", has: (x) => `plays ${x}`, ask: (p) => `Which sport does ${p} play?`, who: (x) => `Who plays ${x}?`, items: ["football", "tennis", "chess", "basketball", "volleyball", "golf"] },
  { name: "city", has: (x) => `lives in ${x}`, ask: (p) => `Which city does ${p} live in?`, who: (x) => `Who lives in ${x}?`, items: ["Lagos", "Accra", "Paris", "Tokyo", "Cairo", "Lima"] },
];
const PERMS = [[0, 1, 2], [0, 2, 1], [1, 0, 2], [1, 2, 0], [2, 0, 1], [2, 1, 0]];
type Clue = { text: string; ok: (a: number[], b: number[]) => boolean };
export function makeLogic(rng: Rng, level: number): Q[] {
  for (let attempt = 0; attempt < 200; attempt++) {
    const people = rng.shuffle(NAMES).slice(0, 3);
    const [A, B] = rng.shuffle(SETS).slice(0, 2);
    const a = rng.shuffle(A.items).slice(0, 3), b = rng.shuffle(B.items).slice(0, 3);
    const sa = pick(rng, PERMS), sb = pick(rng, PERMS); // person i has a[sa[i]], b[sb[i]]
    // Every true clue of a few kinds
    const clues: Clue[] = [];
    for (let i = 0; i < 3; i++)
      for (let j = 0; j < 3; j++) {
        if (sa[i] === j) clues.push({ text: `${people[i]} ${A.has(a[j])}.`, ok: (x) => x[i] === j });
        else clues.push({ text: `${people[i]} doesn't ${A.has(a[j]).replace(/^has/, "have").replace(/^drinks/, "drink").replace(/^likes/, "like").replace(/^plays/, "play").replace(/^lives/, "live")}.`, ok: (x) => x[i] !== j });
        if (sb[i] === j) clues.push({ text: `${people[i]} ${B.has(b[j])}.`, ok: (_x, y) => y[i] === j });
        else clues.push({ text: `${people[i]} doesn't ${B.has(b[j]).replace(/^has/, "have").replace(/^drinks/, "drink").replace(/^likes/, "like").replace(/^plays/, "play").replace(/^lives/, "live")}.`, ok: (_x, y) => y[i] !== j });
      }
    for (let j = 0; j < 3; j++)
      for (let k = 0; k < 3; k++) {
        const same = sa.findIndex((v) => v === j) === sb.findIndex((v) => v === k);
        const text = same ? `The person who ${A.has(a[j])} ${B.has(b[k])}.` : `The person who ${A.has(a[j])} doesn't ${B.has(b[k]).replace(/^has/, "have").replace(/^drinks/, "drink").replace(/^likes/, "like").replace(/^plays/, "play").replace(/^lives/, "live")}.`;
        clues.push({ text, ok: (x, y) => (x.findIndex((v) => v === j) === y.findIndex((v) => v === k)) === same });
      }
    // No plain "X has the cat" at the hardest keys: only the roundabout ones
    const pool = rng.shuffle(level >= 3 ? clues.filter((c) => / doesn't |^The person/.test(c.text)) : clues);
    const solutions = (cs: Clue[]) => PERMS.flatMap((x) => PERMS.filter((y) => cs.every((c) => c.ok(x, y))).map((y) => [x, y])).length;
    const chosen: Clue[] = [];
    for (const c of pool) {
      if (solutions(chosen) === 1) break;
      if (solutions([...chosen, c]) < solutions(chosen)) chosen.push(c);
    }
    if (solutions(chosen) !== 1) continue;
    for (let k = chosen.length - 1; k >= 0; k--) {
      const without = chosen.filter((_, i) => i !== k);
      if (solutions(without) === 1) chosen.splice(k, 1);
    }
    if (chosen.length > 6) continue;
    const big = chosen.map((c) => `• ${c.text}`).join("\n");
    // Three questions: who has one thing, what one person has of the other kind, and one more
    const p1 = rng.int(3), p2 = (p1 + 1 + rng.int(2)) % 3, j = rng.int(3);
    const asks: [string, string][] = [
      [A.who(a[j]), people[sa.indexOf(j)]],
      [B.ask(people[p1]), b[sb[p1]]],
      [A.ask(people[p2]), a[sa[p2]]],
    ];
    return asks.map(([q, ans]) => ({ item: { clue: `${people.join(", ")}: each has one ${A.name} and one ${B.name}, all different. ${q}`, big }, answers: [ans.toLowerCase()] }));
  }
  throw new Error("No logic grid");
}
