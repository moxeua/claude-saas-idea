import { companyKey } from "./company";
import { cleanDomain, cleanEmail, isFreeMailbox, parseEmail, registrable } from "./email";
import { isBlank, tidy } from "./text";
import type { MatchList } from "./types";

export function emptyList(name: string): MatchList {
  return { name, emails: new Set(), domains: new Set(), companies: new Set(), labels: new Map() };
}

export interface ListRow {
  company?: string;
  domain?: string;
  email?: string;
}

/**
 * Builds an account or do-not-send list. Each cell can be an email, a website
 * or a company name; the type is worked out from what it looks like.
 */
export function buildList(name: string, rows: ListRow[]): MatchList {
  const list = emptyList(name);
  for (const row of rows) addRow(list, row);
  return list;
}

function addRow(list: MatchList, row: ListRow) {
  const email = row.email && !isBlank(row.email) ? cleanEmail(row.email) : "";
  const parsed = email ? parseEmail(email) : null;
  if (parsed) list.emails.add(email);
  const domain = row.domain && !isBlank(row.domain) ? cleanDomain(row.domain) : null;
  // A free mailbox domain would match thousands of unrelated people.
  if (domain && !isFreeMailbox(domain)) list.domains.add(registrable(domain));
  if (row.company && !isBlank(row.company)) {
    const key = companyKey(row.company);
    if (key) {
      list.companies.add(key);
      if (!list.labels.has(key)) list.labels.set(key, tidy(row.company));
    }
  }
}

/** One entry per line, as pasted text. Commas and tabs also separate entries, except inside company names with a legal suffix. */
export function rowsFromText(text: string): ListRow[] {
  const rows: ListRow[] = [];
  for (const line of text.split(/\r?\n/)) {
    const cells = /@|\w\.\w/.test(line) ? line.split(/[,;\t]+/) : line.split(/[;\t]+/);
    for (const cell of cells) {
      const v = tidy(cell);
      if (isBlank(v)) continue;
      rows.push(classifyCell(v));
    }
  }
  return rows;
}

export function classifyCell(value: string): ListRow {
  if (value.includes("@") && parseEmail(cleanEmail(value))) return { email: value };
  if (/^@/.test(value)) return { domain: value.slice(1) };
  if (!/\s/.test(value) && cleanDomain(value) && /\.[a-z]{2,}(?:[/?#]|$)/i.test(value.replace(/^https?:\/\//i, ""))) return { domain: value };
  return { company: value };
}

export function listSize(list: MatchList): number {
  return list.emails.size + list.domains.size + list.companies.size;
}

export interface StoredList {
  emails: string[];
  domains: string[];
  companies: [string, string][];
}
export function packList(list: MatchList): StoredList {
  return { emails: [...list.emails], domains: [...list.domains], companies: [...list.companies].map((k) => [k, list.labels.get(k) ?? k]) };
}
export function unpackList(name: string, stored: StoredList): MatchList {
  return { name, emails: new Set(stored.emails), domains: new Set(stored.domains), companies: new Set(stored.companies.map(([k]) => k)), labels: new Map(stored.companies) };
}
export function mergeLists(name: string, lists: MatchList[]): MatchList {
  const out = emptyList(name);
  for (const l of lists) {
    l.emails.forEach((x) => out.emails.add(x));
    l.domains.forEach((x) => out.domains.add(x));
    l.companies.forEach((x) => out.companies.add(x));
    l.labels.forEach((v, k) => out.labels.set(k, v));
  }
  return out;
}
