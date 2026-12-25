/**
 * Fun banks for the typed puzzles (owner, 26 Dec 2026): Riddles, Guess the Movie and Emoji Decoder. Films known the
 * world over, described in a line (no stills: owner's list said "clues, no stills"). "Question|answer;other answers".
 */
import type { BankEntry } from "./typed-banks.ts";

const qa = (text: string, clue?: string): BankEntry[] =>
  text
    .trim()
    .split("\n")
    .map((line) => {
      const [q, answers] = line.split("|");
      return clue ? [clue, answers.split(";"), q, false] : [q, answers.split(";")];
    });

// Not the Brain Teasers' riddles (teasers.ts): these are others
const RIDDLES_MID = qa(`
I have a face and two hands but no arms or legs. What am I?|clock;watch
I am full of keys but open no doors, and I sit on a desk. What am I?|keyboard;computer keyboard
I go up and down the stairs without moving. What am I?|stairs;staircase;carpet;banister;railing
I have a bed but never sleep, and I can run but never walk. What am I?|river
I have branches but no fruit, trunk or leaves. What am I?|bank
I am always hungry and must be fed, but if you give me water I die. What am I?|fire
I have a ring but no finger. What am I?|phone;telephone;bell
I can fly without wings and cry without eyes. What am I?|cloud;clouds
I am light as a feather, yet the strongest person can't hold me for long. What am I?|breath;your breath
I follow you all day but disappear in the dark. What am I?|shadow;your shadow
I have a tongue but cannot taste, and I'm often tied. What am I?|shoe;shoes;trainer
I get sharper the more you use me, and I live in your head. What am I?|brain;mind
I am white when I'm dirty and black when I'm clean. What am I?|blackboard;chalkboard
What can you hold in your right hand but never in your left hand?|left hand;your left hand;left elbow;your left elbow;~left
What has four legs in the morning, two at noon and three in the evening?|man;human;person;a person
I am a word of letters three; add two and fewer there will be. What word am I?|few
I have no life, but I can die. What am I?|battery;batteries
I have a spine but no bones. What am I?|book
I can be cracked, made, told and played. What am I?|joke
I am taken from a mine, shut in a wooden case, never released, yet used by almost everyone. What am I?|pencil lead;lead;graphite;pencil
I speak without a mouth and hear without ears. I come alive with wind. What am I?|echo
I have one head, one foot and four legs. What am I?|bed
At night I fill the sky, but by day I vanish. What am I?|stars;star
I have a lid, a body and a spout, and I whistle when I'm hot. What am I?|kettle
I am bought by the metre and worn by the foot. What am I?|carpet;rug
I run around the whole yard without moving. What am I?|fence;wall
I am a seed with three letters in my name. Take away the last two and I still sound the same. What am I?|pea
I can be long or short, grown or bought, painted or left bare. What am I?|nails;fingernails;nail;hair
I'm found in socks, scarves and mittens, and often in the paws of playful kittens. What am I?|wool;yarn
I have keys and a lock but open no door, and I hold songs. What am I?|piano
What has a bark but no bite?|tree
What can't talk but will reply when spoken to?|echo
I'm round and white and made of cold; when the sun comes out, I melt away. What am I?|snowball;snowman;snow
What tastes better than it smells?|tongue;your tongue
What goes in hard and dry, and comes out soft and wet?|chewing gum;gum;rice;pasta;spaghetti;noodles;beans
I have six faces but wear no makeup, and 21 eyes but cannot see. What am I?|dice;die;a dice
`);

const RIDDLES_HARD = qa(`
The man who made it doesn't want it, the man who bought it doesn't need it, and the man who uses it doesn't know it. What is it?|coffin;casket
I am the beginning of the end, and the end of time and space. What am I?|e;letter e;the letter e
The more you have of me, the less you remember. What am I?|age;old age;sleep;forgetfulness
What can travel at the speed of light but never leaves the room?|light;reflection;thought;your thoughts
I'm not alive, but I grow; I don't have lungs, but I need air. What am I?|fire
What word is pronounced the same if you take away four of its five letters?|queue
What disappears as soon as you say its name?|silence
What can fill a room but takes up no space?|light;air;sound;darkness
I turn once, what is out will not get in. I turn again, what is in will not get out. What am I?|key
What has roots that nobody sees, is taller than trees, up it goes and yet never grows?|mountain;mountains
What two things can you never eat for breakfast?|lunch and dinner;lunch and supper;dinner and lunch;supper and dinner
Feed me and I live, give me a drink and I die. What am I?|fire
What comes down but never goes up?|rain;rainfall
What room do ghosts avoid?|living room;the living room
A word I know, six letters it contains; take away my last and only twelve remains. What am I?|dozens
What has a golden head and a golden tail but no body?|coin;gold coin;a gold coin
Take one out and scratch my head, I am now black but once was red. What am I?|match;matchstick
What is the beginning of eternity, the end of time, the beginning of every end?|e;letter e;the letter e
I can be written, I can be spoken, I can be exposed, I can be broken. What am I?|news;secret;promise;code
I have married many, but have never been married. Who am I?|priest;pastor;imam;minister;registrar;officiant
What breaks yet never falls, and what falls yet never breaks?|day and night;dawn and night;day breaks night falls
The poor have it, the rich need it, and if you eat it you die. What is it?|nothing
What can run but never walks, has a mouth but never talks, has a head but never weeps?|river
`);

// The scene described, never the title's words (owner's list: "Guess the Movie (clues, no stills)")
const MOVIES_MID = qa(`
A lion cub runs away after his father dies, then returns to take back his kingdom.|the lion king;lion king
A ship hits an iceberg on its first voyage, and a rich girl falls for a poor artist.|titanic
A boy wizard with a lightning scar goes to a school of magic.|harry potter;harry potter and the philosophers stone;harry potter and the sorcerers stone
Dinosaurs brought back to life escape on an island theme park.|jurassic park;jurassic world
A clownfish father crosses the ocean to find his lost son.|finding nemo;nemo
Toys come alive when people leave the room; a cowboy is jealous of a space ranger.|toy story
A princess with icy powers shuts herself away, and her sister sets out to find her.|frozen
A king of Wakanda with a vibranium suit protects his hidden African nation.|black panther
Blue people on the moon Pandora fight humans who want their land.|avatar
A teenager bitten by a spider gets superpowers in New York.|spider-man;spiderman;spider man
A green ogre rescues a princess with the help of a talking donkey.|shrek
An archaeologist with a whip and a hat hunts for the Ark.|indiana jones;raiders of the lost ark
A farm boy becomes a Jedi to fight the Empire and Darth Vader.|star wars
A man discovers that his world is a computer program after taking a red pill.|the matrix;matrix
A billionaire builds a metal suit to escape captivity and becomes a hero.|iron man;ironman
A little alien is left on Earth and befriends a boy; he wants to phone home.|et;e.t.;e.t. the extra terrestrial;et the extra terrestrial
A great white shark terrorises a beach town.|jaws
A teenager travels back to 1955 in a car made from a DeLorean.|back to the future
A rat who loves cooking helps a young man become a chef in Paris.|ratatouille
A girl from Kansas is swept by a tornado to a land with a yellow brick road.|the wizard of oz;wizard of oz
An old man ties thousands of balloons to his house and flies away with a boy scout.|up
A Polynesian girl sails across the ocean with a demigod to return a heart.|moana
A beauty falls in love with a cursed prince turned into a beast.|beauty and the beast
A robot left to clean up an empty Earth falls in love with another robot.|wall-e;walle;wall e
The Avengers fight Thanos, who wants to wipe out half of all life.|avengers;avengers endgame;avengers infinity war;endgame;infinity war
`);

const MOVIES_HARD = qa(`
A man with short-term memory loss tattoos clues on his body to find his wife's killer.|memento
A dream thief plants an idea in a man's mind; a spinning top ends the film.|inception
A poor family in Seoul tricks its way into working for a rich family.|parasite
A boy from Mumbai's slums wins a TV quiz show and is accused of cheating.|slumdog millionaire
A lion, a witch and a wardrobe open the way into a frozen land.|narnia;the lion the witch and the wardrobe;chronicles of narnia
A mafia don's youngest son takes over the family business: "I'm gonna make him an offer he can't refuse".|the godfather;godfather
A hobbit must carry a ring to a volcano to destroy it.|the lord of the rings;lord of the rings;the fellowship of the ring;the return of the king
A slow-witted man runs across America and says life is like a box of chocolates.|forrest gump
A banker spends 19 years in prison and escapes through a tunnel.|the shawshank redemption;shawshank redemption;shawshank
A young girl, lost in a world of spirits, works in a bathhouse to save her parents who became pigs.|spirited away
Scientists travel through a wormhole near Saturn to find a new home for humanity.|interstellar
A Wall Street broker lives a wild life of money and fraud.|the wolf of wall street;wolf of wall street
A lone astronaut is left on Mars and grows potatoes to survive.|the martian;martian
A Black man visits his white girlfriend's family and discovers something terrible.|get out
A Lagos society wedding goes wildly wrong in this 2016 Nollywood comedy, one of Nigeria's biggest box-office hits.|the wedding party;wedding party
An Igbo family's story set in the Biafran war, from Chimamanda Adichie's novel.|half of a yellow sun
Dahomey's women warriors, the Agojie, fight to protect their kingdom.|the woman king;woman king
An 84-year-old Kenyan man goes to primary school to learn to read.|the first grader;first grader
A Malawian boy builds a windmill from scrap to save his village from famine.|the boy who harnessed the wind;boy who harnessed the wind
Two magicians in Victorian London try to outdo each other's trick, "The Transported Man".|the prestige;prestige
A street racer family pulls off heists with fast cars.|fast and furious;the fast and the furious;fast furious;furious 7
An insomniac starts an underground fighting club with a soap salesman.|fight club
A man raised by wolves in the Indian jungle meets a bear named Baloo.|the jungle book;jungle book
A giant gorilla is taken from Skull Island to New York and climbs the Empire State Building.|king kong
A nanny with a magic umbrella flies in to look after a London family: a spoonful of sugar helps.|mary poppins
`);

const EMOJI_MID = qa(`
🦁👑|the lion king;lion king
🕷️🧑|spider-man;spiderman;spider man
🧊👸|frozen
🚢🧊💔|titanic
🦖🏝️|jurassic park;jurassic world
🐠🔍|finding nemo;finding dory;nemo;dory
⏰💰|time is money
🍎📅👨‍⚕️|an apple a day keeps the doctor away;apple a day;an apple a day
🐦🐛🌅|the early bird catches the worm;early bird catches the worm;early bird
🌧️🐱🐶|raining cats and dogs;its raining cats and dogs
🔥🎆|fireworks;firework
☀️🌻|sunflower;sunflowers
🏠🔑|house key;home key;housekey
🍿🎬|movie night;cinema;movies;popcorn and movie
🎂🎉|birthday party;happy birthday;birthday
🌙🍯|honeymoon
⭐🐟|starfish
🔥🚒|firefighter;fire engine;fire truck;fireman
👑🌍|king of the world;queen of the world
🧙‍♂️💍|lord of the rings;the lord of the rings
👻🔫|ghostbusters
🌊🏄|surfing;surf;surfer
🎄🎅|christmas;father christmas;santa
⚽🏆|world cup;football trophy;champions
🦇👨|batman
🐼🥋|kung fu panda
🍌🍨|banana split
`);

const EMOJI_HARD = qa(`
👀🍎👀|apple of my eye;the apple of my eye
🐘🏠|elephant in the room;the elephant in the room
🔪🧈|cut through like butter;knife through butter;like a knife through butter;hot knife through butter
🍰🚶|piece of cake;cakewalk;cake walk
🧊🔨|break the ice;breaking the ice;icebreaker;ice breaker
🐱👜|let the cat out of the bag;cat out of the bag;cat in the bag
🦶👄|put your foot in your mouth;foot in mouth;foot in your mouth
🌧️☂️💵|save for a rainy day;rainy day fund;rainy day money
🐟🌊💧|fish out of water;like a fish out of water
💡💭|bright idea;idea;thought
⛈️🫖|storm in a teacup;tempest in a teapot
🐴🐎🎁|dont look a gift horse in the mouth;gift horse;look a gift horse in the mouth
🐦🐦🪨|kill two birds with one stone;two birds one stone;two birds with one stone
🍋🍋➡️🥤|when life gives you lemons make lemonade;lemonade;make lemonade
🔙🔮|back to the future
🏴‍☠️🌊🚢|pirates of the caribbean;pirates
👨‍🚀🌑|moon landing;man on the moon;astronaut;apollo
🧠🌪️|brainstorm;brainstorming
🐍✈️|snakes on a plane
🧸🧸🧸👧|goldilocks;goldilocks and the three bears
🥚🧱🪑|humpty dumpty
🌹🥀🧌|beauty and the beast
🐀👨‍🍳|ratatouille
🎈🏠👴|up
🕷️🕸️📖|charlottes web
🦈🌊🏖️|jaws
🪄👦⚡|harry potter
`);

export const FUN_BANKS = {
  riddles: { mid: RIDDLES_MID, hard: RIDDLES_HARD },
  movies: { mid: MOVIES_MID.map((e): BankEntry => ["Which film is it?", e[1], e[0], false]), hard: MOVIES_HARD.map((e): BankEntry => ["Which film is it?", e[1], e[0], false]) },
  emoji: { mid: EMOJI_MID.map((e): BankEntry => ["What film, phrase or thing do these emoji spell?", e[1], e[0], false]), hard: EMOJI_HARD.map((e): BankEntry => ["What film, phrase or thing do these emoji spell?", e[1], e[0], false]) },
};
