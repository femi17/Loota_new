/**
 * Brain Teasers (owner, 26 Dec 2026: "Make sure our puzzle are game teasers… I mean brain teasers"): trick questions
 * that need a moment's thought, not something already known. The answer is typed; a few ways of saying it count
 * ("5", "five", "5 coins"), and a small slip in a long word is forgiven. Asked one at a time, checked on the server.
 * Prices are in "coins" (Loota plays as the player's country: no one country's money).
 */
import { seeded } from "./rng.ts";

/** [the question, the answers that count]. An answer starting "~" counts when the typed words include it. */
type Teaser = [string, string[]];

/** Keys 1 and 2. */
const MID: Teaser[] = [
  ["A bat and a ball cost 110 coins together. The bat costs 100 coins more than the ball. How many coins is the ball?", ["5"]],
  ["How many months of the year have 28 days?", ["12", "all", "all of them", "every month"]],
  ["What has keys but can't open a single lock?", ["piano", "keyboard"]],
  ["What gets wetter the more it dries?", ["towel"]],
  ["What has hands but can't clap?", ["clock", "watch"]],
  ["If you have me, you want to share me. If you share me, you no longer have me. What am I?", ["secret"]],
  ["What goes up but never comes down?", ["age", "your age"]],
  ["What has a neck but no head?", ["bottle"]],
  ["What can you catch but never throw?", ["cold", "a cold", "flu"]],
  ["What has many teeth but never bites?", ["comb", "zip", "zipper", "saw"]],
  ["The more you take, the more you leave behind. What are they?", ["footsteps", "steps", "footprints"]],
  ["What has one eye but cannot see?", ["needle"]],
  ["A farmer has 17 goats. All but 9 run away. How many goats are left?", ["9"]],
  ["How many times can you take 5 away from 25?", ["1", "once"]],
  ["Which word is spelled wrong in every dictionary?", ["wrong"]],
  ["Sam's mother has three children: April, May and one more. What is the third child's name?", ["sam"]],
  ["Mary's father has five daughters: Nana, Nene, Nini and Nono. What is the fifth daughter's name?", ["mary"]],
  ["What is full of holes but still holds water?", ["sponge"]],
  ["What runs but never walks, and has a mouth but never talks?", ["river"]],
  ["If two is company and three is a crowd, what are four and five?", ["9"]],
  ["Which weighs more: a kilogram of iron or a kilogram of feathers? Type iron, feathers or same.", ["same", "neither", "equal", "both", "they are the same", "same weight"]],
  ["What comes once in a minute, twice in a moment, but never in a thousand years?", ["m", "letter m", "the letter m"]],
  ["What has a head and a tail but no body?", ["coin"]],
  ["Which building has the most stories?", ["library"]],
  ["What is so fragile that just saying its name breaks it?", ["silence"]],
  ["What travels all around the world while staying in one corner?", ["stamp", "postage stamp"]],
  ["What begins with T, ends with T, and has T in it?", ["teapot"]],
  ["I'm tall when I'm young and short when I'm old. What am I?", ["candle"]],
  ["There are 3 mangoes and you take away 2. How many mangoes do you have?", ["2"]],
  ["Multiply together all the numbers on a phone's keypad. What do you get?", ["0", "zero"]],
  ["What has words but never speaks?", ["book"]],
  ["What kind of room has no doors and no windows?", ["mushroom"]],
  ["What gets bigger the more you take away from it?", ["hole"]],
  ["What belongs to you, but other people use it more than you do?", ["name", "your name", "my name"]],
  ["Forward I am heavy, but backward I am not. What am I?", ["ton"]],
  ["Which word becomes shorter when you add two letters to it?", ["short"]],
  ["What starts with an E, ends with an E, but has only one letter in it?", ["envelope"]],
  ["Divide 30 by half and add 10. What do you get?", ["70"]],
  ["You're running a race and pass the person in second place. What place are you in now?", ["2", "second", "2nd", "second place"]],
  ["What has 13 hearts but no other organs?", ["deck of cards", "pack of cards", "cards", "deck", "playing cards"]],
  ["What has cities but no houses, and rivers but no water?", ["map"]],
  ["What goes through towns and over hills but never moves?", ["road"]],
  ["An electric train is going south. Which way does its smoke blow?", ["~no smoke", "none", "nowhere", "no way", "~doesnt", "~has no smoke", "~electric"]],
  ["What has a thumb and four fingers but isn't alive?", ["glove"]],
  ["What has to be broken before you can use it?", ["egg"]],
  ["Three doctors say Kofi is their brother. Kofi says he has no brothers. What are the doctors to Kofi?", ["sisters", "his sisters"]],
  ["What is always in front of you but can never be seen?", ["future", "the future"]],
  ["What can you break without ever touching it?", ["promise", "silence", "a promise"]],
  ["What has legs but never walks?", ["table", "chair", "bed", "stool"]],
  ["What is black when you buy it, red when you use it, and grey when you throw it away?", ["charcoal", "coal"]],
];

/** From Key 3. */
const HARD: Teaser[] = [
  ["A clock strikes 6 times in 5 seconds. How many seconds does it take to strike 12 times?", ["11"]],
  ["A boy has as many sisters as brothers, but each sister has only half as many sisters as brothers. How many children are in the family?", ["7"]],
  ["A lily pad doubles in size every day. It covers the whole pond on day 48. On which day did it cover half the pond?", ["47", "day 47"]],
  ["5 machines make 5 phones in 5 minutes. How many minutes would 100 machines take to make 100 phones?", ["5"]],
  ["I am an odd number. Take away one letter and I become even. What number am I?", ["7", "seven"]],
  ["\"Brothers and sisters I have none, but that man's father is my father's son.\" Who is in the picture?", ["son", "my son", "his son", "the son"]],
  ["How many times does the digit 1 appear when you write the numbers 1 to 20?", ["12"]],
  ["You write every number from 1 to 100. How many times do you write the digit 9?", ["20"]],
  ["A snail climbs 3 metres up a 10-metre wall each day and slips back 2 metres each night. On which day does it reach the top?", ["8", "day 8"]],
  ["Two fathers and two sons go fishing. Each catches one fish, and only 3 fish are caught. How many people went fishing?", ["3"]],
  ["Which 7-letter word holds hundreds of letters?", ["mailbox", "postbox", "letterbox"]],
  ["A doctor gives you 3 pills: take one every half hour. How many minutes until they're all gone?", ["60"]],
  ["How much soil is in a hole 3 metres deep and 2 metres wide?", ["0", "none", "no soil", "nothing"]],
  ["3 cats catch 3 mice in 3 minutes. How many cats would catch 100 mice in 100 minutes?", ["3"]],
  ["There are 12 fish in a tank. Half of them drown. How many fish are left?", ["12"]],
  ["What occurs once in a year, twice in a week, and never in a day?", ["e", "letter e", "the letter e"]],
  ["What letter comes next: O, T, T, F, F, S, S, E, …?", ["n", "letter n"]],
  ["What letter comes next: J, F, M, A, M, J, J, …?", ["a", "letter a"]],
  ["What letter comes next: M, T, W, T, F, S, …?", ["s", "letter s"]],
  ["What number comes next: 1, 11, 21, 1211, 111221, …?", ["312211"]],
  ["A red house is made of red bricks, a blue house of blue bricks. What is a greenhouse made of?", ["glass"]],
  ["Before Mount Everest was found, what was the highest mountain in the world?", ["everest", "mount everest"]],
  ["Which word contains all 26 letters?", ["alphabet"]],
  ["What can go up a chimney down, but can't go down a chimney up?", ["umbrella"]],
  ["Cross out six letters from BSAINXLAENTTEARS to leave a common word. What is it?", ["banana"]],
  ["I add five to nine and get two, and I'm right. What am I counting?", ["hours", "time", "clock", "the time", "a clock", "oclock", "~hour"]],
  ["How many birthdays does the average person have?", ["1", "one"]],
  ["The more of it there is, the less you see. What is it?", ["darkness", "dark", "fog"]],
  ["A plane crashes on the border of two countries. Where are the survivors buried?", ["nowhere", "none", "no where", "~dont", "~not buried", "~alive", "~survivors"]],
  ["How many of each animal did Moses take onto the ark?", ["0", "none", "~noah"]],
  ["Which is the only number whose letters are in alphabetical order when written in English?", ["40", "forty"]],
  ["A woman shoots her husband, holds him under water, then hangs him up. That evening they go out to dinner. What is her job?", ["photographer"]],
  ["Which English word has three double letters in a row?", ["bookkeeper", "bookkeeping", "bookkeepers"]],
  ["What can you put in a bucket to make it lighter?", ["hole", "a hole"]],
  ["Which letter of the alphabet holds the most water?", ["c", "letter c"]],
  ["What number comes next: 8, 5, 4, 9, 1, 7, 6, …? (Think of their names.)", ["10"]],
  ["A father is 4 times as old as his son. In 20 years he'll be twice as old. How old is the son now?", ["10"]],
  ["I'm a 3-digit number. My tens digit is 5 more than my ones digit, and my hundreds digit is 8 less than my tens digit. What number am I?", ["194"]],
  ["Rearrange the letters of NEW DOOR to make one word. What is it?", ["one word", "oneword"]],
  ["Ten birds sit on a fence. A farmer scares one away with a shout. How many are left on the fence?", ["0", "none"]],
  ["What word has a mile between its first and last letters?", ["smiles"]],
  ["Two in a corner, one in a room, none in a house, but one in a shelter. What am I?", ["r", "letter r", "the letter r"]],
  ["What has a bottom at the top?", ["leg", "legs", "your legs"]],
  ["Using eight 8s and only adding, you can make 1000. What is the biggest number you use?", ["888"]],
];

export type TeasersPuzzle = { items: { clue: string }[] };
/** For each question, the answers that count. */
export type TeasersAnswer = string[][];

/** How many teasers, by level (index.ts reads it from names.ts). */
export function makeTeasers(seed: number, count: number, level: number, penalty?: (key: string) => number): { puzzle: TeasersPuzzle; answer: TeasersAnswer } {
  const rng = seeded(seed);
  const pool = rng.shuffle(level >= 3 ? HARD : MID);
  const picked = (penalty ? [...pool].sort((a, b) => penalty(`t:${a[0]}`) - penalty(`t:${b[0]}`)) : pool).slice(0, count);
  return { puzzle: { items: picked.map(([clue]) => ({ clue })) }, answer: picked.map(([, answers]) => answers) };
}

const NUMBERS: Record<string, string> = {
  zero: "0", one: "1", two: "2", three: "3", four: "4", five: "5", six: "6", seven: "7", eight: "8", nine: "9", ten: "10",
  eleven: "11", twelve: "12", thirteen: "13", fourteen: "14", fifteen: "15", sixteen: "16", seventeen: "17", eighteen: "18",
  nineteen: "19", twenty: "20", thirty: "30", forty: "40", fifty: "50", sixty: "60", seventy: "70", eighty: "80", ninety: "90",
  hundred: "100", thousand: "1000",
};
const UNITS = new Set(["coins", "coin", "minutes", "minute", "mins", "seconds", "second", "secs", "metres", "meters", "years", "year", "old", "children", "people", "goats", "fish", "birds", "cats", "mangoes"]);

/** Lower case, no marks or accents, "the"/"a" dropped, number words as digits ("forty seven" → "47"), units dropped. */
export function tidyTeaser(s: string): string {
  const words = s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/['’]/g, "")
    .replace(/[^a-z0-9 ]+/g, " ")
    .split(/\s+/)
    .filter(Boolean)
    .map((w) => NUMBERS[w] ?? w);
  // "forty" "7" → "47"
  const joined: string[] = [];
  for (const w of words) {
    const prev = joined[joined.length - 1];
    if (prev && /^[2-9]0$/.test(prev) && /^[1-9]$/.test(w)) joined[joined.length - 1] = String(Number(prev) + Number(w));
    else joined.push(w);
  }
  while (joined.length > 1 && /^(the|a|an|its|it|is|its|answer)$/.test(joined[0])) joined.shift();
  while (joined.length > 1 && UNITS.has(joined[joined.length - 1])) joined.pop();
  return joined.join(" ");
}

/** One letter wrong, missing or extra. */
export function nearly(a: string, b: string) {
  if (Math.abs(a.length - b.length) > 1) return false;
  let i = 0;
  while (i < a.length && i < b.length && a[i] === b[i]) i++;
  const restA = a.slice(i), restB = b.slice(i);
  return restA.slice(1) === restB.slice(1) || restA.slice(1) === restB || restA === restB.slice(1);
}

/** Is this typed answer one that counts? */
export function teaserRight(answers: unknown, typed: unknown): boolean {
  if (!Array.isArray(answers) || typeof typed !== "string") return false;
  const t = tidyTeaser(typed);
  if (!t) return false;
  return answers.some((raw) => {
    if (typeof raw !== "string") return false;
    if (raw.startsWith("~")) return ` ${t} `.includes(` ${tidyTeaser(raw.slice(1))} `) || t.replace(/ /g, "").includes(tidyTeaser(raw.slice(1)).replace(/ /g, ""));
    const a = tidyTeaser(raw);
    if (t === a || t.replace(/ /g, "") === a.replace(/ /g, "")) return true;
    return a.length >= 6 && !/\d/.test(a) && nearly(t.replace(/ /g, ""), a.replace(/ /g, "")); // a small slip in a long word
  });
}

export function checkTeasers(solution: TeasersAnswer, answer: unknown[]): boolean {
  return Array.isArray(answer) && Array.isArray(solution) && answer.length === solution.length && solution.every((s, i) => teaserRight(s, answer[i]));
}

/** For the checks: every teaser in the bank. */
export const TEASER_BANK = { mid: MID, hard: HARD };
