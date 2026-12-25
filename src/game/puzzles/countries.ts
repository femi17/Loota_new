/**
 * The world's countries (the 193 UN members, the Vatican and Palestine), each with its two-letter code and the other
 * names people type for it. Used by "Name the countries" (owner, 4 Nov 2026: "type 5 coutries starting with L") and
 * "Guess the flag". Safe for the phone: it's general knowledge, and the answer is any country that fits.
 */
export type Country = { code: string; name: string; also?: string[] };

export const COUNTRIES: Country[] = [
  { code: "af", name: "Afghanistan" }, { code: "al", name: "Albania" }, { code: "dz", name: "Algeria" }, { code: "ad", name: "Andorra" },
  { code: "ao", name: "Angola" }, { code: "ag", name: "Antigua and Barbuda", also: ["Antigua"] }, { code: "ar", name: "Argentina" },
  { code: "am", name: "Armenia" }, { code: "au", name: "Australia" }, { code: "at", name: "Austria" }, { code: "az", name: "Azerbaijan" },
  { code: "bs", name: "Bahamas", also: ["The Bahamas"] }, { code: "bh", name: "Bahrain" }, { code: "bd", name: "Bangladesh" },
  { code: "bb", name: "Barbados" }, { code: "by", name: "Belarus" }, { code: "be", name: "Belgium" }, { code: "bz", name: "Belize" },
  { code: "bj", name: "Benin" }, { code: "bt", name: "Bhutan" }, { code: "bo", name: "Bolivia" },
  { code: "ba", name: "Bosnia and Herzegovina", also: ["Bosnia"] }, { code: "bw", name: "Botswana" }, { code: "br", name: "Brazil" },
  { code: "bn", name: "Brunei" }, { code: "bg", name: "Bulgaria" }, { code: "bf", name: "Burkina Faso" }, { code: "bi", name: "Burundi" },
  { code: "cv", name: "Cape Verde", also: ["Cabo Verde"] }, { code: "kh", name: "Cambodia" }, { code: "cm", name: "Cameroon" },
  { code: "ca", name: "Canada" }, { code: "cf", name: "Central African Republic" }, { code: "td", name: "Chad" }, { code: "cl", name: "Chile" },
  { code: "cn", name: "China" }, { code: "co", name: "Colombia" }, { code: "km", name: "Comoros" },
  { code: "cg", name: "Congo", also: ["Republic of the Congo", "Congo Brazzaville"] },
  { code: "cd", name: "Democratic Republic of the Congo", also: ["DR Congo", "DRC", "Congo Kinshasa"] }, { code: "cr", name: "Costa Rica" },
  { code: "ci", name: "Ivory Coast", also: ["Cote d'Ivoire", "Côte d'Ivoire"] }, { code: "hr", name: "Croatia" }, { code: "cu", name: "Cuba" },
  { code: "cy", name: "Cyprus" }, { code: "cz", name: "Czechia", also: ["Czech Republic"] }, { code: "dk", name: "Denmark" },
  { code: "dj", name: "Djibouti" }, { code: "dm", name: "Dominica" }, { code: "do", name: "Dominican Republic" },
  { code: "ec", name: "Ecuador" }, { code: "eg", name: "Egypt" }, { code: "sv", name: "El Salvador" }, { code: "gq", name: "Equatorial Guinea" },
  { code: "er", name: "Eritrea" }, { code: "ee", name: "Estonia" }, { code: "sz", name: "Eswatini", also: ["Swaziland"] },
  { code: "et", name: "Ethiopia" }, { code: "fj", name: "Fiji" }, { code: "fi", name: "Finland" }, { code: "fr", name: "France" },
  { code: "ga", name: "Gabon" }, { code: "gm", name: "Gambia", also: ["The Gambia"] }, { code: "ge", name: "Georgia" },
  { code: "de", name: "Germany" }, { code: "gh", name: "Ghana" }, { code: "gr", name: "Greece" }, { code: "gd", name: "Grenada" },
  { code: "gt", name: "Guatemala" }, { code: "gn", name: "Guinea" }, { code: "gw", name: "Guinea-Bissau" }, { code: "gy", name: "Guyana" },
  { code: "ht", name: "Haiti" }, { code: "hn", name: "Honduras" }, { code: "hu", name: "Hungary" }, { code: "is", name: "Iceland" },
  { code: "in", name: "India" }, { code: "id", name: "Indonesia" }, { code: "ir", name: "Iran" }, { code: "iq", name: "Iraq" },
  { code: "ie", name: "Ireland" }, { code: "il", name: "Israel" }, { code: "it", name: "Italy" }, { code: "jm", name: "Jamaica" },
  { code: "jp", name: "Japan" }, { code: "jo", name: "Jordan" }, { code: "kz", name: "Kazakhstan" }, { code: "ke", name: "Kenya" },
  { code: "ki", name: "Kiribati" }, { code: "kw", name: "Kuwait" }, { code: "kg", name: "Kyrgyzstan" }, { code: "la", name: "Laos" },
  { code: "lv", name: "Latvia" }, { code: "lb", name: "Lebanon" }, { code: "ls", name: "Lesotho" }, { code: "lr", name: "Liberia" },
  { code: "ly", name: "Libya" }, { code: "li", name: "Liechtenstein" }, { code: "lt", name: "Lithuania" }, { code: "lu", name: "Luxembourg" },
  { code: "mg", name: "Madagascar" }, { code: "mw", name: "Malawi" }, { code: "my", name: "Malaysia" }, { code: "mv", name: "Maldives" },
  { code: "ml", name: "Mali" }, { code: "mt", name: "Malta" }, { code: "mh", name: "Marshall Islands" }, { code: "mr", name: "Mauritania" },
  { code: "mu", name: "Mauritius" }, { code: "mx", name: "Mexico" }, { code: "fm", name: "Micronesia" }, { code: "md", name: "Moldova" },
  { code: "mc", name: "Monaco" }, { code: "mn", name: "Mongolia" }, { code: "me", name: "Montenegro" }, { code: "ma", name: "Morocco" },
  { code: "mz", name: "Mozambique" }, { code: "mm", name: "Myanmar", also: ["Burma"] }, { code: "na", name: "Namibia" }, { code: "nr", name: "Nauru" },
  { code: "np", name: "Nepal" }, { code: "nl", name: "Netherlands", also: ["Holland", "The Netherlands"] }, { code: "nz", name: "New Zealand" },
  { code: "ni", name: "Nicaragua" }, { code: "ne", name: "Niger" }, { code: "ng", name: "Nigeria" }, { code: "kp", name: "North Korea" },
  { code: "mk", name: "North Macedonia", also: ["Macedonia"] }, { code: "no", name: "Norway" }, { code: "om", name: "Oman" },
  { code: "pk", name: "Pakistan" }, { code: "pw", name: "Palau" }, { code: "ps", name: "Palestine" }, { code: "pa", name: "Panama" },
  { code: "pg", name: "Papua New Guinea" }, { code: "py", name: "Paraguay" }, { code: "pe", name: "Peru" }, { code: "ph", name: "Philippines" },
  { code: "pl", name: "Poland" }, { code: "pt", name: "Portugal" }, { code: "qa", name: "Qatar" }, { code: "ro", name: "Romania" },
  { code: "ru", name: "Russia" }, { code: "rw", name: "Rwanda" }, { code: "kn", name: "Saint Kitts and Nevis", also: ["St Kitts and Nevis"] },
  { code: "lc", name: "Saint Lucia", also: ["St Lucia"] }, { code: "vc", name: "Saint Vincent and the Grenadines", also: ["St Vincent and the Grenadines"] },
  { code: "ws", name: "Samoa" }, { code: "sm", name: "San Marino" }, { code: "st", name: "Sao Tome and Principe", also: ["São Tomé and Príncipe"] },
  { code: "sa", name: "Saudi Arabia" }, { code: "sn", name: "Senegal" }, { code: "rs", name: "Serbia" }, { code: "sc", name: "Seychelles" },
  { code: "sl", name: "Sierra Leone" }, { code: "sg", name: "Singapore" }, { code: "sk", name: "Slovakia" }, { code: "si", name: "Slovenia" },
  { code: "sb", name: "Solomon Islands" }, { code: "so", name: "Somalia" }, { code: "za", name: "South Africa" }, { code: "kr", name: "South Korea", also: ["Korea"] },
  { code: "ss", name: "South Sudan" }, { code: "es", name: "Spain" }, { code: "lk", name: "Sri Lanka" }, { code: "sd", name: "Sudan" },
  { code: "sr", name: "Suriname" }, { code: "se", name: "Sweden" }, { code: "ch", name: "Switzerland" }, { code: "sy", name: "Syria" },
  { code: "tj", name: "Tajikistan" }, { code: "tz", name: "Tanzania" }, { code: "th", name: "Thailand" },
  { code: "tl", name: "Timor-Leste", also: ["East Timor"] }, { code: "tg", name: "Togo" }, { code: "to", name: "Tonga" },
  { code: "tt", name: "Trinidad and Tobago", also: ["Trinidad"] }, { code: "tn", name: "Tunisia" }, { code: "tr", name: "Turkey", also: ["Türkiye", "Turkiye"] },
  { code: "tm", name: "Turkmenistan" }, { code: "tv", name: "Tuvalu" }, { code: "ug", name: "Uganda" }, { code: "ua", name: "Ukraine" },
  { code: "ae", name: "United Arab Emirates", also: ["UAE"] }, { code: "gb", name: "United Kingdom", also: ["UK", "Britain", "Great Britain"] },
  { code: "us", name: "United States", also: ["USA", "America", "United States of America"] }, { code: "uy", name: "Uruguay" },
  { code: "uz", name: "Uzbekistan" }, { code: "vu", name: "Vanuatu" }, { code: "va", name: "Vatican City", also: ["Vatican", "Holy See"] },
  { code: "ve", name: "Venezuela" }, { code: "vn", name: "Vietnam", also: ["Viet Nam"] }, { code: "ye", name: "Yemen" },
  { code: "zm", name: "Zambia" }, { code: "zw", name: "Zimbabwe" },
];

/** A name as typed, for matching: letters only, no accents, no case, no leading "the". */
export function plainName(s: string) {
  return s
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/&/g, "and")
    .replace(/^the\s+/, "")
    .replace(/\bsaint\b/g, "st")
    .replace(/[^a-z]/g, "");
}

const BY_NAME = new Map<string, Country>();
for (const c of COUNTRIES) for (const n of [c.name, ...(c.also ?? [])]) BY_NAME.set(plainName(n), c);

/** The country a typed name means, if any. */
export function countryNamed(typed: string): Country | null {
  return BY_NAME.get(plainName(typed)) ?? null;
}

/**
 * Whether two plain names are one slip apart: a letter missed, added, changed, or two side by side swapped
 * ("columbia", "phillipines" is two: not this). For typed answers (owner, 21 Dec 2026: "users should enter the answer
 * themselves").
 */
export function oneSlip(a: string, b: string) {
  if (a === b) return true;
  if (Math.abs(a.length - b.length) > 1) return false;
  let i = 0;
  while (i < a.length && i < b.length && a[i] === b[i]) i++;
  if (a.length === b.length) {
    if (a.slice(i + 1) === b.slice(i + 1)) return true; // one changed
    return a[i] === b[i + 1] && a[i + 1] === b[i] && a.slice(i + 2) === b.slice(i + 2); // two swapped
  }
  const [long, short] = a.length > b.length ? [a, b] : [b, a];
  return long.slice(i + 1) === short.slice(i); // one missed or added
}

/**
 * What a typed name could mean, out of `named` (each plain name → its thing): the exact name, or else everything one
 * slip from it (names of five letters or more). Another thing's own name never counts as a slip ("Niger" is Niger,
 * not Nigeria), but a slip between two counts for either ("Nigera": Nigeria or Niger).
 */
export function nearNamed<T>(typed: string, named: Map<string, T>): Set<T> {
  const t = plainName(typed);
  if (!t) return new Set();
  const exact = named.get(t);
  if (exact !== undefined) return new Set([exact]);
  const near = new Set<T>();
  if (t.length >= 5) for (const [n, thing] of named) if (n.length >= 5 && oneSlip(n, t)) near.add(thing);
  return near;
}

/** The one thing a typed name means (exact, or one slip that can mean only one thing), if any. */
export function guessNamed<T>(typed: string, named: Map<string, T>): T | null {
  const near = nearNamed(typed, named);
  return near.size === 1 ? [...near][0] : null;
}

/** The country a typed name means, allowing one slip. */
export function countryGuess(typed: string): Country | null {
  return guessNamed(typed, BY_NAME);
}

/** Whether a typed name can mean this country (guess the flag): its name, or one slip from it. */
export function namesCountry(typed: string, code: string) {
  return [...nearNamed(typed, BY_NAME)].some((c) => c.code === code);
}

/** The letter a country's own name starts with (its main name: "the Netherlands" is N). */
export const firstLetter = (c: Country) => c.name[0].toUpperCase();

/** The country a typed name means, if it's a name for it that starts with the letter ("Burma" counts for B, as
 * "Myanmar" does for M; a leading "the" doesn't count). */
export function countryFor(typed: string, letter: string, end = false): Country | null {
  const c = countryNamed(typed);
  if (!c) return null;
  const l = letter.toLowerCase();
  if (!end) return plainName(typed)[0] === l ? c : null;
  // Ending with the letter (owner, 25 Dec 2026: the same letters kept coming up): the name typed, or the country's own
  // name, ends with it ("Czech Republic" for C, "Czechia" for A)
  const lastOf = (s: string) => plainName(s).replace(/[^a-z]/g, "").slice(-1);
  return lastOf(typed) === l || lastOf(c.name) === l ? c : null;
}
