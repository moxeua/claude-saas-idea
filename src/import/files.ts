import { strFromU8, unzipSync } from "fflate";
import Papa from "papaparse";

/** Reads CSV and Excel files. Runs in the browser, so a ballot never has to leave the computer it is on. */
/** Far more than any ballot has. A small file can claim to be huge, and filling it up would freeze the page. */
export const MAX_ROWS = 20_000;
export const MAX_COLUMNS = 100;
const tidy = (s: string | undefined) => (s ?? "").trim();
export const MAX_CELL = 2_000;
export const MAX_FILE_BYTES = 25 * 1024 * 1024;
const MAX_UNZIPPED = 250 * 1024 * 1024;

export class FileProblem extends Error {}

export interface Sheet {
  name: string;
  rows: string[][];
}

export function readFile(name: string, bytes: Uint8Array): Sheet[] {
  if (!bytes.length) throw new FileProblem("The file is empty.");
  if (bytes.length > MAX_FILE_BYTES) throw new FileProblem("The file is larger than 25 MB. Split it and try again.");
  let sheets: Sheet[];
  if (bytes[0] === 0x50 && bytes[1] === 0x4b) sheets = readXlsx(bytes);
  else if (bytes[0] === 0xd0 && bytes[1] === 0xcf) throw new FileProblem("This is an old .xls file, or it is protected by a password. Save it as .xlsx or .csv without a password and try again.");
  else if (/\.(pdf|docx?|numbers|png|jpe?g|zip)$/i.test(name) || strFromU8(bytes.slice(0, 5), true) === "%PDF-") throw new FileProblem("Upload a .csv or .xlsx file.");
  else sheets = [{ name: "File", rows: readCsv(bytes) }];
  sheets = sheets.map((s) => ({ name: s.name, rows: trimSheet(s.rows) })).filter((s) => s.rows.length > 0);
  if (!sheets.length) throw new FileProblem("The file has no rows.");
  return sheets;
}

function trimSheet(rows: string[][]): string[][] {
  let last = rows.length;
  while (last > 0 && rows[last - 1]!.every((c) => !tidy(c))) last--;
  const kept = rows.slice(0, last);
  if (kept.length > MAX_ROWS + 20) throw new FileProblem(`The file has more than ${MAX_ROWS.toLocaleString("en-US")} rows. Split it and try again.`);
  let width = 0;
  for (const r of kept) for (let i = r.length - 1; i >= width; i--) if (tidy(r[i])) { width = i + 1; break; }
  if (width > MAX_COLUMNS) throw new FileProblem(`The file has more than ${MAX_COLUMNS} columns.`);
  return kept.map((r) => Array.from({ length: width }, (_, i) => (r[i] ?? "").slice(0, MAX_CELL)));
}

export function decodeText(bytes: Uint8Array): string {
  if (bytes[0] === 0xff && bytes[1] === 0xfe) return new TextDecoder("utf-16le").decode(bytes);
  if (bytes[0] === 0xfe && bytes[1] === 0xff) return new TextDecoder("utf-16be").decode(bytes);
  // Text without a mark, but with a zero in every other byte, is UTF-16 from older exports.
  const head = bytes.slice(0, 200);
  const zeros = head.filter((b, i) => i % 2 === 1 && b === 0).length;
  if (head.length > 20 && zeros > head.length / 4) return new TextDecoder("utf-16le").decode(bytes);
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  } catch {
    return new TextDecoder("windows-1252").decode(bytes);
  }
}

export function readCsv(bytes: Uint8Array): string[][] {
  let text = decodeText(bytes).replace(/^\ufeff/, "");
  let delimiter = "";
  const hint = /^sep=(.)\r?\n/i.exec(text);
  if (hint) {
    delimiter = hint[1]!;
    text = text.slice(hint[0].length);
  }
  if (text.includes("\u0000")) throw new FileProblem("This does not look like a text file. Upload a .csv or .xlsx file.");
  if (!delimiter) delimiter = guessDelimiter(text);
  const result = Papa.parse<string[]>(text, { delimiter, skipEmptyLines: false });
  const broken = result.errors.find((e) => e.type === "Quotes");
  if (broken && result.data.length < 2) throw new FileProblem("A quotation mark in the file is never closed, so the rows cannot be separated.");
  return result.data.map((r) => r.map((c) => String(c ?? "")));
}

function guessDelimiter(text: string): string {
  const sample = text.slice(0, 20_000);
  let best = ",";
  let bestScore = 0;
  for (const d of [",", ";", "\t", "|"]) {
    const rows = Papa.parse<string[]>(sample, { delimiter: d }).data.slice(0, 30).filter((r) => r.length > 1);
    if (!rows.length) continue;
    const widths = new Map<number, number>();
    rows.forEach((r) => widths.set(r.length, (widths.get(r.length) ?? 0) + 1));
    const [width, times] = [...widths].sort((a, b) => b[1] - a[1] || b[0] - a[0])[0]!;
    const score = times * Math.log2(width + 1);
    if (score > bestScore) {
      best = d;
      bestScore = score;
    }
  }
  return best;
}

// ---- Excel ----

function unescapeXml(s: string): string {
  return s.replace(/&(?:#x([0-9a-f]+)|#(\d+)|(amp|lt|gt|quot|apos));/gi, (_, hex?: string, dec?: string, name?: string) => {
    if (hex) return safePoint(parseInt(hex, 16));
    if (dec) return safePoint(Number(dec));
    return { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'" }[name!.toLowerCase()]!;
  });
}
const safePoint = (n: number) => (n > 0 && n <= 0x10ffff ? String.fromCodePoint(n) : "");
const attr = (tag: string, name: string) => new RegExp(`(?:^|\\s)${name}="([^"]*)"`).exec(tag)?.[1];

function textOf(xml: string): string {
  // Phonetic hints (rPh) are not part of the visible text.
  let out = "";
  for (const m of xml.replace(/<(?:\w+:)?rPh\b[\s\S]*?<\/(?:\w+:)?rPh>/g, "").matchAll(/<(?:\w+:)?t(?:\s[^>]*)?>([\s\S]*?)<\/(?:\w+:)?t>/g)) out += m[1];
  return unescapeXml(out).replace(/_x([0-9A-F]{4})_/g, (_, h: string) => String.fromCharCode(parseInt(h, 16)));
}

const DATE_FORMATS = new Set([14, 15, 16, 17, 18, 19, 20, 21, 22, 27, 28, 29, 30, 31, 34, 35, 36, 45, 46, 47, 50, 51, 52, 53, 54, 55, 56, 57, 58]);

function readXlsx(bytes: Uint8Array): Sheet[] {
  let total = 0;
  let files: Record<string, Uint8Array>;
  try {
    files = unzipSync(bytes, {
      filter: (f) => {
        const wanted = /^xl\/(?:workbook\.xml|sharedStrings\.xml|styles\.xml|_rels\/workbook\.xml\.rels|worksheets\/[^/]+\.xml)$/i.test(f.name.replace(/^\//, ""));
        if (wanted) total += f.originalSize;
        if (total > MAX_UNZIPPED) throw new FileProblem("The workbook is too large when unpacked. Save the sheet as .csv and try again.");
        return wanted;
      },
    });
  } catch (e) {
    if (e instanceof FileProblem) throw e;
    throw new FileProblem("The Excel file could not be opened. Save it again as .xlsx or .csv and retry.");
  }
  const get = (name: string) => {
    const key = Object.keys(files).find((k) => k.replace(/^\//, "").toLowerCase() === name.toLowerCase());
    return key ? strFromU8(files[key]!) : null;
  };
  const workbook = get("xl/workbook.xml");
  if (!workbook) throw new FileProblem("This is not an Excel workbook. Upload a .csv or .xlsx file.");
  const rels = new Map<string, string>();
  for (const m of (get("xl/_rels/workbook.xml.rels") ?? "").matchAll(/<(?:\w+:)?Relationship\b([^>]*)>/g)) rels.set(attr(m[1]!, "Id") ?? "", attr(m[1]!, "Target") ?? "");
  const shared: string[] = [];
  for (const m of (get("xl/sharedStrings.xml") ?? "").matchAll(/<(?:\w+:)?si(?:\s[^>]*)?(?:\/>|>([\s\S]*?)<\/(?:\w+:)?si>)/g)) shared.push(m[1] ? textOf(m[1]) : "");

  const styles = get("xl/styles.xml") ?? "";
  const customDates = new Set<number>();
  for (const m of styles.matchAll(/<(?:\w+:)?numFmt\b([^>]*)>/g)) {
    const code = unescapeXml(attr(m[1]!, "formatCode") ?? "").replace(/"[^"]*"|\\.|\[[^\]]*\]/g, "");
    if (/[ymdh]/i.test(code) && !/[#0?]/.test(code.replace(/0+(?=\D*$)/, ""))) {
      customDates.add(Number(attr(m[1]!, "numFmtId")));
    }
  }
  const cellFormats = /<(?:\w+:)?cellXfs\b[^>]*>([\s\S]*?)<\/(?:\w+:)?cellXfs>/.exec(styles)?.[1] ?? "";
  const styleFormat = [...cellFormats.matchAll(/<(?:\w+:)?xf\b([^>]*)>/g)].map((m) => Number(attr(m[1]!, "numFmtId") ?? 0));
  const isDate = (s: number) => DATE_FORMATS.has(styleFormat[s] ?? 0) || customDates.has(styleFormat[s] ?? 0);
  const base1904 = /<(?:\w+:)?workbookPr\b[^>]*date1904="(?:1|true)"/.test(workbook);

  const sheets: Sheet[] = [];
  for (const m of workbook.matchAll(/<(?:\w+:)?sheet\b([^>]*)>/g)) {
    if (/state="(?:hidden|veryHidden)"/.test(m[1]!)) continue;
    const target = rels.get(attr(m[1]!, "r:id") ?? attr(m[1]!, "\\w+:id") ?? "") ?? "";
    const xml = get(target.startsWith("/") ? target.slice(1) : `xl/${target}`);
    if (!xml) continue;
    const rows: string[][] = [];
    let auto = 0;
    for (const r of xml.matchAll(/<(?:\w+:)?row\b([^>]*?)(?:\/>|>([\s\S]*?)<\/(?:\w+:)?row>)/g)) {
      const index = Number(attr(r[1]!, "r") ?? auto + 1) - 1;
      auto = index + 1;
      if (index > MAX_ROWS + 100) break;
      if (!r[2]) continue;
      const row: string[] = [];
      let col = -1;
      for (const c of r[2].matchAll(/<(?:\w+:)?c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/(?:\w+:)?c>)/g)) {
        const ref = /^([A-Z]+)\d+$/.exec(attr(c[1]!, "r") ?? "");
        col = ref ? [...ref[1]!].reduce((n, ch) => n * 26 + ch.charCodeAt(0) - 64, 0) - 1 : col + 1;
        if (col > MAX_COLUMNS + 1) break;
        if (!c[2]) continue;
        const type = attr(c[1]!, "t") ?? "n";
        const style = Number(attr(c[1]!, "s") ?? 0);
        const v = /<(?:\w+:)?v(?:\s[^>]*)?>([\s\S]*?)<\/(?:\w+:)?v>/.exec(c[2])?.[1];
        let value = "";
        if (type === "s") value = shared[Number(v)] ?? "";
        else if (type === "inlineStr") value = textOf(c[2]);
        else if (type === "b") value = v === "1" ? "TRUE" : "FALSE";
        else if (type === "e") value = "";
        else if (type === "str" || type === "d") value = unescapeXml(v ?? "");
        else if (v !== undefined && isDate(style)) value = serialText(Number(v) + (base1904 ? 1462 : 0));
        else if (v !== undefined) value = numberText(v);
        while (row.length < col) row.push("");
        row[col] = value;
      }
      while (rows.length < index) rows.push([]);
      rows[index] = row;
    }
    sheets.push({ name: unescapeXml(attr(m[1]!, "name") ?? "Sheet"), rows });
  }
  if (!sheets.length) throw new FileProblem("The workbook has no visible sheets.");
  return sheets;
}

function numberText(v: string): string {
  if (!/[eE]/.test(v)) return v.length > 16 && v.includes(".") ? String(Number(Number(v).toPrecision(15))) : v;
  const n = Number(v);
  return Number.isInteger(n) && Math.abs(n) < 1e21 ? BigInt(n).toString() : String(n);
}

/** Days since the last day of 1899, with the time of day behind the point. */
function serialText(serial: number): string {
  if (!Number.isFinite(serial)) return "";
  const text = new Date(Date.UTC(1899, 11, 30) + Math.round(serial * 86_400) * 1000).toISOString();
  return serial % 1 ? text.slice(0, 19).replace("T", " ") : text.slice(0, 10);
}
