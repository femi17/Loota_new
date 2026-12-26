/**
 * Knowledge banks for the typed puzzles (owner, 26 Dec 2026): Science Lab, Animal Kingdom, Famous Landmarks and Who Am I?
 * General knowledge from anywhere in the world, the answer short and typed. "Question|answer;other answers".
 */
import type { BankEntry } from "./typed-banks.ts";

const qa = (text: string, big?: (q: string) => string | undefined): BankEntry[] =>
  text
    .trim()
    .split("\n")
    .map((line) => {
      const [q, answers] = line.split("|");
      const b = big?.(q);
      return b ? [q, answers.split(";"), b, true] : [q, answers.split(";")];
    });

const SCIENCE_MID = qa(`
Which chemical element has the symbol O?|oxygen
Which chemical element has the symbol H?|hydrogen
Which chemical element has the symbol C?|carbon
Which chemical element has the symbol N?|nitrogen
Which chemical element has the symbol He?|helium
What is H2O better known as?|water
What gas do we breathe out that plants take in?|carbon dioxide;co2
What gas do plants give out that we need to breathe?|oxygen;o2
Which planet is closest to the Sun?|mercury
Which planet is known as the Red Planet?|mars
What is the largest planet in our solar system?|jupiter
Which planet has the famous rings?|saturn
What star is at the centre of our solar system?|sun;the sun
What is the boiling point of water in degrees Celsius?|100
What is the freezing point of water in degrees Celsius?|0
How many legs does an insect have?|6
How many bones are in an adult human body?|206
What organ pumps blood around the body?|heart
Which organ do we use to breathe?|lungs;lung
What is the hardest natural substance?|diamond;diamonds
What force pulls things down towards the Earth?|gravity
What do bees make?|honey;wax
How many colours are in a rainbow?|7
What do we call animals that eat only plants?|herbivores;herbivore
What do we call animals that eat only meat?|carnivores;carnivore
What do we call an animal that eats both plants and meat?|omnivore;omnivores
What is the largest organ of the human body?|skin
What part of the plant takes in water from the soil?|roots;root
What part of the eye is coloured?|iris
What is frozen water called?|ice
What is the closest star to Earth?|sun;the sun
What do caterpillars turn into?|butterflies;butterfly;moths;moth
How many teeth does an adult human usually have?|32
Which blood cells fight infection: red or white?|white;white blood cells
What is the name of our galaxy?|milky way;the milky way
What is the centre of an atom called?|nucleus
What metal is liquid at room temperature?|mercury
What gas do balloons that float usually hold?|helium
Which vitamin does sunlight help the skin make?|vitamin d;d
What is the study of living things called?|biology
What is the study of the stars and planets called?|astronomy
What instrument measures temperature?|thermometer
What do you call a baby frog?|tadpole
What is the Earth's natural satellite?|moon;the moon
How many planets are in our solar system?|8
`);

const SCIENCE_HARD = qa(`
Which chemical element has the symbol Fe?|iron
Which chemical element has the symbol Au?|gold
Which chemical element has the symbol Ag?|silver
Which chemical element has the symbol Pb?|lead
Which chemical element has the symbol Na?|sodium
Which chemical element has the symbol K?|potassium
Which chemical element has the symbol Hg?|mercury
Which chemical element has the symbol Cu?|copper
Which chemical element has the symbol Sn?|tin
Which chemical element has the symbol Ca?|calcium
Which chemical element has the symbol Cl?|chlorine
Which chemical element has the symbol S?|sulphur;sulfur
Which chemical element has the symbol Zn?|zinc
Which chemical element has the symbol P?|phosphorus
What is the chemical symbol for salt (sodium chloride)?|nacl
What is the chemical formula for carbon dioxide?|co2
What is the most common gas in the air we breathe?|nitrogen
What is the chemical symbol for gold?|au
What is the chemical symbol for iron?|fe
What is the speed of light, roughly, in kilometres per second?|300000;300 000;299792;300,000
What is the powerhouse of the cell?|mitochondria;mitochondrion
What carries oxygen in red blood cells?|haemoglobin;hemoglobin
Which planet spins on its side?|uranus
Which planet is the hottest?|venus
What is the smallest bone in the human body called?|stapes;stirrup
What is the pH of pure water?|7
How many chromosomes do most humans have?|46
What type of rock is formed from lava?|igneous
What is the process plants use to make food from sunlight?|photosynthesis
What is the unit of electrical resistance?|ohm;ohms
What is the unit of force?|newton;newtons
What is the unit of power?|watt;watts
Who came up with the theory of relativity?|einstein;albert einstein
Who is known for the laws of motion and gravity?|newton;isaac newton
What particle has a negative charge?|electron;electrons
What particle in an atom has no charge?|neutron;neutrons
What is the hardest part of the human body?|enamel;tooth enamel
What gland makes insulin?|pancreas
What is the largest gland in the human body?|liver
What do you call the change from a gas to a liquid?|condensation
What do you call the change from a solid straight to a gas?|sublimation
What is the closest planet to Earth in size?|venus
How many hearts does an octopus have?|3
What gas makes up most of the Sun?|hydrogen
Which element has the atomic number 1?|hydrogen
Which part of the brain controls balance?|cerebellum
Which disease is spread by the female Anopheles mosquito?|malaria
What is the name of the fear of spiders?|arachnophobia
What do you call a substance that speeds up a reaction without being used up?|catalyst
What is absolute zero in degrees Celsius, rounded?|-273;minus 273
`);

const ANIMALS_MID = qa(`
Which animal is known as the king of the jungle?|lion
What is the tallest animal in the world?|giraffe
What is the largest animal that has ever lived?|blue whale;whale
Which animal has a trunk?|elephant
Which bird cannot fly but is the fastest runner?|ostrich
Which animal is black and white and eats bamboo?|panda;giant panda
Which animal carries its baby in a pouch and hops?|kangaroo
What is the fastest land animal?|cheetah
Which animal is known for changing its colour?|chameleon
Which animal is called the ship of the desert?|camel
Which bird is a symbol of peace?|dove
What do you call a baby cat?|kitten
What do you call a baby dog?|puppy;pup
What do you call a baby cow?|calf
What do you call a baby sheep?|lamb
What do you call a baby goat?|kid
What do you call a baby horse?|foal;colt;filly
Which sea animal has eight arms?|octopus
Which animal is known for its slow pace and shell?|tortoise;turtle;snail
Which insect makes honey?|bee;honeybee;bees
Which animal is man's best friend?|dog
Which bird can turn its head almost all the way around?|owl
Which animal has black and white stripes?|zebra
Which animal is the largest of the big cats?|tiger
Which mammal can fly?|bat
Which animal sleeps hanging upside down?|bat;sloth
Which animal laughs at night in the African bush?|hyena
Which big animal spends its day in rivers in Africa and is very dangerous?|hippo;hippopotamus
What do you call a group of lions?|pride
What animal does wool come from?|sheep
Which animal is famous for building dams?|beaver
Which bird is known for copying human speech?|parrot
Which animal is a male deer?|stag;buck
Which animal has the longest neck?|giraffe
Which reptile has a long body and no legs?|snake
Which animal is known for its spines it uses to protect itself?|porcupine;hedgehog
What is a female sheep called?|ewe
Which spotted big cat lives in Africa and Asia and climbs trees?|leopard
Which insect glows at night?|firefly;fireflies;glow worm
Which animal is the biggest ape?|gorilla
`);

const ANIMALS_HARD = qa(`
What do you call a group of crows?|murder
What do you call a group of owls?|parliament
What do you call a baby kangaroo?|joey
What do you call a baby swan?|cygnet
What do you call a baby goose?|gosling
What do you call a baby hare?|leveret
What do you call a group of fish?|school;shoal
Which animal has the strongest bite of any animal alive?|crocodile;saltwater crocodile
Which mammal lays eggs and has a duck's bill?|platypus;duck billed platypus
How many stomach parts does a cow have?|4
Which bird lays the biggest eggs?|ostrich
Which animal can regrow its tail when it loses it?|lizard;gecko;salamander
Which animal's fingerprints are almost the same as a human's?|koala
Which big cat cannot roar but purrs?|cheetah
What is the only bird that can fly backwards?|hummingbird
Which sea creature has three hearts and blue blood?|octopus
What is a female fox called?|vixen
What is a male bee called?|drone
Which animal sleeps up to 22 hours a day and eats eucalyptus leaves?|koala
Which African animal's name means "river horse"?|hippopotamus;hippo
Which shark is the biggest fish in the sea?|whale shark
Which animal has rectangle-shaped pupils?|goat;goats;octopus
Which ape is closest to humans in its genes?|chimpanzee;chimp;bonobo
Which snake is the longest in the world?|reticulated python;python
Which bird is the national bird of many countries and a symbol of strength: bald, golden or crowned?|eagle
What do you call animals that are active at night?|nocturnal
Which giant lizard lives on the Indonesian island of Komodo?|komodo dragon;dragon;komodo;monitor lizard
What is a baby eel called?|elver;glass eel
What is the largest bird of prey that can fly in Africa?|eagle;martial eagle;lappet faced vulture;vulture
Which tiny animal can survive in space and boiling water?|tardigrade;water bear
What do you call an animal with a backbone?|vertebrate
Which animal is the national animal of Scotland?|unicorn
Which insect can carry 50 times its own weight?|ant;ants
Which bird is famous for laying its eggs in other birds' nests?|cuckoo
Which mammal is known to live the longest?|bowhead whale;whale
`);

const LANDMARKS_MID = qa(`
Which iron tower stands in Paris?|eiffel tower;eiffel;tour eiffel
Which long wall was built across northern China?|great wall;great wall of china
Which statue holds a torch in New York harbour?|statue of liberty;liberty
Which ancient tombs stand at Giza in Egypt?|pyramids;pyramids of giza;great pyramid;great pyramid of giza
Which white marble tomb stands in Agra, India?|taj mahal
Which clock tower stands by the Houses of Parliament in London?|big ben;elizabeth tower
Which ancient arena stands in Rome?|colosseum;coliseum
Which leaning tower stands in Italy?|leaning tower of pisa;tower of pisa;pisa
Which statue of Jesus looks over Rio de Janeiro?|christ the redeemer;cristo redentor
Which Australian building looks like white sails?|sydney opera house;opera house
Which giant rock with a lion's body and a human head guards the pyramids?|sphinx;great sphinx
Which famous mountain is the highest in the world?|everest;mount everest
Which is Africa's highest mountain, in Tanzania?|kilimanjaro;mount kilimanjaro
Which huge waterfall lies between Zambia and Zimbabwe?|victoria falls;mosi oa tunya
Which waterfall lies on the border of Canada and the USA?|niagara falls;niagara
Which is the world's tallest building, in Dubai?|burj khalifa
Which ancient Inca city sits high in the Andes of Peru?|machu picchu
Which big rock in Nigeria's capital is pictured on the 100 naira note?|zuma rock;zuma
Which red bridge crosses the Golden Gate in San Francisco?|golden gate bridge;golden gate
Which ring of standing stones is in England?|stonehenge
Which palace is the London home of the British king?|buckingham palace;buckingham
Which great reef lies off the coast of Australia?|great barrier reef;barrier reef
Which canal joins the Mediterranean to the Red Sea?|suez canal;suez
Which canal joins the Atlantic and Pacific oceans?|panama canal;panama
Which famous gate stands in Berlin?|brandenburg gate;brandenburg
Which huge temple in Cambodia is on that country's flag?|angkor wat;angkor
Which flat-topped mountain looks over Cape Town?|table mountain
Which river runs through Egypt?|nile;river nile
Which famous church in Paris has a hunchback story?|notre dame;notre-dame
Which giant faces are carved into a mountain in South Dakota?|mount rushmore;rushmore
Which grand palace with a Hall of Mirrors stands just outside Paris?|versailles;palace of versailles;chateau de versailles
Which huge arch stands at the top of the Champs-Élysées in Paris?|arc de triomphe;arc de triomphe de letoile
Which New York square, lit by giant screens, is famous on New Year's Eve?|times square
Which building in Washington is the home of the US President?|white house;the white house
Which New York skyscraper did King Kong climb in the 1933 film?|empire state building;empire state
Which large park lies in the middle of Manhattan?|central park
Which giant observation wheel stands beside the River Thames?|london eye;millennium wheel
Which red-walled fortress in Moscow is the seat of Russia's government?|kremlin;the kremlin;moscow kremlin
Which river flows through the world's largest rainforest?|amazon;amazon river
Which deep American canyon was carved by the Colorado River?|grand canyon
Which black cube-shaped building in Mecca do Muslims face when they pray?|kaaba;kabah;kaba
Which Italian city is built on water, with gondolas instead of cars?|venice;venezia
Which Hollywood pavement has stars with the names of famous people?|walk of fame;hollywood walk of fame
Which giant white letters stand on the hills above Los Angeles?|hollywood sign;hollywood
Which huge church in Vatican City has a dome designed by Michelangelo?|st peters basilica;st peters;saint peters basilica;saint peters
Which chapel in the Vatican has a ceiling painted by Michelangelo?|sistine chapel;sistine
Which volcano buried the Roman town of Pompeii?|vesuvius;mount vesuvius
Which Roman town was buried by ash from Vesuvius in 79 AD?|pompeii
Which artificial island in Dubai is shaped like a palm tree?|palm jumeirah;the palm;palm islands;palm island
Which ancient wonder was a set of terraced gardens said to be in Babylon?|hanging gardens of babylon;hanging gardens
Which Tanzanian national park is famous for its huge wildebeest migration?|serengeti;serengeti national park
Which wall split the city of Berlin in two until 1989?|berlin wall
Which is the largest ocean on Earth?|pacific;pacific ocean
Which Sydney bridge is nicknamed "the Coathanger"?|sydney harbour bridge;harbour bridge;sydney harbor bridge;harbor bridge
Which famous street in London is home to the British Prime Minister at number 10?|downing street;10 downing street
`);

const LANDMARKS_HARD = qa(`
Which unfinished church by Gaudí stands in Barcelona?|sagrada familia;sagrada família
Which huge Moscow square holds St Basil's Cathedral?|red square
Which giant stone heads stand on Easter Island?|moai
Which ancient city in Jordan is carved into rose-red rock?|petra
Which 'forbidden' palace stands in Beijing?|forbidden city
Which famous Japanese mountain is a snow-capped volcano?|fuji;mount fuji;fujiyama
Which Indian palace in Jaipur has hundreds of small windows?|hawa mahal;palace of the winds
Which Turkish building was a church, then a mosque, and has a giant dome?|hagia sophia;ayasofya
Which ancient Greek temple stands on the Acropolis in Athens?|parthenon
Which waterfall in Venezuela is the tallest in the world?|angel falls;salto angel
Which big red rock stands in the middle of Australia?|uluru;ayers rock
Which great mud mosque stands in Mali?|great mosque of djenne;djenne;djenné
Which ancient rock-cut churches in Ethiopia are carved below ground?|lalibela;rock hewn churches of lalibela
Which stone city in Zimbabwe gave the country its name?|great zimbabwe
Which sacred grove of shrines and sculptures is in Osogbo, Nigeria?|osun osogbo;osun osogbo sacred grove;osun grove
Which slave fort on Ghana's coast has a Door of No Return?|cape coast castle;elmina castle;elmina
Which island off Dakar is remembered for its House of Slaves?|goree;gorée;goree island
Which prison island off Cape Town held Nelson Mandela?|robben island
Which crater in Tanzania is full of wildlife?|ngorongoro;ngorongoro crater
Which river delta in Botswana floods in the dry season?|okavango;okavango delta
Which Indian golden temple stands in Amritsar?|golden temple;harmandir sahib
Which famous museum in Paris holds the Mona Lisa?|louvre;the louvre
Which famous bridge in London opens in the middle for ships?|tower bridge
Which Dutch city is famous for its canals and Anne Frank's house?|amsterdam
Which famous Venetian bridge has shops on it?|rialto;rialto bridge
Which Brazilian waterfalls lie on the border with Argentina?|iguazu falls;iguacu falls;iguazu;iguaçu
Which Chinese army of clay soldiers guards an emperor's tomb?|terracotta army;terracotta warriors
Which Mexican stepped pyramid stands at Chichén Itzá?|el castillo;kukulcan;temple of kukulcan
Which salt flat in Bolivia is the largest in the world?|salar de uyuni;uyuni
Which tall tower in Toronto was once the world's tallest?|cn tower
Which desert is the largest hot desert in the world?|sahara;sahara desert
Which lake in Russia is the deepest in the world?|baikal;lake baikal
Which is Africa's largest lake?|lake victoria;victoria
Which Malaysian twin towers were once the tallest in the world?|petronas towers;petronas twin towers;petronas
Which Seattle tower looks like a flying saucer on long legs?|space needle
Which German castle on a hilltop inspired Disney's Sleeping Beauty castle?|neuschwanstein;neuschwanstein castle
Which Egyptian temples of Ramesses II were cut up and moved so a new lake wouldn't drown them?|abu simbel
Which red palace and fortress in Granada, Spain, was built by the Moors?|alhambra
Which Johannesburg stadium, shaped like an African pot, hosted the 2010 World Cup final?|soccer city;fnb stadium
Which ancient wonder of the world was a lighthouse at Alexandria?|pharos;pharos of alexandria;lighthouse of alexandria
Which rounded peak rises from the bay in Rio, reached by cable car?|sugarloaf;sugarloaf mountain;pao de acucar
Which Alaskan mountain is the highest in North America?|denali;mount mckinley;mckinley
Which Kenyan game reserve sees wildebeest cross its crocodile-filled river every year?|maasai mara;masai mara;mara
Which river meets the Benue at Lokoja, Nigeria?|niger;river niger
Which red sandstone fort in Delhi is where India's Prime Minister speaks on Independence Day?|red fort;lal qila
Which cold desert stretches across Mongolia and northern China?|gobi;gobi desert
Which pyramid-shaped Swiss mountain is pictured on Toblerone bars?|matterhorn
Which tall column in London's Trafalgar Square has an admiral on top?|nelsons column;nelson column
Which snow-capped peak is Africa's second highest, and gives its country its name?|mount kenya;kenya
Which Moroccan city has the great square of Jemaa el-Fnaa?|marrakech;marrakesh
Which Indonesian temple, on the island of Java, is the largest Buddhist temple in the world?|borobudur
Which Lagos bridge was the longest in Africa when it opened in 1990?|third mainland bridge;third mainland
Which giant drawings in the Peruvian desert are best seen from the air?|nazca lines;nazca;nasca lines;nasca
Which island off Tanzania is famous for spices and its old Stone Town?|zanzibar
`);

const who = (text: string): BankEntry[] =>
  text
    .trim()
    .split("\n")
    .map((line) => {
      const [q, answers] = line.split("|");
      return [`Who am I? ${q}`, answers.split(";")];
    });

const WHOAMI_MID = who(`
I spent 27 years in prison and became South Africa's first Black president.|mandela;nelson mandela;madiba
I was the first person to walk on the Moon, in 1969.|armstrong;neil armstrong
I painted the Mona Lisa.|leonardo;da vinci;leonardo da vinci
I came up with E = mc².|einstein;albert einstein
I was the first president of the United States.|washington;george washington
I was the first Black president of the United States.|obama;barack obama
I am the Jamaican sprinter known as the fastest man ever.|bolt;usain bolt
I wrote Romeo and Juliet.|shakespeare;william shakespeare
I led India's fight for freedom without violence.|gandhi;mahatma gandhi
I gave the "I have a dream" speech.|martin luther king;mlk;king;martin luther king jr
I am the Argentine footballer who won the 2022 World Cup as captain.|messi;lionel messi
I am the Portuguese footballer known as CR7.|ronaldo;cristiano ronaldo;cristiano
I wrote Things Fall Apart.|achebe;chinua achebe
I founded Microsoft with Paul Allen.|gates;bill gates
I founded Apple with Steve Wozniak.|jobs;steve jobs
I was the queen of the United Kingdom for 70 years.|elizabeth;queen elizabeth;elizabeth ii;queen elizabeth ii
I discovered penicillin.|fleming;alexander fleming
I was the boxer who said "float like a butterfly, sting like a bee".|ali;muhammad ali
I am the Nigerian singer who sang "Essence" with Tems.|wizkid
I am the Nigerian singer known as the "African Giant".|burna boy;burna
I was Ghana's first president.|nkrumah;kwame nkrumah
I won the Nobel Peace Prize at 17 for fighting for girls' schooling.|malala;malala yousafzai
I invented the telephone.|bell;alexander graham bell;graham bell
I invented the light bulb that lit the world's homes.|edison;thomas edison
I am the tennis star with 23 Grand Slam singles titles, sister of Venus.|serena;serena williams
I was the French emperor who lost at Waterloo.|napoleon;napoleon bonaparte
I sang "Thriller" and was the King of Pop.|michael jackson;jackson
I was the first woman to fly solo across the Atlantic.|earhart;amelia earhart
I am Spider-Man's alter ego.|peter parker;parker
I sailed across the Atlantic in 1492.|columbus;christopher columbus
I was the scientist who studied finches and wrote about evolution.|darwin;charles darwin
I founded Facebook.|zuckerberg;mark zuckerberg
I am the Nigerian who became head of the World Trade Organization.|okonjo-iweala;ngozi okonjo-iweala;ngozi;okonjo iweala
I was the first woman to win a Nobel Prize, for radioactivity.|curie;marie curie
I was the Cuban revolutionary leader with a cigar and beard.|castro;fidel castro
`);

const WHOAMI_HARD = who(`
I was the Afrobeat pioneer whose home was called the Kalakuta Republic.|fela;fela kuti;fela anikulapo kuti
I was the first African to win the Nobel Prize in Literature.|soyinka;wole soyinka
I was the Kenyan who won a Nobel Peace Prize for planting millions of trees.|maathai;wangari maathai
I was Tanzania's first president, called Mwalimu.|nyerere;julius nyerere
I was the Congolese prime minister killed in 1961.|lumumba;patrice lumumba
I was the first woman elected president of an African country, Liberia.|sirleaf;ellen johnson sirleaf;johnson sirleaf
I was Burkina Faso's revolutionary leader, called "Africa's Che Guevara".|sankara;thomas sankara
I was the Senegalese poet who became his country's first president.|senghor;leopold senghor;léopold sédar senghor
I was the Nigerian nationalist called "Zik of Africa".|azikiwe;nnamdi azikiwe;zik
I was the Ethiopian emperor seen as a god by Rastafarians.|haile selassie;selassie
I was the South African singer called "Mama Africa".|makeba;miriam makeba
I was the Ethiopian runner who won Olympic gold barefoot in Rome, 1960.|abebe bikila;bikila
I was the Italian who used a telescope to find Jupiter's four big moons and said the Earth goes round the Sun.|galileo;galileo galilei
I wrote "A Brief History of Time" from a wheelchair.|hawking;stephen hawking
I was the nurse called "the Lady with the Lamp".|nightingale;florence nightingale
I was the Jamaican-born nurse who cared for soldiers in the Crimean War and ran a "British Hotel".|seacole;mary seacole
I was the Egyptian queen who loved Mark Antony.|cleopatra
I was the Mali king said to be the richest man in history.|mansa musa;musa
I was the woman who refused to give up her bus seat in Montgomery, 1955.|parks;rosa parks
I was the Brazilian footballer who won three World Cups.|pele;pelé
I composed the Moonlight Sonata, though I became deaf.|beethoven;ludwig van beethoven
I wrote "Pride and Prejudice".|austen;jane austen
I was the German who printed books with moving type, about 1450.|gutenberg;johannes gutenberg
I was the first person in space, from the Soviet Union.|gagarin;yuri gagarin
I was the Zulu king who built a great army in the 1800s.|shaka;shaka zulu
I was the queen of Ndongo and Matamba who fought the Portuguese in Angola.|nzinga;queen nzinga;njinga
I was the Ghanaian who led the United Nations as Secretary-General.|annan;kofi annan
I was the Nigerian writer of "Half of a Yellow Sun" and "Americanah".|adichie;chimamanda;chimamanda ngozi adichie
I was the Indian mathematician who taught himself and wrote to Hardy at Cambridge.|ramanujan;srinivasa ramanujan
I was the Mexican painter known for my self-portraits and unibrow.|kahlo;frida kahlo;frida
I was the Dutch painter who cut off part of my ear and painted Sunflowers.|van gogh;vincent van gogh
I was the warrior queen of Zazzau (Zaria) in northern Nigeria.|amina;queen amina
I was the Nigerian woman who led the Abeokuta women's revolt and was Fela's mother.|funmilayo ransome-kuti;funmilayo;ransome-kuti;ransome kuti
I was the Danish scientist who pictured the atom with electrons in orbits round its centre.|bohr;niels bohr
I was the Cameroonian footballer who scored at the World Cup aged 42.|roger milla;milla
`);

export const KNOWLEDGE_BANKS = {
  science: { mid: SCIENCE_MID, hard: SCIENCE_HARD },
  animals: { mid: ANIMALS_MID, hard: ANIMALS_HARD },
  landmarks: { mid: LANDMARKS_MID, hard: LANDMARKS_HARD },
  whoami: { mid: WHOAMI_MID, hard: WHOAMI_HARD },
};
