import { nameKey } from "../lib/names";
import type { Line } from "./lines";
import { CATEGORY_WORDS, JUNK } from "./words";

export type ImportedCategory = { group: string; name: string; nominees: string[] };
/** A line that is not in the result, with the categories it stood under. `page` marks what looks like the page around the list. */
export type Unread = { text: string; under: string[]; page: boolean };
/** Two spellings of one business in one category. The first one stays. */
export type Joined = { category: string; kept: string; left: string };
export type Imported = { categories: ImportedCategory[]; ignored: number; unread: Unread[]; joined: Joined[] };

/** Nothing gets lost quietly: every line is in the list, or named as joined or as not read. */
export function finish(categories: ImportedCategory[], ignored: number, rest: Unread[]): Imported {
  const joined: Joined[] = [];
  const list = categories.map((c) => {
    const kept = new Map<string, string>();
    for (const n of c.nominees) { const key = nameKey(n) || n; const same = kept.get(key); if (same === undefined) kept.set(key, n); else if (same !== n) joined.push({ category: c.name, kept: same, left: n }); }
    return { ...c, nominees: [...kept.values()] };
  });
  const there = new Set(list.flatMap((c) => c.nominees.map((n) => `${c.name}\n${n.toLowerCase()}`)));
  const unread = new Map<string, Unread>();
  for (const r of rest) {
    const under = r.under.filter((c) => list.some((x) => x.name === c) && !there.has(`${c}\n${r.text.toLowerCase()}`));
    if (r.under.length && !under.length && list.some((x) => r.under.includes(x.name))) continue;
    const key = r.text.toLowerCase();
    const known = unread.get(key);
    if (known) known.under = [...new Set([...known.under, ...under])]; else unread.set(key, { text: r.text.slice(0, 300), under, page: r.page });
  }
  return { categories: list, ignored, unread: [...unread.values()], joined };
}

/** "Winner:", "2nd place –", "Runner-up". An ordinal alone counts only before a colon or dash: Second Slice is a pizzeria. */
export const PLACE = new RegExp(
  "^(?:" +
    "(?:grand |first |1st |second |2nd |third |3rd |top )?(?:place )?(?:winners?|runners?[- ]?ups?|finalists?|honou?rable mentions?|nominees?|best of the best|last winner|(?:readers['’]? |critics['’]? )?(?:winning|votes?) pick)(?: \\(?ties?\\)?| for [^:]{3,60}(?=:))?" +
    "|(?:first|1st|second|2nd|third|3rd|fourth|4th|fifth|5th)[- ]?(?:place|prize|runners?[- ]?ups?)" +
    "|(?:editors?|readers?|people|staff)['’]?s?['’]? (?:pick|choice)" +
    "|(?:gold|silver|bronze|platinum|first|1st|second|2nd|third|3rd|fourth|4th|fifth|5th|favorite)(?=\\s*(?:[:.–—|-]|$))" +
  ")(?:\\s*[:.–—|-]+\\s*|\\s+|$)", "i");
/** "2. Moe's" is second place; "40 Volume Salon" is a name. */
const NUMBER = /^(?:#\d{1,3}[.):]?|\d{1,3}[.):])\s+(?=\S)/;
const words = (t: string) => t.toLowerCase().replace(/['’]/g, "").split(/[^a-z]+/).filter(Boolean);

/** How much a line sounds like a category: 0 to 1. */
export function soundsLikeCategory(text: string): number {
  const w = words(text);
  if (!w.length || text.length > 70) return 0;
  if (/^(best|favou?rite|top|most|friendliest|cutest|coolest|greatest)\b/i.test(text) && w.length > 1) return 1;
  if (/['’]s\b(?! (clothing|store|shop|boutique|apparel|shoes|wear|care|health|gym|camp|book|activit|birthday|party|toy))/i.test(text) || /\b(inc|llc|ltd|co|corp|pllc|md|dds|dmd|dvm)\b\.?$/i.test(text)) return 0.05;
  if (/\d/.test(text)) return 0.1;
  // "DJ E-V" has one word of two letters that counts and none that is longer: that is not an endless likeness.
  return Math.min(1, w.filter((x) => CATEGORY_WORDS.has(x) || CATEGORY_WORDS.has(x.replace(/s$/, ""))).length / Math.max(1, w.filter((x) => x.length > 2 || w.length === 1).length));
}

/** "Joe's Diner, 12 Main St., 555-0134, joesdiner.com" is Joe's Diner. */
export function businessName(raw: string): string {
  let t = raw.replace(PLACE, "").replace(NUMBER, "").replace(TAIL, "").trim();
  t = t.replace(/\s*[|•·]\s.*$/, "").replace(/\s*(?:https?:\/\/|www\.)\S+.*$/i, "").replace(/[,;]?\s*\(?\d{3}\)?[-. ]\d{3}[-. ]\d{4}.*$/, "");
  t = t.replace(/[,;–—-]\s*(?:\d+\s|[A-Z][\w.]+(?: [A-Z][\w.]+)?,? (?:[A-Z]{2}|Ave|St|Rd|Blvd)\b).*$/, "").replace(/\s+[\w-]+\.(?:com|net|org|biz|co|us)\b.*$/i, "");
  t = t.replace(/\s+CHAMBER MEMBER$/, "").replace(/^tie:\s*/i, "").replace(/\.? Photos? (?:by|courtesy)\b.*$/i, "").replace(/\s*(?:[–—-]\s*)?\(?\d{1,3}(?:\.\d+)?\s?%\)?.*$/, "").replace(/\s*\((?:tie|tied|closed|winner)\)\.?/gi, "");
  return t.replace(/^[\s"“•*:–—-]+|[\s",;:*–—-]+$/g, "").trim();
}

/** After these words come several names in one line. */
const LISTED = /^(runners[- ]?up|finalists|winners|nominees|honou?rable mentions|[^:]{0,20}\bties?\b)[^:]*:/i;
/** Several names on one line: "A; B", "A • B", and after "Runners-up:" also "A, B and C". */
function split(text: string, slashes = true): string[] {
  const rest = text.replace(PLACE, "");
  const pieces = rest.split(/,\s+/);
  // "Joe's, Tony's, Slice House" are three. "Joe's Diner, 12 Main St" and "Joe's Diner, Dallas, TX" are one.
  const many = LISTED.test(text) || (pieces.length > 2 && !/[\d;•|]/.test(rest) && pieces.every((x) => x.length > 2 && /^(?:and |& )?["“]?\p{Lu}/u.test(x)));
  return (many ? rest.split(/\s*;\s*|,\s+(?!(?:inc|llc|ltd|pllc|p\.?c|pa|co|corp|md|m\.d|dds|d\.d\.s|dmd|dvm|cpa|lcpc|psy\.?d|ph\.?d|esq|jr|sr)\b)(?:and |& )?|\s+[•|]\s+/i) : rest.split(slashes ? /\s*[;•]\s+|\s+[•|/]\s+/ : /\s*[;•]\s+|\s+[•|]\s+/)).map(businessName).filter(Boolean);
}
/** "Best of Harborton 2026" over a list is its title. */
const TITLE = /^(?:the )?(?:best of\b|.{0,40}(?:readers|people|reader|community)['’]?s?['’]? choice\b).*\b(?:19|20)\d\d\b|^(?:the )?(?:19|20)\d\d\b.{0,60}\b(?:best of|choice|winners|awards?)\b/i;
/** Bold and capitals vary between names in one list; the kind of line does not. */
const base = (style: string) => style.replace(/[*^]/g, "");
/** "A Greek dining experience that's equal parts elegance and flavor" describes a place; it does not name one. */
export const isSentence = (t: string) => { const w = t.split(" "); return /[“”"].{25,}/.test(t) || (w.length > 6 && w.filter((x) => /^[a-z]/.test(x)).length / w.length > 0.55); };
/** ", Winner" or "– Finalist" after the name says the same as "Winner:" before it. */
const TAIL = /\s*(?:(?:[,–—|-]\s*|\s)\(?(?:gold |silver |bronze |platinum )?(?:winner|finalist|favou?rite|runner[- ]?up|(?:1st|2nd|3rd|first|second|third) place|nominee)|[–—|(-]\s*[\w'’]+ (?:choice|pick|fave|favou?rite|winner))\)?(?:\s*\(tied?\)?)?$/i;
/** "Best Birria Winner: Las Carretas Finalists: Black Bean Deli, Taqueria Ameca" is a whole category on one line. */
const WHOLE = /^(?:.{0,200}?\s(?=best\s))?(.{3,70}?)\s+winners?\s*:\s+(.+?)(?:\s+((?:finalists?|runners?[- ]?up|honou?rable mentions?)\s*:\s+.+?))?(?:\s+(?:credit\s*:|photos? (?:by|via|courtesy)\b).*)?$/i;
export const usable = (name: string) => !isSentence(name) && name.length > 1 && name.length <= 80 && /[a-z]/i.test(name) && !JUNK.test(name) && name.split(" ").length <= 11;
const tidy = (t: string) => t.replace(/^["“\s]+|["”\s:.–—-]+$/g, "").replace(/\s+/g, " ");
/** Shouted headings read badly on a ballot. */
const calm = (t: string) => (/[a-z]/.test(t) ? t : t.toLowerCase().replace(/(^|[\s(/&-])([a-z])/g, (_, a: string, b: string) => a + b.toUpperCase()).replace(/\b(Bbq|Hvac|Cbd|Atv|Rv|Tv|Dj|Cpa|Ymca|Obgyn|Ob\/gyn)\b/gi, (m) => m.toUpperCase()));
export const categoryName = (t: string) => calm(tidy(t)).replace(/^best (?!of\b)(?=\S+)/i, (m, at: number) => (at === 0 ? "" : m)).replace(/^./, (c) => c.toUpperCase());

const BEST_LINE = /^(?:the )?(?:best|favou?rite)\b/i;
const pattern = (t: string) => t.toLowerCase().replace(/\d+/g, "#");

type Part = { text: string; style: string; place: boolean; title?: boolean; gap?: boolean };

function parts(lines: Line[]): Part[] {
  const out: Part[] = [];
  const PAIR = /^(.{3,60}?)\s*(?::|\s[–—|-]|\t)\s+(\S.*)$/;
  // One "Podiatrist: William Duke" could be anything. Twenty of them are a list.
  const listed = lines.filter((l) => l.text.length < 160 && !PLACE.test(l.text) && soundsLikeCategory(PAIR.exec(l.text)?.[1] ?? "") >= 0.5).length;
  const pairs = listed >= 8 && listed > lines.length * 0.1;
  // Where the names say "(Winner)" and "(Finalist)" themselves, a line that says nothing is a category.
  const told = lines.filter((l) => !BEST_LINE.test(l.text) && TAIL.test(l.text)).length;
  const tails = told >= 8 && told >= lines.length * 0.2;
  const whole = (t: string) => { const m = BEST_LINE.test(t) || /\bfinalists?\s*:/i.test(t) ? WHOLE.exec(t) : null; return m && !PLACE.test(t) ? m : null; };
  const wholes = lines.filter((l) => whole(l.text)).length >= 3;
  let next = false;
  let gap = true;
  for (const { text: raw, style, gap: before } of lines) {
    // A line that is left out here passes the empty line before it on to the next one.
    gap ||= Boolean(before);
    const bare = raw.replace(NUMBER, "");
    if (JUNK.test(bare) || !/[a-z]{2}/i.test(raw)) continue;
    // "1. Best Burger" is a category with a number before it. "2. Moe's" is second place, and businessName takes care of that.
    const text = BEST_LINE.test(bare) ? bare : raw;
    const one = wholes ? whole(bare) : null;
    if (one) { out.push({ text: one[1]!, style: "whole", place: false, gap }, ...one.slice(2, 4).filter(Boolean).map((t) => ({ text: t, style: "whole-names", place: true }))); gap = next = false; continue; }
    // "WINNERS: FOOD AND DRINK" over a list whose names say for themselves who won is a heading.
    if (tails && style.endsWith("^") && !TAIL.test(bare)) { out.push({ text: bare.replace(PLACE, "") || bare, style: "h3", place: false, gap }); gap = next = false; continue; }
    // "Winner:" on a line of its own says what the next line is.
    if (/^\W*$/.test(text.replace(PLACE, ""))) { next = true; continue; }
    // Some pages put "Bronze" after the name, right before the next "Best …".
    const place = PLACE.test(text) || (tails && !BEST_LINE.test(text) && TAIL.test(text)) || (next && !BEST_LINE.test(text));
    next = false;
    const first = gap;
    gap = false;
    // "Best burger: Joe's Diner" and "Best burger – Joe's Diner"
    const pair = !place && text.length < 160 && !TITLE.test(text) ? PAIR.exec(bare) : null;
    if (pair && (pairs || (soundsLikeCategory(pair[1]!) >= 0.5 && soundsLikeCategory(pair[2]!) < 0.8))) out.push({ text: pair[1]!, style: "pair-name", place: false, gap: first }, { text: pair[2]!, style: "pair-value", place: false });
    else out.push({ text, style, place, title: TITLE.test(text), gap: first });
  }
  return out;
}

const BEST = (p: Part) => BEST_LINE.test(p.text) && !p.place && p.text.split(" ").length <= 12;

/**
 * Some papers write the name first: "TD Canada Trust", then "Best Banking Service" below it. Read from the top, every name would land in the next category.
 * It shows where one name won twice: "The Broken Seal", "Best Cocktail", "Best Mocktail". The other way round, no name stands under two categories.
 */
function nameFirst(all: Part[]): Part[] {
  const from = all.findIndex(BEST) - 1;
  const to = all.findLastIndex(BEST);
  if (from < 0 || all.filter(BEST).length < 8) return all;
  const runs: Part[][] = [];
  for (const p of all.slice(from, to + 1)) { const last = runs.at(-1); if (last && BEST(last[0]!) === BEST(p)) last.push(p); else runs.push([p]); }
  const [names, categories] = [runs.filter((r) => !BEST(r[0]!)), runs.filter((r) => BEST(r[0]!))];
  // The first line above the list and the first one below it: one of them is a name, and that says which way round it is.
  const looks = names.map((r) => r.at(-1)!.style);
  const isName = (p?: Part) => Boolean(p && p.style === looks.sort((a, b) => looks.filter((s) => s === b).length - looks.filter((s) => s === a).length)[0] && p.text.length <= 60 && !isSentence(p.text));
  if (!isName(all[from]) || isName(all[to + 1])) return all;
  if (all.slice(from, to + 1).some((p) => p.place) || names.filter((r) => r.length > 1).length > names.length * 0.1 || categories.filter((r) => r.length > 1).length < 3) return all;
  // The last line of a run of names is the one that belongs to the categories below it. "Best Bakery" under "Best Cafe" is a category of its own.
  const turned = runs.flatMap((r, i) => (BEST(r[0]!) ? r.flatMap((c) => [c, { ...runs[i - 1]!.at(-1)!, gap: false }]) : r.slice(0, -1)));
  return [...all.slice(0, from), ...turned, ...all.slice(to + 1)];
}

/**
 * Tries each look as "this is how categories are written here" and keeps the reading that makes the most sense.
 * With `example`, a category as it stands in the text, only lines that look like that one are categories.
 */
export function readBallot(lines: Line[], example = ""): Imported {
  const all = nameFirst(parts(lines));
  const done = (read: ReturnType<typeof attempt>) => finish(untitled(read.result), Math.max(0, all.length - read.used), [...read.rest, ...lines.filter((l) => JUNK.test(l.text.replace(NUMBER, "")) && !/^\W*$/.test(l.text.replace(PLACE, ""))).map((l) => ({ text: l.text, under: [], page: true }))]);
  const wanted = example.trim().toLowerCase();
  const model = wanted ? (all.find((p) => tidy(p.text).toLowerCase() === tidy(wanted).toLowerCase()) ?? all.find((p) => p.text.toLowerCase().includes(wanted))) : undefined;
  if (wanted && !model) return finish([], all.length, []);
  const bestOf = (looks: { is: (p: Part) => boolean; most?: number }[], least?: 1) => looks.map((l) => attempt(all, l.is, l.most, least)).reduce((a, b) => (b.score > a.score ? b : a));
  // Copied as bare text, a list has no page around it that could be taken for names. So it can be long.
  const long = lines.every((l) => /^(?:p|li|row|cell)/.test(l.style)) ? 60 : 10;
  const isFirst = (p: Part) => Boolean(p.gap) && !p.place;
  if (model) {
    const alike = attempt(all, (p) => p === model || (p.style === model.style && !p.place), long, 1);
    if (alike.result.length > 1) return done(alike);
    // The names look just like the categories. Then the example has something else in common with them: the word "best", an empty line before it, or its words.
    const others = all.filter((p) => p !== model && p.style === model.style && !p.place);
    const read = bestOf([
      ...(BEST(model) ? [{ is: BEST, most: long }] : []),
      ...(model.gap ? [{ is: isFirst, most: long }] : []),
      { is: (p) => p === model || (p.style === model.style && !p.place && soundsLikeCategory(p.text) >= 0.6), most: long },
      ...(soundsLikeCategory(model.text) >= 0.6 && others.filter((p) => soundsLikeCategory(p.text) >= 0.6).length < others.length * 0.3 ? [{ is: (p: Part) => p === model, most: long }] : []),
    ], 1);
    return done(read.score > alike.score ? read : alike);
  }
  const styles = [...new Set(all.map((p) => p.style))];
  const count = (s: string) => all.filter((p) => p.style === s).length;
  const looks: { name: string; is: (p: Part) => boolean; most?: number }[] = [
    // "Best burger", "Best bakery" … forty times over needs no other sign.
    { name: "starts with best", is: BEST, most: long },
    { name: "first after an empty line", is: isFirst, most: long },
    { name: "over a list with dots", is: (p) => !/^li/.test(p.style) && !p.place, most: long },
    ...styles.filter((s) => count(s) >= 3 || /^h/.test(s)).map((s) => ({ name: s, most: long, is: (p: Part) => (p.style === s || (/^h/.test(s) && base(p.style) === s)) && !p.place })),
    // No difference in look at all: go by the words.
    ...styles.filter((s) => count(s) >= 6).map((s) => ({ name: `${s} by words`, most: long, is: (p: Part) => p.style === s && !p.place && soundsLikeCategory(p.text) >= 0.6 })),
  ];
  const best = bestOf(looks);
  return best.result.length ? done(best) : finish([], all.length, []);
}

/** The headline of the page is not a group, even though everything stands under it. */
const untitled = (list: ImportedCategory[]) => (list.length && list.every((c) => c.group === list[0]!.group) && /\b(best of|choice|winners|awards?|20\d\d)\b/i.test(list[0]!.group) ? list.map((c) => ({ ...c, group: "" })) : list);

/** `most`: after so many names a list has ended and the page has moved on. `least`: so many categories are enough, because somebody pointed at one. */
function attempt(all: Part[], isCategory: (p: Part) => boolean, most = 10, least?: 1): { score: number; result: ImportedCategory[]; used: number; rest: Unread[] } {
  const marks = all.map((p) => isCategory(p) && !p.title && p.text.length <= 70);
  // What do the lines under a category look like? The commonest look right after one.
  const after = new Map<string, number>();
  marks.forEach((m, i) => { const next = all[i + 1]; if (m && next && !marks[i + 1]) after.set(base(next.style), (after.get(base(next.style)) ?? 0) + 1); });
  const total = [...after.values()].reduce((a, b) => a + b, 0);
  const entries = new Set([...after].filter(([, n]) => n >= Math.max(1, total * 0.12)).map(([s]) => s));
  // "Runners-up" as a small heading: whatever the line after it looks like is an entry too.
  const placed = new Map<string, number>();
  for (const p of all) if (p.place) placed.set(base(p.style), (placed.get(base(p.style)) ?? 0) + 1);
  for (const [style, n] of placed) if (n >= 3 && n >= marks.filter(Boolean).length * 0.3) entries.add(style);
  // Among names in small letters, a shouted "SERVICES" right before a category is a heading.
  const shouted = all.filter((p, i) => !marks[i] && p.style.endsWith("^")).length <= all.length * 0.15;
  // "Joe’s / Tony’s" are two where a page writes its names like that. "Radiant Plumbing / Air Conditioning", once in a long list, is one.
  const slashes = all.filter((p, i) => !marks[i] && /\s\/\s/.test(p.text)).length >= marks.filter(Boolean).length * 0.3;
  const result: ImportedCategory[] = [];
  const rest: Unread[] = [];
  const nothing = { score: 0, result: [], used: 0, rest: [] };
  let group = "";
  // A heading with no category below it is a line like any other.
  let over: string | null = null;
  const head = (text: string | null) => { if (over) rest.push({ text: over, under: [], page: true }); over = text; if (text !== null) { group = calm(tidy(text)); current = undefined; used++; } };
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
      // A category followed straight away by another category is a heading over a group of them. "Best Brewery" is not: there the name is missing.
      if (next && marks[i + 1] && !(current && current.nominees.length === 0) && !/^(?:the )?best (?!of\b)/i.test(p.text)) { head(p.text); return; }
      over = null;
      const name = categoryName(p.text);
      const key = `${name.toLowerCase()}`;
      current = seen.get(key) ?? { group, name, nominees: [] };
      if (!seen.has(key)) { seen.set(key, current); result.push(current); likely += soundsLikeCategory(p.text); }
      used++;
      return;
    }
    const leave = (text = p.text, page = false) => rest.push({ text, under: current ? [current.name] : [], page });
    if (p.text.length > 140 && !(p.place && LISTED.test(p.text))) { long++; leave(p.text, true); return; }
    if (p.title) { used++; return; }
    if (shouted && p.style.endsWith("^") && !p.place && marks[i + 1] && soundsLikeCategory(p.text) === 1 && p.text.split(" ").length <= 5) { head(p.text); return; }
    if (current && (entries.has(base(p.style)) || p.place)) {
      const all = split(p.text, slashes);
      const names = all.filter(usable);
      for (const n of all) if (!usable(n) && n.length > 1) leave(all.length > 1 ? n : p.text.replace(PLACE, "").trim(), (!LISTED.test(p.text) && isSentence(n)) || JUNK.test(n) || !/[a-z]/i.test(n));
      if (!all.length) leave(p.text, true);
      if (p.place) for (const n of names) said.add(n);
      if (names.length && current.nominees.length < most) { for (const n of names) if (!current.nominees.some((x) => x.toLowerCase() === n.toLowerCase())) current.nominees.push(n); used++; }
      else { for (const n of names) leave(n); if (PLACE.test(p.text)) used++; }
    } else if (p.text.length <= 70 && /^h[1-4]/.test(p.style)) head(p.text);
    else leave(p.text, isSentence(p.text));
  });
  head(null);
  const filled = result.filter((c) => c.nominees.length);
  // Three make a list. Two are enough when it says beside the names who won, or when hardly anything is left over. If nothing at all is, one will do.
  const plain = filled.length === result.length ? likely / result.length : 0;
  const two = all.filter((p) => p.place).length >= 2 || (plain >= 0.9 && rest.length <= used / 2);
  if (filled.length < (least ?? (plain >= 0.6 && !rest.length ? 1 : two ? 2 : 3))) return nothing;
  // "Learn more", "10 nominees »", "CHAMBER MEMBER": words that come back under category after category belong to the page.
  const often = new Map<string, number>();
  for (const c of filled) for (const n of new Set(c.nominees.map(pattern))) often.set(n, (often.get(n) ?? 0) + 1);
  for (const c of filled) {
    const page = (n: string) => !said.has(n) && (often.get(pattern(n)) ?? 0) >= Math.max(5, filled.length * 0.15);
    const left = c.nominees.filter((n) => !page(n));
    if (!left.length || left.length === c.nominees.length) continue;
    // A grocer can win six categories, so what is taken off is named.
    for (const n of c.nominees) if (page(n)) rest.push({ text: n, under: [c.name], page: false });
    c.nominees = left;
  }
  const fill = filled.length / result.length;
  const names = filled.flatMap((c) => c.nominees);
  const wrong = names.filter((n) => !said.has(n) && soundsLikeCategory(n) >= 0.9).length / names.length;
  // An index of departments: the headings stand under each other and none of them is a name.
  if (wrong > 0.5) return nothing;
  // "Downtown Hot Spot:", "Anchor (Female):". Twenty lines that end in a colon, each with one name below it, are categories whatever their words are.
  const colons = filled.length >= 20 && fill >= 0.9 && all.filter((p, i) => marks[i] && /:\s*$/.test(p.text)).length >= filled.length * 0.8;
  // Any page has headings with text under them. Without category words or "winner" beside the names, it is not a list of awards.
  const sense = colons ? 1 : likely / result.length;
  if (sense < 0.3 && all.filter((p) => p.place).length < filled.length * 0.5) return nothing;
  const score = filled.length ** 0.75 * (0.15 + sense) * fill * (1 - wrong) * (all.length / (all.length + long * 0.5));
  // A category without names is no category here, but its line was there.
  for (const c of result) if (!c.nominees.length) rest.push({ text: c.name, under: [], page: false });
  return { score, result: filled, used, rest };
}
