import { COUNTRIES } from "./countries.data";
import { plain, tidy } from "./text";

const ALIASES: Record<string, string> = {
  usa: "US", "u s a": "US", "u s": "US", us: "US", america: "US", "united states of america": "US", "united states usa": "US", "estados unidos": "US",
  uk: "GB", "u k": "GB", "great britain": "GB", britain: "GB", england: "GB", scotland: "GB", wales: "GB", "northern ireland": "GB",
  "united kingdom uk": "GB", "united kingdom of great britain and northern ireland": "GB",
  uae: "AE", "u a e": "AE", emirates: "AE", dubai: "AE", ksa: "SA",
  holland: "NL", "the netherlands": "NL", czechia: "CZ", "czech republic": "CZ", korea: "KR", "south korea": "KR", "republic of korea": "KR", "korea republic of": "KR", "north korea": "KP",
  russia: "RU", vietnam: "VN", "viet nam": "VN", taiwan: "TW", "hong kong": "HK", "hong kong sar": "HK", "hong kong sar china": "HK", macau: "MO", macao: "MO",
  "ivory coast": "CI", "cote d ivoire": "CI", turkey: "TR", turkiye: "TR", "republic of ireland": "IE", eire: "IE", iran: "IR", syria: "SY", laos: "LA",
  bolivia: "BO", venezuela: "VE", tanzania: "TZ", moldova: "MD", macedonia: "MK", "north macedonia": "MK", brunei: "BN", palestine: "PS", kosovo: "XK",
  "cape verde": "CV", swaziland: "SZ", burma: "MM", deutschland: "DE", espana: "ES", brasil: "BR", italia: "IT", oesterreich: "AT", osterreich: "AT",
  schweiz: "CH", suisse: "CH", svizzera: "CH", belgie: "BE", belgique: "BE", nederland: "NL", polska: "PL", sverige: "SE", norge: "NO", danmark: "DK", suomi: "FI",
  "p r china": "CN", prc: "CN", "peoples republic of china": "CN", "mainland china": "CN", bharat: "IN",
};

const byKey = new Map<string, string>();
const names = new Map<string, string>([["XK", "Kosovo"]]);
for (const [two, three, name] of COUNTRIES) {
  names.set(two, name);
  byKey.set(two.toLowerCase(), two);
  byKey.set(three.toLowerCase(), two);
  byKey.set(plain(name), two);
}
names.set("US", "United States");
names.set("GB", "United Kingdom");
names.set("RU", "Russia");
names.set("KR", "South Korea");
names.set("IR", "Iran");
names.set("TW", "Taiwan");
names.set("CN", "China");
names.set("TR", "Turkey");
byKey.set("united states", "US");

let localised = false;
function addLocalisedNames() {
  localised = true;
  for (const locale of ["en", "de", "fr", "es", "it", "pt", "nl", "pl", "sv"]) {
    let display: Intl.DisplayNames;
    try {
      display = new Intl.DisplayNames([locale], { type: "region", fallback: "none" });
    } catch {
      continue;
    }
    for (const [two] of COUNTRIES) {
      const name = display.of(two);
      if (name) {
        const key = plain(name);
        if (key && !byKey.has(key)) byKey.set(key, two);
      }
    }
  }
}
for (const [alias, code] of Object.entries(ALIASES)) byKey.set(alias, code);

export function parseCountry(value: string): string | null {
  const key = plain(tidy(value));
  if (!key) return null;
  const direct = byKey.get(key);
  if (direct) return direct;
  if (!localised) {
    addLocalisedNames();
    return byKey.get(key) ?? null;
  }
  return null;
}

export function countryName(code: string): string {
  return names.get(code) ?? code;
}
export const COUNTRY_OPTIONS = COUNTRIES.map(([code]) => ({ code, name: countryName(code) })).sort((a, b) => a.name.localeCompare(b.name));

export const REGIONS: Record<string, string[]> = {
  "North America": ["US", "CA"],
  "UK and Ireland": ["GB", "IE"],
  DACH: ["DE", "AT", "CH"],
  Benelux: ["BE", "NL", "LU"],
  Nordics: ["DK", "FI", "IS", "NO", "SE"],
  "Western Europe": ["GB", "IE", "DE", "AT", "CH", "FR", "BE", "NL", "LU", "ES", "PT", "IT", "DK", "FI", "IS", "NO", "SE"],
  "European Union": "AT BE BG HR CY CZ DK EE FI FR DE GR HU IE IT LV LT LU MT NL PL PT RO SK SI ES SE".split(" "),
  ANZ: ["AU", "NZ"],
  "Southeast Asia": ["SG", "MY", "ID", "TH", "PH", "VN"],
  GCC: ["AE", "SA", "QA", "KW", "BH", "OM"],
};

const STATES: Record<string, string> = {
  US: "AL:Alabama AK:Alaska AZ:Arizona AR:Arkansas CA:California CO:Colorado CT:Connecticut DE:Delaware DC:District_of_Columbia FL:Florida GA:Georgia HI:Hawaii ID:Idaho IL:Illinois IN:Indiana IA:Iowa KS:Kansas KY:Kentucky LA:Louisiana ME:Maine MD:Maryland MA:Massachusetts MI:Michigan MN:Minnesota MS:Mississippi MO:Missouri MT:Montana NE:Nebraska NV:Nevada NH:New_Hampshire NJ:New_Jersey NM:New_Mexico NY:New_York NC:North_Carolina ND:North_Dakota OH:Ohio OK:Oklahoma OR:Oregon PA:Pennsylvania PR:Puerto_Rico RI:Rhode_Island SC:South_Carolina SD:South_Dakota TN:Tennessee TX:Texas UT:Utah VT:Vermont VA:Virginia WA:Washington WV:West_Virginia WI:Wisconsin WY:Wyoming",
  CA: "AB:Alberta BC:British_Columbia MB:Manitoba NB:New_Brunswick NL:Newfoundland_and_Labrador NS:Nova_Scotia NT:Northwest_Territories NU:Nunavut ON:Ontario PE:Prince_Edward_Island QC:Quebec SK:Saskatchewan YT:Yukon",
  AU: "ACT:Australian_Capital_Territory NSW:New_South_Wales NT:Northern_Territory QLD:Queensland SA:South_Australia TAS:Tasmania VIC:Victoria WA:Western_Australia",
};
const stateLookup = new Map<string, string>();
export const STATE_OPTIONS: { code: string; name: string; country: string }[] = [];
for (const [country, listText] of Object.entries(STATES)) {
  for (const pair of listText.split(" ")) {
    const [abbr, raw] = pair.split(":") as [string, string];
    const name = raw.replace(/_/g, " ");
    const code = `${country}-${abbr}`;
    stateLookup.set(`${country}:${abbr.toLowerCase()}`, code);
    stateLookup.set(`${country}:${plain(name)}`, code);
    STATE_OPTIONS.push({ code, name, country });
  }
}
const STATE_ALIASES: Record<string, string> = { "washington dc": "US-DC", "washington d c": "US-DC", "d c": "US-DC", calif: "US-CA", mass: "US-MA", penn: "US-PA", "new york state": "US-NY", quebec: "CA-QC" };

/** Without a country, only names that exist in exactly one country are accepted. */
export function parseState(value: string, country: string | null): string | null {
  const key = plain(tidy(value));
  if (!key) return null;
  if (STATE_ALIASES[key] && (!country || STATE_ALIASES[key].startsWith(country))) return STATE_ALIASES[key];
  if (country) return stateLookup.get(`${country}:${key.replace(/^(us|ca|au) /, "")}`) ?? null;
  const hits = Object.keys(STATES)
    .map((c) => stateLookup.get(`${c}:${key}`))
    .filter((x): x is string => Boolean(x));
  return hits.length === 1 ? hits[0]! : null;
}
export function stateName(code: string): string {
  return STATE_OPTIONS.find((s) => s.code === code)?.name ?? code;
}
