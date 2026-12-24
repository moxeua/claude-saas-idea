import { businessName, categoryName, finish, isSentence, PLACE, readBallot, soundsLikeCategory, usable, type Imported, type ImportedCategory, type Unread } from "./ballot";
import { linesFromText, type Line } from "./lines";
import { JUNK } from "./words";

/** What the clipboard held: the look of the page, when there was one, and the bare text. */
export interface Pasted { page: Line[]; text: string }

/** Reads a list however it was written: as a page, as rows of a spreadsheet, or as bare category names. */
export function readPasted({ page, text }: Pasted, example = ""): Imported {
  const rows = readRows(text, example);
  if (rows) return rows;
  const plain = readBallot(linesFromText(text), example);
  const best = page.length ? readBallot(page, example) : plain;
  const read = best.categories.length >= plain.categories.length ? best : plain;
  return read.categories.length ? read : readNames(linesFromText(text), Boolean(example.trim()));
}

const HEAD = { category: /^(best )?(categor(y|ies)|awards?|titles?|questions?)( names?)?$/i, group: /^(groups?|sections?|departments?|divisions?|areas?)$/i, name: /winner|runner|finalist|nominee|honou?rable|place|business|choice|gold|silver|bronze|^(1st|2nd|3rd|first|second|third|names?)$/i };
const number = (t: string) => /^[\s$#%.,\d()+-]*$/.test(t);
const average = (list: string[], of: (t: string) => number) => (list.length ? list.reduce((n, t) => n + of(t), 0) / list.length : 0);

/** Rows copied from a spreadsheet: one category in each row with its names beside it, or one name in each row with its category. */
function readRows(text: string, example: string): Imported | null {
  let rows = text.split(/\r?\n/).filter((l) => l.trim()).map((l) => l.split("\t").map((c) => c.replace(/^"(.*)"$/, "$1").replace(/""/g, '"').trim()));
  if (rows.filter((r) => r.filter(Boolean).length > 1).length < Math.max(2, rows.length * 0.5)) return null;
  const first = rows[0]!.filter(Boolean);
  const headed = first.filter((c) => Object.values(HEAD).some((h) => h.test(c))).length >= Math.max(1, first.length * 0.5) && first.some((c) => HEAD.category.test(c) || HEAD.name.test(c));
  // Categories across the top and names below them.
  if (!headed && !example && first.length > 2 && average(first, soundsLikeCategory) > average(rows.slice(1).map((r) => r[0] ?? "").filter(Boolean), soundsLikeCategory) + 0.3) rows = first.map((_, i) => rows.map((r) => r[i] ?? ""));
  const head = headed ? rows[0]! : [];
  const body = headed ? rows.slice(1) : rows;
  const wanted = example.trim().toLowerCase();
  const typed = wanted ? Math.max(...body.map((r) => r.findIndex((c) => c.toLowerCase() === wanted))) : -1;
  if (wanted && typed < 0) return null;
  const at = typed >= 0 ? typed : Math.max(0, head.findIndex((c) => HEAD.category.test(c)));
  const over = head.findIndex((c) => HEAD.group.test(c));
  const named = head.flatMap((c, i) => (i !== at && i !== over && HEAD.name.test(c) ? [i] : []));
  const width = Math.max(...rows.map((r) => r.length));
  const columns = named.length ? named : Array.from({ length: width }, (_, i) => i).filter((i) => i !== at && i !== over && !body.every((r) => number(r[i] ?? "")));
  const found = new Map<string, ImportedCategory>();
  let group = "";
  let heading: string | null = null;
  let last = "";
  let ignored = headed ? 1 : 0;
  // What stands in the other columns, votes or phone numbers for example.
  const rest: Unread[] = head.flatMap((h, i) => (h && i !== at && i !== over && !columns.includes(i) ? [{ text: `The column “${h}”`, under: [], page: true }] : []));
  for (const r of body) {
    // A row with one cell is a heading over the rows below it.
    if (r.filter(Boolean).length === 1 && r[at] && columns.length > 1) { if (heading) rest.push({ text: heading, under: [], page: true }); heading = r[at]; group = categoryName(r[at]); continue; }
    // Joined cells leave the category empty in the rows below.
    const name = r[at] ? categoryName(r[at]) : last;
    if (!name || number(name)) { ignored++; rest.push({ text: r.filter(Boolean).join(", "), under: [], page: false }); continue; }
    last = name;
    heading = null;
    const c = found.get(name.toLowerCase()) ?? { group: over >= 0 && r[over] ? categoryName(r[over]) : group, name, nominees: [] };
    found.set(name.toLowerCase(), c);
    for (const i of columns) {
      const n = businessName(r[i] ?? "");
      if (n && !usable(n) && /[a-z]/i.test(n)) rest.push({ text: n, under: [c.name], page: isSentence(n) });
      else if (n && usable(n) && !c.nominees.some((x) => x.toLowerCase() === n.toLowerCase())) c.nominees.push(n);
    }
  }
  if (heading) rest.push({ text: heading, under: [], page: true });
  const categories = [...found.values()];
  if (categories.length < 2 || !categories.some((c) => c.nominees.length)) return null;
  // Any table has a first column. Without a word that tells, only one that sounds like categories is taken.
  if (!headed && !wanted && average(categories.map((c) => c.name), soundsLikeCategory) < 0.2) return null;
  return finish(categories, ignored, rest);
}

/** Category names alone, one in each line. Shouted lines and lines that end with a colon are the groups. */
function readNames(lines: Line[], sure: boolean): Imported {
  const list = lines.filter((l) => !JUNK.test(l.text));
  const heading = (l: Line) => l.text.endsWith(":") || (l.style.endsWith("^") && list.filter((x) => x.style.endsWith("^")).length < list.length * 0.4);
  const own = list.filter((l) => !heading(l));
  const nothing = finish([], lines.length, []);
  if (own.length < 3 || own.some((l) => l.text.length > 60 || PLACE.test(l.text) || isSentence(l.text))) return nothing;
  if (!sure && average(own.map((l) => l.text), (t) => (/^category\b/i.test(t) ? 1 : soundsLikeCategory(t))) < 0.4) return nothing;
  const categories: ImportedCategory[] = [];
  let group = "";
  for (const l of list) {
    if (heading(l)) { group = categoryName(l.text); continue; }
    const name = categoryName(l.text);
    if (name && !categories.some((c) => c.name.toLowerCase() === name.toLowerCase())) categories.push({ group, name, nominees: [] });
  }
  return finish(categories, lines.length - list.length, lines.filter((l) => !list.includes(l)).map((l) => ({ text: l.text, under: [], page: true })));
}
