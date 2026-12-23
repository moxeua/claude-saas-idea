import { cleanEmail, parseEmail } from "./email";
import { isBlank, plain, tidy } from "./text";
import { FIELDS, type FieldKey, type Lead, type Question } from "./types";

const HEADERS: Record<FieldKey, string[]> = {
  lead_id: ["lead id", "leadid", "id", "record id", "lead number", "lead no", "lead ref", "reference", "unique id", "lead unique id"],
  email: ["email", "email address", "e mail", "e mail address", "business email", "work email", "corporate email", "mail", "email id", "company email", "official email", "contact email"],
  first_name: ["first name", "firstname", "fname", "given name", "forename", "first", "contact first name", "vorname", "prenom", "nombre"],
  last_name: ["last name", "lastname", "lname", "surname", "family name", "last", "contact last name", "nachname", "nom", "apellido", "apellidos"],
  full_name: ["full name", "name", "contact name", "contact", "lead name", "fullname", "prospect name", "person"],
  job_title: ["job title", "title", "jobtitle", "position", "designation", "role", "job role", "contact title", "job position", "actual title", "job title verified"],
  company: ["company", "company name", "account", "account name", "organization", "organisation", "organization name", "organisation name", "employer", "business name", "firm", "companyname"],
  domain: ["website", "domain", "company domain", "company website", "url", "web", "company url", "email domain", "website url"],
  phone: ["phone", "phone number", "telephone", "tel", "business phone", "work phone", "direct phone", "mobile", "mobile phone", "contact number", "phone no", "direct dial", "company phone", "telephone number", "phone1", "cell"],
  country: ["country", "country region", "country name", "country code", "nation", "land", "pays", "pais"],
  state: ["state", "state province", "province", "region", "state region", "state or province", "state code", "county"],
  city: ["city", "town", "locality", "stadt", "ville"],
  postal_code: ["zip", "zip code", "postal code", "postcode", "zip postal code", "zipcode", "plz", "postal"],
  employees: ["employees", "company size", "employee size", "number of employees", "no of employees", "employee count", "headcount", "size", "company employees", "employee range", "emp size", "employees range", "organization size", "num employees", "of employees", "company size range"],
  industry: ["industry", "sector", "vertical", "company industry", "industry type", "industry name", "branche"],
  lead_date: ["lead date", "date", "created date", "created", "created at", "timestamp", "download date", "submission date", "date created", "registration date", "engagement date", "response date", "date of lead", "submitted", "submitted at", "downloaded at", "lead created date", "capture date"],
  consent_date: ["consent date", "opt in date", "optin date", "opt in timestamp", "consent timestamp", "gdpr consent date", "opt in", "permission date", "consent"],
  asset: ["asset", "asset name", "asset title", "content", "content title", "white paper", "whitepaper", "download", "asset downloaded", "campaign asset", "webinar", "webinar title"],
};
const lookup = new Map<string, FieldKey>();
for (const field of FIELDS) for (const h of HEADERS[field]) if (!lookup.has(h)) lookup.set(h, field);

export type Mapping = (FieldKey | `question:${string}` | null)[];

const headerKey = (h: string) => plain(h.replace(/([a-z])([A-Z])/g, "$1 $2").replace(/#/g, " no "));

/** Finds the header row: the first of the top rows with at least two names we know, otherwise the first full row. */
export function findHeaderRow(rows: string[][]): number {
  const top = rows.slice(0, 20);
  let best = -1;
  let bestScore = 1;
  top.forEach((row, i) => {
    const known = new Set(row.map((c) => lookup.get(headerKey(c))).filter(Boolean)).size;
    if (known > bestScore) {
      best = i;
      bestScore = known;
    }
  });
  if (best >= 0) return best;
  const filled = top.findIndex((row) => row.filter((c) => !isBlank(c)).length >= 2);
  return Math.max(0, filled);
}

/** Matches columns to fields by header first, then by what the cells contain. */
export function guessMapping(headers: string[], rows: string[][], questions: Question[] = []): Mapping {
  const mapping: Mapping = headers.map(() => null);
  const used = new Set<string>();
  const take = (i: number, target: Mapping[number]) => {
    if (!target || used.has(target) || mapping[i]) return;
    mapping[i] = target;
    used.add(target);
  };
  const keys = headers.map(headerKey);
  for (const q of questions) {
    const label = plain(q.label);
    const i = keys.findIndex((k, n) => !mapping[n] && k !== "" && (k === label || (k.length > 12 && (label.includes(k) || k.includes(label)))));
    if (i >= 0) take(i, `question:${q.id}`);
  }
  // Prefer the most usual header when two columns could be the same field ("Email" over "Contact Email").
  const candidates = keys.flatMap((k, i) => {
    const field = lookup.get(k);
    return field ? [{ i, field, rank: HEADERS[field].indexOf(k) }] : [];
  });
  candidates.sort((a, b) => a.rank - b.rank || a.i - b.i);
  for (const c of candidates) take(c.i, c.field);
  // Headers with extra words: "Lead: Email Address (Work)".
  keys.forEach((k, i) => {
    if (mapping[i] || !k) return;
    for (const field of ["email", "job_title", "company", "country", "phone", "employees", "industry", "first_name", "last_name", "state"] as FieldKey[]) {
      if (used.has(field)) continue;
      if (HEADERS[field].some((h) => h.length > 4 && ` ${k} `.includes(` ${h} `))) {
        take(i, field);
        break;
      }
    }
  });
  if (!used.has("email")) {
    const sample = rows.slice(0, 50);
    const i = headers.findIndex((_, n) => !mapping[n] && sample.filter((r) => parseEmail(cleanEmail(r[n] ?? ""))).length > sample.length / 2);
    if (i >= 0) take(i, "email");
  }
  return mapping;
}

export function toLeads(headers: string[], rows: string[][], mapping: Mapping, firstRow = 1): Lead[] {
  const leads: Lead[] = [];
  const names = uniqueHeaders(headers);
  rows.forEach((row, index) => {
    if (row.every((c) => isBlank(c))) return;
    const lead: Lead = { row: firstRow + index, fields: {}, answers: {}, extra: {} };
    mapping.forEach((target, i) => {
      const value = tidy(row[i]);
      if (target === null) {
        if (value && names[i]) lead.extra[names[i]!] = value;
      } else if (target.startsWith("question:")) lead.answers[target.slice(9)] = value;
      else if (value) lead.fields[target as FieldKey] = value;
    });
    leads.push(lead);
  });
  return leads;
}

export function uniqueHeaders(headers: string[]): string[] {
  const seen = new Map<string, number>();
  return headers.map((h, i) => {
    const name = tidy(h) || `Column ${i + 1}`;
    const n = (seen.get(name) ?? 0) + 1;
    seen.set(name, n);
    return n === 1 ? name : `${name} (${n})`;
  });
}
