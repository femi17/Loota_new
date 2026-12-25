/**
 * Capital Cities (owner, 26 Dec 2026): "Country|Capital|other names that count". The well-known ones for keys 1–2,
 * the rest from key 3. Where a country has two capitals (or the seat of government isn't the capital), both count.
 */
const MID = `France|Paris
Germany|Berlin
Italy|Rome
Spain|Madrid
the United Kingdom|London
the United States|Washington|Washington DC;Washington D.C.
Canada|Ottawa
Mexico|Mexico City
Brazil|Brasilia|Brasília
Argentina|Buenos Aires
Japan|Tokyo
China|Beijing|Peking
India|New Delhi|Delhi
Russia|Moscow
Egypt|Cairo
Kenya|Nairobi
Nigeria|Abuja
Ghana|Accra
South Africa|Pretoria|Cape Town;Bloemfontein;Tshwane
Ethiopia|Addis Ababa
Australia|Canberra
Portugal|Lisbon|Lisboa
Greece|Athens
Turkey|Ankara
Ireland|Dublin
the Netherlands|Amsterdam|The Hague
Belgium|Brussels
Sweden|Stockholm
Norway|Oslo
Denmark|Copenhagen
Finland|Helsinki
Poland|Warsaw
Austria|Vienna|Wien
Switzerland|Bern|Berne
Hungary|Budapest
the Czech Republic|Prague|Praha
South Korea|Seoul
Thailand|Bangkok
Indonesia|Jakarta
the Philippines|Manila
Vietnam|Hanoi
Saudi Arabia|Riyadh
Iran|Tehran|Teheran
Iraq|Baghdad
Pakistan|Islamabad
Bangladesh|Dhaka|Dacca
Senegal|Dakar
Morocco|Rabat
Algeria|Algiers
Tunisia|Tunis
Uganda|Kampala
Rwanda|Kigali
Zimbabwe|Harare
Zambia|Lusaka
Cameroon|Yaounde|Yaoundé
Peru|Lima
Colombia|Bogota|Bogotá
Chile|Santiago
Cuba|Havana
Jamaica|Kingston
New Zealand|Wellington
Ukraine|Kyiv|Kiev
Venezuela|Caracas
Sierra Leone|Freetown
Liberia|Monrovia
Angola|Luanda
Libya|Tripoli
Sudan|Khartoum
Lebanon|Beirut
Syria|Damascus
Qatar|Doha
the United Arab Emirates|Abu Dhabi
Afghanistan|Kabul
Nepal|Kathmandu
Malaysia|Kuala Lumpur|Putrajaya
Scotland|Edinburgh
Wales|Cardiff
England|London`;

const HARD = `Tanzania|Dodoma
Cote d'Ivoire (Ivory Coast)|Yamoussoukro
Burkina Faso|Ouagadougou
Mali|Bamako
Niger|Niamey
Chad|N'Djamena|Ndjamena
Benin|Porto-Novo|Cotonou
Togo|Lome|Lomé
the Gambia|Banjul
Guinea|Conakry
Guinea-Bissau|Bissau
Mauritania|Nouakchott
Cape Verde|Praia
Gabon|Libreville
the Republic of the Congo|Brazzaville
the Democratic Republic of the Congo|Kinshasa
the Central African Republic|Bangui
Equatorial Guinea|Malabo|Ciudad de la Paz
Eritrea|Asmara
Djibouti|Djibouti|Djibouti City
Somalia|Mogadishu
South Sudan|Juba
Burundi|Gitega
Malawi|Lilongwe
Mozambique|Maputo
Madagascar|Antananarivo
Botswana|Gaborone
Namibia|Windhoek
Lesotho|Maseru
Eswatini (Swaziland)|Mbabane|Lobamba
Mauritius|Port Louis
Seychelles|Victoria
Comoros|Moroni
Kazakhstan|Astana|Nur-Sultan
Uzbekistan|Tashkent
Turkmenistan|Ashgabat
Kyrgyzstan|Bishkek
Tajikistan|Dushanbe
Mongolia|Ulaanbaatar|Ulan Bator
Myanmar|Naypyidaw|Nay Pyi Taw;Naypyitaw
Laos|Vientiane
Cambodia|Phnom Penh
Sri Lanka|Sri Jayawardenepura Kotte|Colombo;Kotte
Bhutan|Thimphu
the Maldives|Male|Malé
Brunei|Bandar Seri Begawan
East Timor|Dili
Papua New Guinea|Port Moresby
Fiji|Suva
Samoa|Apia
Tonga|Nuku'alofa|Nukualofa
Vanuatu|Port Vila
the Solomon Islands|Honiara
Iceland|Reykjavik|Reykjavík
Estonia|Tallinn
Latvia|Riga
Lithuania|Vilnius
Belarus|Minsk
Moldova|Chisinau|Chișinău
Romania|Bucharest
Bulgaria|Sofia
Serbia|Belgrade
Croatia|Zagreb
Slovenia|Ljubljana
Slovakia|Bratislava
Bosnia and Herzegovina|Sarajevo
Montenegro|Podgorica
North Macedonia|Skopje
Albania|Tirana
Malta|Valletta
Cyprus|Nicosia
Luxembourg|Luxembourg|Luxembourg City
Liechtenstein|Vaduz
Andorra|Andorra la Vella
Georgia (the country)|Tbilisi
Armenia|Yerevan
Azerbaijan|Baku
Jordan|Amman
Kuwait|Kuwait City|Kuwait
Bahrain|Manama
Oman|Muscat
Yemen|Sanaa|Sana'a
Ecuador|Quito
Bolivia|Sucre|La Paz
Paraguay|Asuncion|Asunción
Uruguay|Montevideo
Guyana|Georgetown
Suriname|Paramaribo
Panama|Panama City
Costa Rica|San Jose|San José
Nicaragua|Managua
Honduras|Tegucigalpa
El Salvador|San Salvador
Guatemala|Guatemala City
Belize|Belmopan
Haiti|Port-au-Prince
the Dominican Republic|Santo Domingo
the Bahamas|Nassau
Barbados|Bridgetown
Trinidad and Tobago|Port of Spain
Saint Lucia|Castries
Grenada|St. George's|Saint Georges
North Korea|Pyongyang
Canada (a trick: not Toronto)|Ottawa
Australia (a trick: not Sydney)|Canberra
Brazil (a trick: not Rio)|Brasilia|Brasília
Turkey (a trick: not Istanbul)|Ankara
Nigeria (a trick: not Lagos)|Abuja
Switzerland (a trick: not Zurich or Geneva)|Bern|Berne
Morocco (a trick: not Casablanca)|Rabat
Vietnam (a trick: not Ho Chi Minh City)|Hanoi
Pakistan (a trick: not Karachi)|Islamabad
New Zealand (a trick: not Auckland)|Wellington`;

function rows(text: string): [string, string[]][] {
  return text.split("\n").map((line) => {
    const [country, capital, also] = line.split("|");
    return [`What is the capital of ${country}?`, [capital, ...(also ? also.split(";") : [])]];
  });
}

export const CAPITALS = { mid: rows(MID), hard: rows(HARD) };
