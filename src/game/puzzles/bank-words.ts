/**
 * Word banks for the typed puzzles (owner, 26 Dec 2026): Opposites, Complete the Proverb, Rebus and Hidden Words.
 * Hand-written, fair to a player anywhere. An answer starting "~" counts when the typed words include it.
 */
import type { BankEntry } from "./typed-banks.ts";

const opp = (text: string): BankEntry[] =>
  text
    .trim()
    .split("\n")
    .map((line) => {
      const [word, answers] = line.split("|");
      return ["What is the opposite of this word?", answers.split(";"), word.toUpperCase(), false];
    });

const OPPOSITES_MID = opp(`
hot|cold;cool
big|small;little;tiny
fast|slow
happy|sad;unhappy
up|down
open|closed;close;shut
day|night
rich|poor
light|dark;heavy
old|new;young
early|late
full|empty
hard|soft;easy
win|lose
buy|sell
push|pull
inside|outside
top|bottom
first|last
clean|dirty
wet|dry
tall|short
thick|thin
loud|quiet;soft;silent
strong|weak
north|south
east|west
always|never
before|after
love|hate
give|take;receive
true|false
friend|enemy;foe
start|finish;end;stop
laugh|cry
remember|forget
come|go;leave
sweet|sour;bitter
alive|dead
cheap|expensive;dear
heavy|light
near|far
often|rarely;seldom;never
question|answer
arrive|leave;depart
asleep|awake
borrow|lend
brave|cowardly;scared;afraid
deep|shallow
float|sink
gentle|rough;harsh
hello|goodbye;bye
husband|wife
king|queen
noisy|quiet;silent
polite|rude
smooth|rough
spend|save;earn
sunrise|sunset
tight|loose
whisper|shout;yell
wide|narrow
young|old
forward|backward;backwards;back
increase|decrease;reduce
entrance|exit
`);

const OPPOSITES_HARD = opp(`
generous|mean;stingy;selfish;greedy
ancient|modern;new
victory|defeat;loss
expand|contract;shrink
accept|reject;refuse;decline
admire|despise;hate
artificial|natural;real
ascend|descend
attack|defend;defence;defense
benefit|harm;drawback
capture|release;free
comedy|tragedy
complex|simple
conceal|reveal;show
create|destroy
cruel|kind
decrease|increase
encourage|discourage
exterior|interior
famous|unknown;obscure
fertile|barren;infertile
guilty|innocent
horizontal|vertical
humble|proud;arrogant
include|exclude
inferior|superior
maximum|minimum
optimist|pessimist
permanent|temporary
plural|singular
praise|criticise;criticize;blame
private|public
profit|loss
rare|common
reward|punishment;penalty
rigid|flexible
scarce|plentiful;abundant
temporary|permanent
transparent|opaque
vague|clear;precise;definite
visible|invisible
voluntary|compulsory;forced;mandatory
wisdom|folly;foolishness;stupidity
majority|minority
import|export
minimum|maximum
attract|repel
frequent|rare;infrequent
sober|drunk
lenient|strict;harsh
synonym|antonym
convex|concave
`);

const pro = (text: string): BankEntry[] =>
  text
    .trim()
    .split("\n")
    .map((line) => {
      const [shown, answers] = line.split("|");
      return ["Complete the proverb: type the missing word or words.", answers.split(";"), shown, false];
    });

const PROVERBS_MID = pro(`
Too many cooks spoil the ___|broth
An apple a day keeps the ___ away|doctor;doctors
Don't count your chickens before they ___|hatch;hatched;are hatched
The early bird catches the ___|worm
Actions speak louder than ___|words
Practice makes ___|perfect
Better late than ___|never
Where there's a will, there's a ___|way
Every cloud has a silver ___|lining
Don't judge a book by its ___|cover
Two heads are better than ___|one
Look before you ___|leap
A friend in need is a friend ___|indeed
Honesty is the best ___|policy
No pain, no ___|gain
Rome wasn't built in a ___|day
When in Rome, do as the ___ do|romans
Birds of a feather flock ___|together
The pen is mightier than the ___|sword
Curiosity killed the ___|cat
Don't put all your eggs in one ___|basket
Many hands make light ___|work
Slow and steady wins the ___|race
Time is ___|money
A picture is worth a thousand ___|words
All that glitters is not ___|gold
Absence makes the heart grow ___|fonder
Beauty is in the eye of the ___|beholder
It takes two to ___|tango
Laughter is the best ___|medicine
Knowledge is ___|power
Out of sight, out of ___|mind
Great minds think ___|alike
A watched pot never ___|boils
Necessity is the mother of ___|invention
Patience is a ___|virtue
Strike while the iron is ___|hot
You can't teach an old dog new ___|tricks
When the cat's away, the mice will ___|play
The grass is always greener on the other ___|side
Easy come, easy ___|go
Seeing is ___|believing
It takes a village to raise a ___|child
Little by little, the bird builds its ___|nest
`);

const PROVERBS_HARD = pro(`
However long the night, the dawn will ___|break;come;rise
When elephants fight, it is the ___ that suffers|grass
If you want to go fast, go alone. If you want to go far, go ___|together
The child who is not embraced by the village will burn it down to feel its ___|warmth
A roaring lion kills no ___|game;prey
Until the lion learns to write, every story will glorify the ___|hunter
A single bracelet does not ___|jingle;jingle jangle
Smooth seas do not make skilful ___|sailors
He who asks questions cannot avoid the ___|answers
The axe forgets, but the ___ remembers|tree
Wood already touched by fire is not hard to set ___|alight;on fire;ablaze;alight again
Do not look where you fell, but where you ___|slipped
Rain does not fall on one ___ alone|roof
The fool speaks, the wise man ___|listens
One who sees something good must narrate ___|it
A bird in the hand is worth two in the ___|bush
People who live in glass houses shouldn't throw ___|stones
You can lead a horse to water, but you can't make it ___|drink
The road to hell is paved with good ___|intentions
A chain is only as strong as its weakest ___|link
Fortune favours the ___|bold;brave
Cut your coat according to your ___|cloth
Don't bite the hand that ___ you|feeds
Still waters run ___|deep
Empty vessels make the most ___|noise;sound
Discretion is the better part of ___|valour;valor
Fools rush in where angels fear to ___|tread
Every dog has its ___|day
A stitch in time saves ___|nine;9
The proof of the pudding is in the ___|eating
Let sleeping dogs ___|lie
Make hay while the sun ___|shines
Beggars can't be ___|choosers
Don't cross the bridge until you come to ___|it
You reap what you ___|sow
Half a loaf is better than ___|none;no bread;no loaf
Blood is thicker than ___|water
Where there's smoke, there's ___|fire
Charity begins at ___|home
An empty sack cannot stand ___|upright;up;straight
`);

const rb = (text: string): BankEntry[] =>
  text
    .trim()
    .split("\n\n")
    .map((block) => {
      const [answerLine, ...picture] = block.split("\n");
      return ["A word picture (rebus): where and how the words sit is the clue. What phrase does it show?", answerLine.split(";"), picture.join("\n"), true];
    });

const REBUS_MID = rb(`
head over heels
HEAD
HEELS

mind over matter
MIND
MATTER

i understand;understand
STAND
I

man overboard;man over board
MAN
BOARD

reading between the lines;read between the lines
LINES
READING
LINES

once upon a time
ONCE
A TIME

downtown;down town
T
O
W
N

touchdown;touch down
T
O
U
C
H

backpack;back pack
KCAP

split second;split seconds
SEC   OND

broken heart;heartbreak;broken hearted
HE   ART

forever;for ever
EVER EVER EVER EVER

tricycle
CYCLE CYCLE CYCLE

banana split;banana splits
BAN   ANA

side by side
SIDESIDE

jack in the box;jack in a box
[ JACK ]

eggs over easy
EGGS
EASY

you are under arrest;you're under arrest;under arrest
ARREST
YOU ARE

scrambled eggs;scrambled egg
GEGS

endless love
LOV

uptown;up town
N
W
O
T

too funny for words;two funny for words
FUNNY FUNNY WORDS WORDS WORDS WORDS

crossroads;cross roads
R
O
ROADS
D
S

ice cube;ice cubed
ICE³

pie in the sky
SKPIEY

think outside the box;thinking outside the box
[   ] THINK

travel overseas;travel over seas;overseas travel
TRAVEL
C C C C C C C

falling apart;fall apart
F A L L I N G

sign on the dotted line;sign on dotted line
SIGN
..........

one in a million;1 in a million
MILL1ION

mother in law;mother-in-law
MOTHLAWER

hand in hand
HANHANDD
`);

const REBUS_HARD = rb(`
misunderstood;a little misunderstood
STOOD
MIS

go for it;go 4 it
GO IT IT IT IT

long time no see;long time no c
TIIIIIIIIME
ABDEFGHIJ

just between you and me;between you and me
YOU JUST ME

more often than not
OFTEN OFTEN NOT

right under your nose;under your nose
YOUR NOSE
RIGHT

double cross;double crossed
CROSS CROSS

six feet under;six feet underground
GROUND
FEET FEET FEET FEET FEET FEET

water under the bridge
BRIDGE
WATER

the inside story;inside story
STO(THE)RY

traffic jam
TRAFFICTRAFFICTRAFFICTRAFFIC

split level
LEV   EL

check up;checkup
K
C
E
H
C

mixed feelings
GNIFLESE

partly cloudy
CLOU

life after death
DEATH LIFE

im over it;i am over it;over it
I'M
IT

sleeping on the job
SLEEPING
JOB

keep it under your hat;under your hat
HAT
KEEP IT

count down;countdown
C
O
U
N
T

split personality
PERSON  ALITY

all over again;over and over again
ALL
AGAIN

safety in numbers
1 2 3
SAFETY
4 5 6

repeat after me
ME REPEAT

bad spelling;misspelling;misspelled;misspelt;spelling mistake;bad spell
SPELING

long overdue;long over due
LONG
DUE

a cut above the rest;cut above the rest
CUT
THE REST

making ends meet;make ends meet
ENDS→ ←ENDS

good afternoon
NOON GOOD

standing ovation
O
V
A
T
I
O
N
`);

const hid = (text: string): BankEntry[] =>
  text
    .trim()
    .split("\n")
    .map((line) => {
      const [kind, sentence, answers] = line.split("|");
      return [`A hidden ${kind}: its letters run in order inside this sentence, often across two words (camel hides in "came late"). Which ${kind}?`, answers.split(";"), sentence, false];
    });

const HIDDEN_MID = hid(`
animal|The doctor came late again.|camel
animal|Do give me the book.|dog
animal|The music attracts people.|cat
animal|Is this the new chair?|hen
animal|We'll amble home slowly.|lamb;owl
animal|The car attracted a crowd.|rat
animal|Let's go at once.|goat
animal|He's slow, Lee.|owl
animal|I can't go today.|ant
animal|A free lunch is served.|eel
animal|They visited the museum.|emu
animal|Stop! I got it.|pig
animal|These all go to school.|seal
animal|That was a crude errand.|deer
fruit|Will I meet you there?|lime
fruit|Keep earning money.|pear
fruit|Stuff I gave away.|fig
fruit|Read a telegram.|date
fruit|The camel only drinks water.|melon
colour|She answered quickly.|red
colour|The cab lacked a spare tyre.|black
colour|The turnip in Kate's basket.|pink
colour|Meg reenacted the scene.|green
colour|It was a big old house.|gold
colour|It's a cat and a dog.|tan
body part|Is he around?|ear
body part|The car might stop.|arm
body part|Go to Edna's house.|toe
body part|Will Egbert come?|leg
body part|Which inn is it?|chin
body part|Be quick, Neema.|knee
body part|Ruth and Ada ran.|hand
number|The cat wore a hat.|two
number|Is it entered?|ten
number|Ask if I've seen it.|five
number|Is it of our time?|four
`);

const HIDDEN_HARD = hid(`
country|The ski ran down the hill.|iran
country|The paper used was cheap.|peru
country|Which ad was that?|chad
country|A puma lives here.|mali
country|Do Mandy and Ola know?|oman
country|The cub ate the meat.|cuba
country|Mind the pit, Alyssa.|italy
country|The wind I adored.|india
country|Put them each in a row.|china
country|Ken yawned loudly.|kenya
country|His pain was real.|spain
country|Which I leave to you.|chile
city|Bro, meet me there.|rome
city|The spa risks closing.|paris
city|I'll imagine it.|lima
city|Do slow down.|oslo
city|Wave the flag, Oscar!|lagos
city|Do hard work.|doha
animal|Be a real friend.|bear
animal|The cloth or seat cover.|horse
animal|This new tool is smart.|newt
animal|The pan dangled from a hook.|panda
animal|It was hot terrain.|otter
animal|Was Peter there?|wasp
animal|We need to add sugar.|toad
animal|Sam, on key, sang.|monkey
`);

export const WORD_BANKS = {
  opposites: { mid: OPPOSITES_MID, hard: OPPOSITES_HARD },
  proverbs: { mid: PROVERBS_MID, hard: PROVERBS_HARD },
  rebus: { mid: REBUS_MID, hard: REBUS_HARD },
  hidden: { mid: HIDDEN_MID, hard: HIDDEN_HARD },
};
