import type { Line } from "./lines";
import { CATEGORY_WORDS, JUNK } from "./words";

export type ImportedCategory = { group: string; name: string; nominees: string[] };
export type Imported = { categories: ImportedCategory[]; ignored: number };

/** "Winner:", "2nd place –", "Runner-up". An ordinal alone counts only before a colon or dash: Second Slice is a pizzeria. */
const PLACE = new RegExp(
  "^(?:" +
    "(?:grand |first |1st |second |2nd |third |3rd |top )?(?:place )?(?:winners?|runners?[- ]?ups?|finalists?|honou?rable mentions?|nominees?|best of the best)" +
    "|(?:first|1st|second|2nd|third|3rd|fourth|4th|fifth|5th) (?:place|prize|runners?[- ]?ups?)" +
    "|(?:editors?|readers?|people|staff)['’]?s?['’]? (?:pick|choice)" +
    "|(?:gold|silver|bronze|platinum|first|1st|second|2nd|third|3rd|fourth|4th|fifth|5th|favorite)(?=\\s*(?:[:.–—|-]|$))" +
  ")(?:\\s*[:.–—|-]+\\s*|\\s+|$)", "i");
const NUMBER = /^(?:#|no\.? ?)?\d{1,2}[.):]?\s+(?=\S)/;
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
  let t = raw.replace(PLACE, "").replace(NUMBER, "").trim();
  t = t.replace(/\s*[|•·]\s.*$/, "").replace(/\s*(?:https?:\/\/|www\.)\S+.*$/i, "").replace(/[,;]?\s*\(?\d{3}\)?[-. ]\d{3}[-. ]\d{4}.*$/, "");
  t = t.replace(/[,;–—-]\s*(?:\d+\s|[A-Z][\w.]+(?: [A-Z][\w.]+)?,? (?:[A-Z]{2}|Ave|St|Rd|Blvd)\b).*$/, "").replace(/\s+[\w-]+\.(?:com|net|org|biz|co|us)\b.*$/i, "");
  return t.replace(/^[\s"“•*:–—-]+|[\s",;:*–—-]+$/g, "").trim();
}

const split = (text: string): string[] => text.split(/\s*[;/•]\s+|\s+[•|]\s+/).map(businessName).filter(Boolean);
const usable = (name: string) => name.length > 1 && name.length <= 80 && /[a-z]/i.test(name) && !JUNK.test(name) && name.split(" ").length <= 11;
const tidy = (t: string) => t.replace(/^["“\s]+|["”\s:.–—-]+$/g, "").replace(/\s+/g, " ");
/** Shouted headings read badly on a ballot. */
const calm = (t: string) => (/[a-z]/.test(t) ? t : t.toLowerCase().replace(/(^|[\s(/&-])([a-z])/g, (_, a: string, b: string) => a + b.toUpperCase()).replace(/\b(Bbq|Hvac|Cbd|Atv|Rv|Tv|Dj|Cpa|Ymca|Obgyn|Ob\/gyn)\b/gi, (m) => m.toUpperCase()));
const categoryName = (t: string) => calm(tidy(t)).replace(/^best (?!of\b)(?=\S+)/i, (m, at: number) => (at === 0 ? "" : m)).replace(/^./, (c) => c.toUpperCase());

type Part = { text: string; style: string; place: boolean };

function parts(lines: Line[]): Part[] {
  const out: Part[] = [];
  for (const { text, style } of lines) {
    if (JUNK.test(text) || text.length < 2) continue;
    const place = PLACE.test(text);
    // "Best burger: Joe's Diner" and "Best burger – Joe's Diner"
    const pair = !place && text.length < 160 ? /^(.{3,60}?)\s*(?::|\s[–—-]|\t)\s+(\S.*)$/.exec(text) : null;
    if (pair && soundsLikeCategory(pair[1]!) >= 0.5 && soundsLikeCategory(pair[2]!) < 0.8) out.push({ text: pair[1]!, style: "pair-name", place: false }, { text: pair[2]!, style: "pair-value", place: false });
    else out.push({ text, style, place });
  }
  return out;
}

/** Tries each look as "this is how categories are written here" and keeps the reading that makes the most sense. */
export function readBallot(lines: Line[]): Imported {
  const all = parts(lines);
  const styles = [...new Set(all.map((p) => p.style))];
  let best: { score: number; result: ImportedCategory[]; used: number } = { score: 0, result: [], used: 0 };
  const count = (s: string) => all.filter((p) => p.style === s).length;
  const looks: { name: string; is: (p: Part) => boolean }[] = [
    ...styles.filter((s) => count(s) >= 3).map((s) => ({ name: s, is: (p: Part) => p.style === s && !p.place })),
    // No difference in look at all: go by the words.
    ...styles.filter((s) => count(s) >= 6).map((s) => ({ name: `${s} by words`, is: (p: Part) => p.style === s && !p.place && soundsLikeCategory(p.text) >= 0.6 })),
  ];
  for (const look of looks) {
    const read = attempt(all, look.is);
    if (read.score > best.score) best = read;
  }
  return { categories: best.result, ignored: Math.max(0, all.length - best.used) };
}

function attempt(all: Part[], isCategory: (p: Part) => boolean) {
  const marks = all.map((p) => isCategory(p) && p.text.length <= 70);
  // What do the lines under a category look like? The commonest look right after one.
  const after = new Map<string, number>();
  marks.forEach((m, i) => { const next = all[i + 1]; if (m && next && !marks[i + 1]) after.set(next.style, (after.get(next.style) ?? 0) + 1); });
  const total = [...after.values()].reduce((a, b) => a + b, 0);
  const entries = new Set([...after].filter(([, n]) => n >= Math.max(1, total * 0.12)).map(([s]) => s));
  const result: ImportedCategory[] = [];
  let group = "";
  let current: ImportedCategory | undefined;
  let used = 0;
  let likely = 0;
  let long = 0;
  const seen = new Map<string, ImportedCategory>();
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
    if (current && (entries.has(p.style) || p.place)) {
      const names = split(p.text).filter(usable);
      // After ten names the list has ended and the page has moved on.
      if (names.length && current.nominees.length < 10) { for (const n of names) if (!current.nominees.some((x) => x.toLowerCase() === n.toLowerCase())) current.nominees.push(n); used++; }
      else if (PLACE.test(p.text)) used++;
    } else if (p.text.length <= 45 && /^h[1-4]/.test(p.style)) { group = calm(tidy(p.text)); current = undefined; used++; }
  });
  const filled = result.filter((c) => c.nominees.length);
  if (filled.length < 3) return { score: 0, result: [], used: 0 };
  const names = filled.flatMap((c) => c.nominees);
  const wrong = names.filter((n) => soundsLikeCategory(n) >= 0.9).length / names.length;
  const sense = likely / result.length;
  const fill = filled.length / result.length;
  const score = filled.length ** 0.75 * (0.15 + sense) * fill * (1 - wrong) * (all.length / (all.length + long * 0.5));
  return { score, result: filled, used };
}
