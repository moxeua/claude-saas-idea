import { INDUSTRIES, type Industry } from "./types";
import { plain, tidy } from "./text";

export interface Range {
  min: number;
  max: number;
  /** Set when a spreadsheet turned the range into a date. */
  repaired?: string;
}

const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];

function count(text: string): number | null {
  const m = /^(\d+(?:[.,]\d+)*)\s*(k|m|thousand|million)?$/i.exec(text.trim());
  if (!m) return null;
  let digits = m[1]!;
  const unit = m[2]?.toLowerCase();
  if (unit && /^\d+[.,]\d{1,2}$/.test(digits)) digits = digits.replace(",", ".");
  else digits = digits.replace(/[.,](?=\d{3}(?:\D|$))/g, "").replace(",", ".");
  const n = Number(digits);
  if (!Number.isFinite(n)) return null;
  return Math.round(n * (unit?.startsWith("k") || unit === "thousand" ? 1_000 : unit?.startsWith("m") ? 1_000_000 : 1));
}

/** Reads "51-200", "1,000+", "5k to 10k", "<50", "250 employees" and the "Nov-50" that Excel makes of "11-50". */
export function parseEmployees(raw: string): Range | null {
  let v = tidy(raw)
    .toLowerCase()
    .replace(/\b(?:employees?|staff|people|fte|ftes|headcount|company size|emp)\b/g, "")
    .replace(/[()~≈]/g, "")
    .replace(/\s+/g, " ")
    .trim();
  if (!v) return null;
  if (v === "self employed" || v === "self-employed") return { min: 1, max: 1 };

  const monthFirst = /^([a-z]{3})[- ](\d{1,4})$/.exec(v);
  const dayFirst = /^(\d{1,2})[- ]([a-z]{3})$/.exec(v);
  if (monthFirst && MONTHS.includes(monthFirst[1]!)) {
    const a = MONTHS.indexOf(monthFirst[1]!) + 1;
    const b = Number(monthFirst[2]);
    if (b > a) return { min: a, max: b, repaired: `${a}-${b}` };
  }
  if (dayFirst && MONTHS.includes(dayFirst[2]!)) {
    const day = Number(dayFirst[1]);
    const month = MONTHS.indexOf(dayFirst[2]!) + 1;
    const [a, b] = month < day ? [month, day] : [day, month];
    if (a !== b) return { min: a, max: b, repaired: `${a}-${b}` };
  }

  const over = /^(?:>|>=|more than|over|above|at least)\s*(.+)$/.exec(v) ?? /^(.+?)\s*(?:\+|and above|and over|or more|and up|plus)$/.exec(v);
  if (over) {
    const n = count(over[1]!);
    return n === null ? null : { min: n, max: Number.POSITIVE_INFINITY };
  }
  const under = /^(?:<|<=|less than|under|below|up to|fewer than)\s*(.+)$/.exec(v);
  if (under) {
    const n = count(under[1]!);
    return n === null ? null : { min: 1, max: n };
  }
  v = v.replace(/\s*(?:–|—|to|bis|à)\s*/g, "-").replace(/\s*-\s*/g, "-");
  const parts = v.split("-");
  if (parts.length === 2) {
    let a = count(parts[0]!);
    const b = count(parts[1]!);
    if (a === null || b === null) return null;
    // "1-5k" means 1k to 5k.
    if (/[km]$/.test(parts[1]!) && !/[km]$/.test(parts[0]!) && a < 1000) a = count(`${parts[0]}${parts[1]!.slice(-1)}`)!;
    return a <= b ? { min: a, max: b } : null;
  }
  const n = count(v);
  return n === null || n < 1 ? null : { min: n, max: n };
}

export function rangeText(min: number | null, max: number | null): string {
  const f = (n: number) => n.toLocaleString("en-US");
  if (min && max) return `${f(min)} to ${f(max)} employees`;
  if (min) return `${f(min)} or more employees`;
  if (max) return `up to ${f(max)} employees`;
  return "any size";
}

const INDUSTRY_WORDS: Record<Industry, RegExp> = {
  software: /\b(?:software|saas|internet|computer software|apps?|online services|technology|high tech|computer games|artificial intelligence)\b/,
  it_services: /\b(?:it services|information technology|it consulting|computer (?:networking|hardware)|computer and network security|cyber ?security|managed services|data processing|hosting|it)\b/,
  telecom: /\b(?:telecom\w*|wireless|isp)\b/,
  financial_services: /\b(?:financ\w*|bank\w*|capital markets?|investment\w*|venture capital|private equity|credit|fintech|accounting services|payments?|asset management|securities)\b/,
  insurance: /\binsurance\b/,
  healthcare: /\b(?:health ?care|health|hospitals?|medical practice|medical|wellness|mental health|clinic\w*|dental|nursing)\b/,
  life_sciences: /\b(?:pharma\w*|biotech\w*|life sciences?|medical devices?|clinical research)\b/,
  manufacturing: /\b(?:manufactur\w*|industrial|machinery|electrical|electronic\w*|semiconductors?|chemicals?|plastics|glass|ceramics|paper|packaging|textiles?|steel|metals?|mechanical|automation|engineering)\b/,
  automotive: /\b(?:automotive|vehicles?|cars?|motor)\b/,
  aerospace_defense: /\b(?:aerospace|aviation|defen[cs]e|space|military)\b/,
  energy_utilities: /\b(?:energy|utilit\w+|oil|gas|renewables?|power|water|mining|solar|environmental services)\b/,
  construction: /\b(?:construction|building materials?|civil engineering|architecture and planning|architecture|contractors?)\b/,
  real_estate: /\b(?:real estate|property|commercial real estate)\b/,
  retail: /\b(?:retail|supermarkets?|e ?commerce|wholesale|stores?)\b/,
  consumer_goods: /\b(?:consumer (?:goods|electronics|services|products)|apparel|fashion|luxury goods|cosmetics|furniture|sporting goods|cpg|fmcg|jewelry)\b/,
  food_beverage: /\b(?:food|beverages?|restaurants?|wine|spirits|dairy|catering|drink)\b/,
  transport_logistics: /\b(?:transport\w*|logistics|supply chain|shipping|freight|trucking|railroad|airlines?|maritime|warehousing|package)\b/,
  travel_hospitality: /\b(?:travel|hospitality|hotels?|leisure|tourism|recreation\w*|gambling|casinos?|events services)\b/,
  media_entertainment: /\b(?:media|entertainment|publishing|broadcast\w*|music|film|motion pictures|newspapers?|animation|sports|gaming|performing arts|online media)\b/,
  marketing_advertising: /\b(?:marketing|advertising|public relations|market research|graphic design)\b/,
  professional_services: /\b(?:professional services|management consulting|consulting|business services|staffing|recruit\w*|human resources|accounting|outsourcing|facilities services|security and investigations|professional training|design services|translation|business consulting)\b/,
  legal_services: /\b(?:law|legal|law practice)\b/,
  education: /\b(?:education\w*|e ?learning|higher education|universit\w+|schools?|college|primary secondary|k 12|academic)\b/,
  government: /\b(?:government|public (?:sector|administration|safety|policy)|federal|municipal\w*|judiciary|law enforcement|state and local|legislative|political)\b/,
  nonprofit: /\b(?:non ?profit|charit\w+|ngo|philanthropy|religious|civic|social organi[sz]ation|fund ?raising|associations?)\b/,
  agriculture: /\b(?:agricultur\w*|farming|ranching|fishery|dairy|forestry)\b/,
};

export function readIndustry(raw: string): Industry[] {
  const text = plain(raw);
  if (!text) return [];
  return INDUSTRIES.filter((i) => INDUSTRY_WORDS[i].test(text));
}

export interface ParsedDate {
  date: Date;
  /** Day and month could be swapped: 04/05/2026. */
  ambiguous: boolean;
}

function utc(y: number, m: number, d: number): Date | null {
  if (y < 100) y += 2000;
  if (y < 1990 || y > 2100 || m < 1 || m > 12 || d < 1 || d > 31) return null;
  const date = new Date(Date.UTC(y, m - 1, d));
  return date.getUTCMonth() === m - 1 ? date : null;
}

export function parseDate(raw: string, order: "mdy" | "dmy" = "mdy"): ParsedDate | null {
  const v = tidy(raw);
  if (!v) return null;
  const iso = /^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})(?:[T ].*)?$/.exec(v);
  if (iso) {
    const date = utc(+iso[1]!, +iso[2]!, +iso[3]!);
    return date && { date, ambiguous: false };
  }
  const slashed = /^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4}|\d{2})(?:[ ,T].*)?$/.exec(v);
  if (slashed) {
    const a = +slashed[1]!;
    const b = +slashed[2]!;
    const y = +slashed[3]!;
    const dotted = v.includes(".");
    const useDmy = a > 12 || (b <= 12 && (order === "dmy" || dotted));
    const date = useDmy ? utc(y, b, a) : utc(y, a, b);
    return date && { date, ambiguous: a <= 12 && b <= 12 && a !== b && !dotted };
  }
  // Excel stores dates as days since 1899-12-30.
  if (/^\d{5}(?:\.\d+)?$/.test(v)) {
    const serial = Math.floor(Number(v));
    if (serial > 32874 && serial < 73051) return { date: new Date(Date.UTC(1899, 11, 30) + serial * 86_400_000), ambiguous: false };
    return null;
  }
  const words = /^(?:[a-z]{3,9},?\s+)?(?:(\d{1,2})(?:st|nd|rd|th)?[\s-]+([a-z]{3,9})[\s,-]+(\d{4}|\d{2})|([a-z]{3,9})\s+(\d{1,2})(?:st|nd|rd|th)?,?\s+(\d{4}))(?:[ ,T].*)?$/i.exec(v);
  if (words) {
    const month = MONTHS.indexOf((words[2] ?? words[4])!.slice(0, 3).toLowerCase()) + 1;
    const date = utc(+(words[3] ?? words[6])!, month, +(words[1] ?? words[5])!);
    return date && { date, ambiguous: false };
  }
  return null;
}

/** A file rarely mixes styles, so one 25/04/2026 settles how to read the whole column. */
export function detectDateOrder(values: string[]): "mdy" | "dmy" | null {
  let first = 0;
  let second = 0;
  for (const value of values) {
    const m = /^(\d{1,2})[-/](\d{1,2})[-/]\d{2,4}/.exec(tidy(value));
    if (!m) continue;
    if (+m[1]! > 12) first++;
    if (+m[2]! > 12) second++;
  }
  if (first === second) return null;
  return first > second ? "dmy" : "mdy";
}

export function isoDate(d: Date): string {
  return d.toISOString().slice(0, 10);
}

const PARTICLES = new Set(["van", "von", "de", "der", "den", "del", "della", "di", "da", "dos", "la", "le", "bin", "al", "ter", "ten"]);
/** Only touches names typed entirely in one case. "McDonald" and "de la Cruz" stay as they are. */
export function tidyName(raw: string): string {
  const v = tidy(raw).replace(/^["']+|["',;]+$/g, "");
  if (v.length < 2 || (v !== v.toUpperCase() && v !== v.toLowerCase())) return v;
  if (v === v.toUpperCase() && v.length <= 2) return v;
  if (!/\p{L}/u.test(v)) return v;
  return v
    .toLowerCase()
    .split(" ")
    .map((w, i) =>
      i > 0 && PARTICLES.has(w) ? w : w.replace(/(^|[-'’])(\p{L})/gu, (_, sep: string, letter: string) => sep + letter.toUpperCase()).replace(/^Mc(\p{L})/u, (_, l: string) => `Mc${l.toUpperCase()}`),
    )
    .join(" ");
}

export function splitName(full: string): { first: string; last: string } {
  const v = tidy(full);
  const comma = /^([^,]+),\s*(.+)$/.exec(v);
  if (comma) return { first: comma[2]!, last: comma[1]! };
  const words = v.replace(/^(?:mr|mrs|ms|miss|dr|prof)\.?\s+/i, "").split(" ");
  if (words.length < 2) return { first: words[0] ?? "", last: "" };
  let cut = 1;
  while (cut < words.length - 1 && !PARTICLES.has(words[cut]!.toLowerCase())) cut++;
  return { first: words.slice(0, cut).join(" "), last: words.slice(cut).join(" ") };
}

const TEST_NAMES = new Set(["test", "tester", "testing", "test test", "asdf", "asdfg", "qwerty", "abc", "abcd", "xyz", "xxx", "aaa", "foo", "foo bar", "john doe", "jane doe", "mickey mouse", "donald duck", "bugs bunny", "homer simpson", "firstname", "lastname", "first name", "last name", "first last", "name", "sample", "example", "dummy", "fake", "anonymous", "nobody", "no name"]);
/** "certain" entries fail; "maybe" goes to a person. */
export function testEntry(first: string, last: string, email: string): "certain" | "maybe" | null {
  const f = plain(first);
  const l = plain(last);
  const full = `${f} ${l}`.trim();
  if (/@(?:example\.(?:com|org|net)|test\.(?:com|test)|asdf\.\w+|abc\.com)$/i.test(email) || /^(?:test|asdf|qwerty)\d*@/i.test(email)) return "certain";
  if (full && (TEST_NAMES.has(full) || (TEST_NAMES.has(f) && (!l || TEST_NAMES.has(l))))) return "certain";
  if (/^(\p{L})\1{2,}$/u.test(f) || /^(\p{L})\1{2,}$/u.test(l)) return "certain";
  if (/\d/.test(first + last) || (f && !/\p{L}/u.test(f))) return "maybe";
  if (f.length > 1 && f === l) return "maybe";
  return null;
}
