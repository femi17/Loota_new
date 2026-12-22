/**
 * Acronyms (owner, 22 Dec 2026: "create a new category for acronyms, like CEO, USB, CBN, NAFDAC, LOL, SMH"; chose "show
 * the letters, type the meaning"). One at a time: the letters are shown, the player types what they stand for. Checking
 * forgives what doesn't matter: capitals, marks, the small words ("of", "and", "the"…), how it's split ("Head quarters"),
 * British or American spelling and a slip or two of the keyboard; another meaning people really use counts too (`also`).
 * Nigeria's own (CBN, NAFDAC, JAMB…) only for a player in Nigeria (Loota plays as the country you're in); the rest are
 * known the world over. The meanings stay on the game's server: the phone gets only the letters.
 */
import { seeded } from "./rng.ts";

/** `items[].hint`: an Owl Feather's first letters and gaps ("C______ B___ of N______"). */
export type AcronymsPuzzle = { items: { acronym: string; hint?: string }[] };
/** Each one's letters (the key to its meanings here). */
export type AcronymsAnswer = string[];

type Entry = { a: string; m: string; level: 1 | 2 | 3; ng?: boolean; also?: string[] };

// [letters, meaning, level (1 everyday, 2 known, 3 hard), Nigeria only?, other meanings]
const LIST: [string, string, 1 | 2 | 3, boolean?, string[]?][] = [
  // Everyday, the world over
  ["ATM", "Automated Teller Machine", 1, false, ["Automatic Teller Machine"]],
  ["CEO", "Chief Executive Officer", 1],
  ["USB", "Universal Serial Bus", 2],
  ["LOL", "Laughing Out Loud", 1, false, ["Laugh Out Loud", "Lots Of Laughs"]],
  ["SMH", "Shaking My Head", 1, false, ["Shake My Head"]],
  ["PIN", "Personal Identification Number", 1],
  ["SIM", "Subscriber Identity Module", 2, false, ["Subscriber Identification Module"]],
  ["DJ", "Disc Jockey", 1, false, ["Disk Jockey"]],
  ["VIP", "Very Important Person", 1],
  ["FAQ", "Frequently Asked Questions", 1, false, ["Frequently Asked Question"]],
  ["ASAP", "As Soon As Possible", 1],
  ["BRB", "Be Right Back", 1],
  ["OMG", "Oh My God", 1, false, ["Oh My Gosh", "Oh My Goodness"]],
  ["IDK", "I Don't Know", 1],
  ["BTW", "By The Way", 1],
  ["DIY", "Do It Yourself", 1],
  ["GPS", "Global Positioning System", 1],
  ["SMS", "Short Message Service", 1],
  ["PC", "Personal Computer", 1],
  ["AKA", "Also Known As", 1],
  ["AC", "Air Conditioning", 1, false, ["Air Conditioner", "Alternating Current"]],
  ["MC", "Master of Ceremonies", 1, false, ["Master of Ceremony"]],
  ["POS", "Point Of Sale", 1],
  ["MD", "Managing Director", 1, false, ["Medical Doctor", "Doctor of Medicine"]],
  ["HR", "Human Resources", 1, false, ["Human Resource"]],
  ["IT", "Information Technology", 1],
  ["UN", "United Nations", 1],
  ["UK", "United Kingdom", 1],
  ["USA", "United States of America", 1],
  ["EU", "European Union", 1],
  ["AI", "Artificial Intelligence", 1],
  ["FYI", "For Your Information", 1],
  ["TBH", "To Be Honest", 1],
  ["IMO", "In My Opinion", 1],
  ["GOAT", "Greatest Of All Time", 1],
  ["MVP", "Most Valuable Player", 1],
  ["HD", "High Definition", 1],
  ["RIP", "Rest In Peace", 1],
  ["UFO", "Unidentified Flying Object", 1],
  ["CD", "Compact Disc", 1, false, ["Compact Disk"]],
  ["DOB", "Date Of Birth", 1],
  ["PTO", "Please Turn Over", 1],
  ["POV", "Point Of View", 1],
  ["DM", "Direct Message", 1],
  ["YOLO", "You Only Live Once", 1],
  ["GG", "Good Game", 1],
  ["VR", "Virtual Reality", 1],
  ["OS", "Operating System", 1],
  ["PM", "Prime Minister", 1],
  ["UAE", "United Arab Emirates", 1],
  ["EPL", "English Premier League", 1],
  ["VAR", "Video Assistant Referee", 1],
  ["BFF", "Best Friends Forever", 1, false, ["Best Friend Forever"]],
  ["JK", "Just Kidding", 1],
  ["PTA", "Parent Teacher Association", 1],
  ["GPA", "Grade Point Average", 1],
  ["HOD", "Head Of Department", 1],
  ["OTP", "One Time Password", 1, false, ["One Time Pin"]],
  ["WWW", "World Wide Web", 1],
  ["AU", "African Union", 1],
  ["ER", "Emergency Room", 1],
  ["BRT", "Bus Rapid Transit", 1],
  ["BSc", "Bachelor of Science", 1],
  // Known, a little harder
  ["GMT", "Greenwich Mean Time", 2],
  ["CV", "Curriculum Vitae", 2],
  ["PhD", "Doctor of Philosophy", 2],
  ["CCTV", "Closed Circuit Television", 2],
  ["WHO", "World Health Organization", 2],
  ["NATO", "North Atlantic Treaty Organization", 2],
  ["IMF", "International Monetary Fund", 2],
  ["FBI", "Federal Bureau of Investigation", 2],
  ["CIA", "Central Intelligence Agency", 2],
  ["BBC", "British Broadcasting Corporation", 2],
  ["CNN", "Cable News Network", 2],
  ["NBA", "National Basketball Association", 2],
  ["NGO", "Non Governmental Organization", 2],
  ["RAM", "Random Access Memory", 2],
  ["ROM", "Read Only Memory", 2],
  ["CPU", "Central Processing Unit", 2],
  ["PDF", "Portable Document Format", 2],
  ["LED", "Light Emitting Diode", 2],
  ["SUV", "Sport Utility Vehicle", 2, false, ["Sports Utility Vehicle"]],
  ["ICU", "Intensive Care Unit", 2],
  ["BP", "Blood Pressure", 2, false, ["British Petroleum"]],
  ["GDP", "Gross Domestic Product", 2],
  ["VAT", "Value Added Tax", 2],
  ["CAF", "Confederation of African Football", 2],
  ["KYC", "Know Your Customer", 2],
  ["IQ", "Intelligence Quotient", 2],
  ["DVD", "Digital Versatile Disc", 2, false, ["Digital Video Disc", "Digital Video Disk", "Digital Versatile Disk"]],
  ["ETA", "Estimated Time of Arrival", 2],
  ["WC", "Water Closet", 2],
  ["CFO", "Chief Financial Officer", 2],
  ["COO", "Chief Operating Officer", 2, false, ["Chief Operations Officer"]],
  ["CTO", "Chief Technology Officer", 2, false, ["Chief Technical Officer"]],
  ["PR", "Public Relations", 2],
  ["HQ", "Headquarters", 2],
  ["TBA", "To Be Announced", 2],
  ["TBC", "To Be Confirmed", 2],
  ["IOU", "I Owe You", 2],
  ["FOMO", "Fear Of Missing Out", 2],
  ["TGIF", "Thank God It's Friday", 2],
  ["WFH", "Working From Home", 2, false, ["Work From Home"]],
  ["AFK", "Away From Keyboard", 2],
  ["NPC", "Non Player Character", 2, false, ["Non Playable Character"]],
  ["FPS", "First Person Shooter", 2, false, ["Frames Per Second"]],
  ["RPG", "Role Playing Game", 2, false, ["Rocket Propelled Grenade"]],
  ["AR", "Augmented Reality", 2],
  ["VPN", "Virtual Private Network", 2],
  ["ISP", "Internet Service Provider", 2],
  ["IP", "Internet Protocol", 2, false, ["Intellectual Property"]],
  ["BMI", "Body Mass Index", 2],
  ["PPE", "Personal Protective Equipment", 2],
  ["UV", "Ultraviolet", 2],
  ["MP", "Member of Parliament", 2],
  ["DRC", "Democratic Republic of the Congo", 2, false, ["Democratic Republic of Congo"]],
  ["WWE", "World Wrestling Entertainment", 2],
  ["UFC", "Ultimate Fighting Championship", 2],
  ["NFL", "National Football League", 2],
  ["MOTM", "Man Of The Match", 2],
  ["TTYL", "Talk To You Later", 2],
  ["IRL", "In Real Life", 2],
  ["NVM", "Never Mind", 2],
  ["ROFL", "Rolling On the Floor Laughing", 2, false, ["Rolling On Floor Laughing"]],
  ["TMI", "Too Much Information", 2],
  ["HMU", "Hit Me Up", 2],
  ["ICT", "Information and Communication Technology", 2, false, ["Information and Communications Technology"]],
  ["MSc", "Master of Science", 2],
  ["GCE", "General Certificate of Education", 2],
  ["CGPA", "Cumulative Grade Point Average", 2],
  ["MBA", "Master of Business Administration", 2],
  ["VC", "Vice Chancellor", 2],
  ["ENT", "Ear Nose and Throat", 2],
  // Hard
  ["DNA", "Deoxyribonucleic Acid", 3],
  ["HIV", "Human Immunodeficiency Virus", 3],
  ["AIDS", "Acquired Immune Deficiency Syndrome", 3, false, ["Acquired Immunodeficiency Syndrome"]],
  ["NASA", "National Aeronautics and Space Administration", 3],
  ["UNICEF", "United Nations International Children's Emergency Fund", 3, false, ["United Nations Children's Fund"]],
  ["UNESCO", "United Nations Educational Scientific and Cultural Organization", 3],
  ["OPEC", "Organization of the Petroleum Exporting Countries", 3],
  ["UEFA", "Union of European Football Associations", 3],
  ["URL", "Uniform Resource Locator", 3],
  ["HTML", "HyperText Markup Language", 3],
  ["LCD", "Liquid Crystal Display", 3],
  ["LPG", "Liquefied Petroleum Gas", 3, false, ["Liquified Petroleum Gas"]],
  ["CNG", "Compressed Natural Gas", 3],
  ["KPI", "Key Performance Indicator", 3],
  ["ROI", "Return On Investment", 3],
  ["API", "Application Programming Interface", 3],
  ["SSD", "Solid State Drive", 3],
  ["HDMI", "High Definition Multimedia Interface", 3],
  ["JPEG", "Joint Photographic Experts Group", 3],
  ["GIF", "Graphics Interchange Format", 3],
  ["MRI", "Magnetic Resonance Imaging", 3],
  ["CPR", "Cardiopulmonary Resuscitation", 3],
  ["COVID", "Coronavirus Disease", 3],
  ["SPF", "Sun Protection Factor", 3],
  ["ICYMI", "In Case You Missed It", 3],
  // Nigeria's own (only for a player in Nigeria)
  ["BVN", "Bank Verification Number", 1, true],
  ["NIN", "National Identification Number", 1, true, ["National Identity Number"]],
  ["NYSC", "National Youth Service Corps", 1, true],
  ["CBN", "Central Bank of Nigeria", 1, true],
  ["NTA", "Nigerian Television Authority", 1, true],
  ["FCT", "Federal Capital Territory", 1, true],
  ["NPF", "Nigeria Police Force", 1, true, ["Nigerian Police Force"]],
  ["LASU", "Lagos State University", 1, true],
  ["GTB", "Guaranty Trust Bank", 1, true],
  ["UBA", "United Bank for Africa", 1, true],
  ["JSS", "Junior Secondary School", 1, true],
  ["SSS", "Senior Secondary School", 1, true],
  ["HND", "Higher National Diploma", 1, true],
  ["LASG", "Lagos State Government", 1, true],
  ["WAEC", "West African Examinations Council", 2, true, ["West African Examination Council"]],
  ["JAMB", "Joint Admissions and Matriculation Board", 2, true, ["Joint Admission and Matriculation Board"]],
  ["EFCC", "Economic and Financial Crimes Commission", 2, true],
  ["INEC", "Independent National Electoral Commission", 2, true],
  ["NNPC", "Nigerian National Petroleum Corporation", 2, true, ["Nigerian National Petroleum Company", "Nigerian National Petroleum Company Limited"]],
  ["FRSC", "Federal Road Safety Corps", 2, true, ["Federal Road Safety Commission"]],
  ["LASTMA", "Lagos State Traffic Management Authority", 2, true],
  ["LAWMA", "Lagos Waste Management Authority", 2, true],
  ["NEPA", "National Electric Power Authority", 2, true],
  ["PHCN", "Power Holding Company of Nigeria", 2, true],
  ["NCC", "Nigerian Communications Commission", 2, true],
  ["ASUU", "Academic Staff Union of Universities", 2, true],
  ["NUT", "Nigeria Union of Teachers", 2, true, ["Nigerian Union of Teachers"]],
  ["NLC", "Nigeria Labour Congress", 2, true, ["Nigerian Labour Congress"]],
  ["NDLEA", "National Drug Law Enforcement Agency", 2, true],
  ["NPA", "Nigerian Ports Authority", 2, true],
  ["FAAN", "Federal Airports Authority of Nigeria", 2, true],
  ["DSS", "Department of State Services", 2, true],
  ["SARS", "Special Anti Robbery Squad", 2, true, ["Severe Acute Respiratory Syndrome"]],
  ["OAU", "Obafemi Awolowo University", 2, true, ["Organisation of African Unity"]],
  ["LUTH", "Lagos University Teaching Hospital", 2, true],
  ["FCMB", "First City Monument Bank", 2, true],
  ["NIPOST", "Nigerian Postal Service", 2, true],
  ["SSCE", "Senior School Certificate Examination", 2, true, ["Senior Secondary Certificate Examination"]],
  ["OND", "Ordinary National Diploma", 2, true],
  ["NCE", "National Certificate in Education", 2, true, ["National Certificate of Education"]],
  ["SUG", "Students Union Government", 2, true, ["Student Union Government"]],
  ["PMS", "Premium Motor Spirit", 2, true, ["Premenstrual Syndrome"]],
  ["ECOWAS", "Economic Community of West African States", 2, true],
  ["AFCON", "Africa Cup of Nations", 2, true, ["African Cup of Nations"]],
  ["NAFDAC", "National Agency for Food and Drug Administration and Control", 3, true],
  ["NECO", "National Examinations Council", 3, true, ["National Examination Council"]],
  ["UTME", "Unified Tertiary Matriculation Examination", 3, true],
  ["ICPC", "Independent Corrupt Practices Commission", 3, true, ["Independent Corrupt Practices and Other Related Offences Commission"]],
  ["NAN", "News Agency of Nigeria", 3, true],
  ["FRCN", "Federal Radio Corporation of Nigeria", 3, true],
  ["NIMC", "National Identity Management Commission", 3, true],
  ["SON", "Standards Organisation of Nigeria", 3, true],
  ["NSCDC", "Nigeria Security and Civil Defence Corps", 3, true, ["Nigerian Security and Civil Defence Corps"]],
  ["NDDC", "Niger Delta Development Commission", 3, true],
  ["LAUTECH", "Ladoke Akintola University of Technology", 3, true],
  ["AMCON", "Asset Management Corporation of Nigeria", 3, true],
  ["AGO", "Automotive Gas Oil", 3, true],
];

const ENTRIES: Entry[] = LIST.map(([a, m, level, ng, also]) => ({ a, m, level, ng: !!ng, also }));
const BY_LETTERS = new Map(ENTRIES.map((e) => [e.a.toUpperCase(), e]));

/** Words that don't count either way ("Central Bank of Nigeria" = "Central Bank Nigeria"). */
const SMALL = new Set(["of", "and", "for", "the", "a", "an", "in", "on", "to", "at", "by", "or", "de"]);

/** A meaning boiled down to what counts: its letters, without the small words, run together. */
export function plainMeaning(s: string) {
  return s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/['’]/g, "")
    .split(/[^a-z]+/)
    .filter((w) => w && !SMALL.has(w))
    .join("");
}

/** How many single-letter changes turn a into b (added, missed or changed). */
function distance(a: string, b: string) {
  if (Math.abs(a.length - b.length) > 3) return 99;
  let prev = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const row = [i];
    for (let j = 1; j <= b.length; j++) row[j] = Math.min(prev[j] + 1, row[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    prev = row;
  }
  return prev[b.length];
}

/** Whether a typed meaning is right for these letters: one of its meanings, allowing a slip (two in a long one). */
export function acronymRight(letters: unknown, typed: unknown) {
  if (typeof letters !== "string" || typeof typed !== "string") return false;
  const e = BY_LETTERS.get(letters.toUpperCase());
  const t = plainMeaning(typed);
  if (!e || !t || t === plainMeaning(e.a)) return false; // the letters themselves are not the meaning
  return [e.m, ...(e.also ?? [])].some((m) => {
    const want = plainMeaning(m);
    const slips = want.length >= 16 ? 2 : want.length >= 6 ? 1 : 0;
    return distance(t, want) <= slips;
  });
}

/** Every one right. */
export function checkAcronyms(solution: AcronymsAnswer, answer: unknown[]) {
  return Array.isArray(answer) && answer.length === solution.length && answer.every((a, i) => acronymRight(solution[i], a));
}

/** The meaning, for an Owl Feather's hint and the broadcast after the round. */
export const acronymMeaning = (letters: string) => BY_LETTERS.get(letters.toUpperCase())?.m ?? null;

/** An Owl Feather: each word's first letter and a gap for each of the rest, the small words whole ("C______ B___ of N______"). */
export function acronymHint(letters: string) {
  const m = acronymMeaning(letters);
  if (!m) return null;
  return m
    .split(" ")
    .map((w) => (SMALL.has(w.toLowerCase()) ? w.toLowerCase() : w[0].toUpperCase() + w.slice(1).replace(/[A-Za-z]/g, "_")))
    .join("  ");
}

/** Which to draw from: the easy ones at level 1, easy and known at 2, known and hard at 3; Nigeria's own only in Nigeria. */
function pool(level: number, nigeria: boolean) {
  const levels = level <= 1 ? [1] : level === 2 ? [1, 2] : [2, 3];
  return ENTRIES.filter((e) => levels.includes(e.level) && (nigeria || !e.ng));
}

/** A puzzle of `count` acronyms. `penalty` (by item key, as puzzleItems gives it): lower first, so a player gets ones they haven't had. */
export function makeAcronyms(seed: number, count = 3, level = 1, nigeria = false, penalty?: (key: string) => number): { puzzle: AcronymsPuzzle; answer: AcronymsAnswer } {
  const rng = seeded(seed);
  const shuffled = rng.shuffle(pool(level, nigeria));
  const picked = (penalty ? [...shuffled].sort((x, y) => penalty(`a:${x.a}`) - penalty(`a:${y.a}`)) : shuffled).slice(0, count);
  return { puzzle: { items: picked.map((e) => ({ acronym: e.a })) }, answer: picked.map((e) => e.a) };
}

/** For the tests: every entry. */
export const ACRONYMS = ENTRIES;
