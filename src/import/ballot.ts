import type { Line } from "./lines";
import { CATEGORY_WORDS, JUNK } from "./words";

export type ImportedCategory = { group: string; name: string; nominees: string[] };
export type Imported = { categories: ImportedCategory[]; ignored: number };

/** "Winner:", "2nd place –", "Runner-up". An ordinal alone counts only before a colon or dash: Second Slice is a pizzeria. */
export const PLACE = new RegExp(
  "^(?:" +
    "(?:grand |first |1st |second |2nd |third |3rd |top )?(?:place )?(?:winners?|runners?[- ]?ups?|finalists?|honou?rable mentions?|nominees?|best of the best|last winner|(?:readers['’]? |critics['’]? )?(?:winning|votes?) pick)(?: \\(?ties?\\)?| for [^:]{3,60}(?=:))?" +
    "|(?:first|1st|second|2nd|third|3rd|fourth|4th|fifth|5th)[- ]?(?:place|prize|runners?[- ]?ups?)" +
    "|(?:editors?|readers?|people|staff)['’]?s?['’]? (?:pick|choice)" +
    "|(?:gold|silver|bronze|platinum|first|1st|second|2nd|third|3rd|fourth|4th|fifth|5th|favorite)(?=\\s*(?:[:.–—|-]|$))" +
  ")(?:\\s*[:.–—|-]+\\s*|\\s+|$)", "i");
/** "2. Moe's" is second place; "40 Volume Salon" is a name. */
const NUMBER = /^(?:#\d{1,2}[.):]?|\d{1,2}[.):])\s+(?=\S)/;
const words = (t: string) => t.toLowerCase().replace(/['’]/g, "").split(/[^a-z]+/).filter(Boolean);

/** How much a line sounds like a category: 0 to 1. */
export function soundsLikeCategory(text: string): number {
  const w = words(text);
  if (!w.length || text.length > 70) return 0;
  if (/^(best|favou?rite|top|most|friendliest|cutest|coolest|greatest)\b/i.test(text) && w.length > 1) return 1;
  if (/['’]s\b(?! (clothing|store|shop|boutique|apparel|shoes|wear|care|health|gym|camp|book|activit|birthday|party|toy))/i.test(text) || /\b(inc|llc|ltd|co|corp|pllc|md|dds|dmd|dvm)\b\.?$/i.test(text)) return 0.05;
  if (/\d/.test(text)) return 0.1;
  return w.filter((x) => CATEGORY_WORDS.has(x) || CATEGORY_WORDS.has(x.replace(/s$/, ""))).length / w.filter((x) => x.length > 2 || w.length === 1).length || 0;
}

/** "Joe's Diner, 12 Main St., 555-0134, joesdiner.com" is Joe's Diner. */
export function businessName(raw: string): string {
  let t = raw.replace(PLACE, "").replace(NUMBER, "").replace(TAIL, "").trim();
  t = t.replace(/\s*[|•·]\s.*$/, "").replace(/\s*(?:https?:\/\/|www\.)\S+.*$/i, "").replace(/[,;]?\s*\(?\d{3}\)?[-. ]\d{3}[-. ]\d{4}.*$/, "");
  t = t.replace(/[,;–—-]\s*(?:\d+\s|[A-Z][\w.]+(?: [A-Z][\w.]+)?,? (?:[A-Z]{2}|Ave|St|Rd|Blvd)\b).*$/, "").replace(/\s+[\w-]+\.(?:com|net|org|biz|co|us)\b.*$/i, "");
  t = t.replace(/\s+CHAMBER MEMBER$/, "").replace(/^tie:\s*/i, "").replace(/\.? Photos? (?:by|courtesy)\b.*$/i, "").replace(/\s*(?:[–—-]\s*)?\(?\d{1,3}(?:\.\d+)?\s?%\)?.*$/, "").replace(/\s*\((?:tie|tied|closed|winner)\)\.?/gi, "");
  return t.replace(/^[\s"“•*:–—-]+|[\s",;:*–—-]+$/g, "").trim();
}

/** Several names on one line: "A; B", "A • B", and after "Runners-up:" also "A, B and C". */
function split(text: string): string[] {
  const many = /^(runners[- ]?up|finalists|winners|nominees|honou?rable mentions|[^:]{0,20}\bties?\b)[^:]*:/i.test(text);
  const rest = text.replace(PLACE, "");
  return (many ? rest.split(/\s*;\s*|,\s+(?!(?:inc|llc|ltd|pllc|p\.?c|pa|co|corp|md|m\.d|dds|d\.d\.s|dmd|dvm|cpa|lcpc|psy\.?d|ph\.?d|esq|jr|sr)\b)(?:and |& )?|\s+[•|]\s+/i) : rest.split(/\s*[;•]\s+|\s+[•|/]\s+/)).map(businessName).filter(Boolean);
}
/** Bold and capitals vary between names in one list; the kind of line does not. */
const base = (style: string) => style.replace(/[*^]/g, "");
/** "A Greek dining experience that's equal parts elegance and flavor" describes a place; it does not name one. */
export const isSentence = (t: string) => { const w = t.split(" "); return /[“”"].{25,}/.test(t) || (w.length > 6 && w.filter((x) => /^[a-z]/.test(x)).length / w.length > 0.55); };
/** ", Winner" or "– Finalist" after the name says the same as "Winner:" before it. */
const TAIL = /\s*(?:[,–—|-]\s*|\s)\(?(?:gold |silver |bronze |platinum )?(?:winner|finalist|favou?rite|runner[- ]?up|(?:1st|2nd|3rd|first|second|third) place|nominee)\)?$/i;
export const usable = (name: string) => !isSentence(name) && name.length > 1 && name.length <= 80 && /[a-z]/i.test(name) && !JUNK.test(name) && name.split(" ").length <= 11;
const tidy = (t: string) => t.replace(/^["“\s]+|["”\s:.–—-]+$/g, "").replace(/\s+/g, " ");
/** Shouted headings read badly on a ballot. */
const calm = (t: string) => (/[a-z]/.test(t) ? t : t.toLowerCase().replace(/(^|[\s(/&-])([a-z])/g, (_, a: string, b: string) => a + b.toUpperCase()).replace(/\b(Bbq|Hvac|Cbd|Atv|Rv|Tv|Dj|Cpa|Ymca|Obgyn|Ob\/gyn)\b/gi, (m) => m.toUpperCase()));
export const categoryName = (t: string) => calm(tidy(t)).replace(/^best (?!of\b)(?=\S+)/i, (m, at: number) => (at === 0 ? "" : m)).replace(/^./, (c) => c.toUpperCase());

const pattern = (t: string) => t.toLowerCase().replace(/\d+/g, "#");

type Part = { text: string; style: string; place: boolean };

function parts(lines: Line[]): Part[] {
  const out: Part[] = [];
  const PAIR = /^(.{3,60}?)\s*(?::|\s[–—-]|\t)\s+(\S.*)$/;
  // One "Podiatrist: William Duke" could be anything. Twenty of them are a list.
  const listed = lines.filter((l) => l.text.length < 160 && !PLACE.test(l.text) && soundsLikeCategory(PAIR.exec(l.text)?.[1] ?? "") >= 0.5).length;
  const pairs = listed >= 8 && listed > lines.length * 0.1;
  let next = false;
  for (const { text, style } of lines) {
    if (JUNK.test(text) || !/[a-z]{2}/i.test(text)) continue;
    // "Winner:" on a line of its own says what the next line is.
    if (/^\W*$/.test(text.replace(PLACE, ""))) { next = true; continue; }
    // Some pages put "Bronze" after the name, right before the next "Best …".
    const place = PLACE.test(text) || (next && !/^(?:the )?(?:best|favou?rite)\b/i.test(text));
    next = false;
    // "Best burger: Joe's Diner" and "Best burger – Joe's Diner"
    const pair = !place && text.length < 160 ? PAIR.exec(text) : null;
    if (pair && (pairs || (soundsLikeCategory(pair[1]!) >= 0.5 && soundsLikeCategory(pair[2]!) < 0.8))) out.push({ text: pair[1]!, style: "pair-name", place: false }, { text: pair[2]!, style: "pair-value", place: false });
    else out.push({ text, style, place });
  }
  return out;
}

/**
 * Tries each look as "this is how categories are written here" and keeps the reading that makes the most sense.
 * With `example`, a category as it stands in the text, only lines that look like that one are categories.
 */
export function readBallot(lines: Line[], example = ""): Imported {
  const all = parts(lines);
  const wanted = example.trim().toLowerCase();
  const model = wanted ? (all.find((p) => tidy(p.text).toLowerCase() === tidy(wanted).toLowerCase()) ?? all.find((p) => p.text.toLowerCase().includes(wanted))) : undefined;
  if (wanted && !model) return { categories: [], ignored: all.length };
  if (model) {
    const read = attempt(all, (p) => p === model || (p.style === model.style && !p.place));
    return { categories: untitled(read.result), ignored: Math.max(0, all.length - read.used) };
  }
  const styles = [...new Set(all.map((p) => p.style))];
  let best: { score: number; result: ImportedCategory[]; used: number } = { score: 0, result: [], used: 0 };
  const count = (s: string) => all.filter((p) => p.style === s).length;
  const looks: { name: string; is: (p: Part) => boolean }[] = [
    // "Best burger", "Best bakery" … forty times over needs no other sign.
    { name: "starts with best", is: (p) => /^(?:the )?(?:best|favou?rite)\b/i.test(p.text) && !p.place && p.text.split(" ").length <= 12 },
    ...styles.filter((s) => count(s) >= 3).map((s) => ({ name: s, is: (p: Part) => (p.style === s || (/^h/.test(s) && base(p.style) === s)) && !p.place })),
    // No difference in look at all: go by the words.
    ...styles.filter((s) => count(s) >= 6).map((s) => ({ name: `${s} by words`, is: (p: Part) => p.style === s && !p.place && soundsLikeCategory(p.text) >= 0.6 })),
  ];
  for (const look of looks) {
    const read = attempt(all, look.is);
    if (read.score > best.score) best = read;
  }
  return { categories: untitled(best.result), ignored: Math.max(0, all.length - best.used) };
}

/** The headline of the page is not a group, even though everything stands under it. */
const untitled = (list: ImportedCategory[]) => (list.length && list.every((c) => c.group === list[0]!.group) && /\b(best of|choice|winners|awards?|20\d\d)\b/i.test(list[0]!.group) ? list.map((c) => ({ ...c, group: "" })) : list);

function attempt(all: Part[], isCategory: (p: Part) => boolean) {
  const marks = all.map((p) => isCategory(p) && p.text.length <= 70);
  // What do the lines under a category look like? The commonest look right after one.
  const after = new Map<string, number>();
  marks.forEach((m, i) => { const next = all[i + 1]; if (m && next && !marks[i + 1]) after.set(base(next.style), (after.get(base(next.style)) ?? 0) + 1); });
  const total = [...after.values()].reduce((a, b) => a + b, 0);
  const entries = new Set([...after].filter(([, n]) => n >= Math.max(1, total * 0.12)).map(([s]) => s));
  // "Runners-up" as a small heading: whatever the line after it looks like is an entry too.
  const placed = new Map<string, number>();
  for (const p of all) if (p.place) placed.set(base(p.style), (placed.get(base(p.style)) ?? 0) + 1);
  for (const [style, n] of placed) if (n >= 3 && n >= marks.filter(Boolean).length * 0.3) entries.add(style);
  const result: ImportedCategory[] = [];
  let group = "";
  let current: ImportedCategory | undefined;
  let used = 0;
  let likely = 0;
  let long = 0;
  const seen = new Map<string, ImportedCategory>();
  // "Winner: The Coffee Shop" is a name, however much it sounds like a category.
  const said = new Set<string>();
  all.forEach((p, i) => {
    if (marks[i]) {
      const next = all[i + 1];
      // A category followed straight away by another category is a heading over a group of them.
      if (next && marks[i + 1] && !(current && current.nominees.length === 0)) { group = calm(tidy(p.text)); current = undefined; used++; return; }
      const name = categoryName(p.text);
      const key = `${name.toLowerCase()}`;
      current = seen.get(key) ?? { group, name, nominees: [] };
      if (!seen.has(key)) { seen.set(key, current); result.push(current); likely += soundsLikeCategory(p.text); }
      used++;
      return;
    }
    if (p.text.length > 140) { long++; return; }
    if (current && (entries.has(base(p.style)) || p.place)) {
      const names = split(p.text).filter(usable);
      if (p.place) for (const n of names) said.add(n);
      // After ten names the list has ended and the page has moved on.
      if (names.length && current.nominees.length < 10) { for (const n of names) if (!current.nominees.some((x) => x.toLowerCase() === n.toLowerCase())) current.nominees.push(n); used++; }
      else if (PLACE.test(p.text)) used++;
    } else if (p.text.length <= 70 && /^h[1-4]/.test(p.style)) { group = calm(tidy(p.text)); current = undefined; used++; }
  });
  const filled = result.filter((c) => c.nominees.length);
  // Three make a list. Two are enough when it says beside the names who won.
  if (filled.length < (all.filter((p) => p.place).length >= 2 ? 2 : 3)) return { score: 0, result: [], used: 0 };
  // "Learn more", "10 nominees »", "CHAMBER MEMBER": words that come back under category after category belong to the page.
  const often = new Map<string, number>();
  for (const c of filled) for (const n of new Set(c.nominees.map(pattern))) often.set(n, (often.get(n) ?? 0) + 1);
  for (const c of filled) { const left = c.nominees.filter((n) => (often.get(pattern(n)) ?? 0) < Math.max(5, filled.length * 0.15)); if (left.length) c.nominees = left; }
  const names = filled.flatMap((c) => c.nominees);
  const wrong = names.filter((n) => !said.has(n) && soundsLikeCategory(n) >= 0.9).length / names.length;
  const sense = likely / result.length;
  // Any page has headings with text under them. Without category words or "winner" beside the names, it is not a list of awards.
  if (sense < 0.3 && all.filter((p) => p.place).length < filled.length * 0.5) return { score: 0, result: [], used: 0 };
  const fill = filled.length / result.length;
  const score = filled.length ** 0.75 * (0.15 + sense) * fill * (1 - wrong) * (all.length / (all.length + long * 0.5));
  return { score, result: filled, used };
}
