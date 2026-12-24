/**
 * Looks at a ballot that was run with another tool: an exported table of answers. It uses the same checks as a live ballot,
 * as far as the table holds what they need, and says which ones it could not do.
 */
import { judge, LIMITS, oneSided } from "../integrity/judge";
import { findRises, type Rise } from "../integrity/rises";
import type { Reason, Trace } from "../integrity/types";
import { readMailbox } from "../lib/mailbox";
import { nameKey } from "../lib/names";

export type Role = "time" | "mail" | "address" | "choice" | "category" | "nominee" | "skip";
export const ROLES: Record<Role, string> = { time: "Time of the vote", mail: "Email address", address: "IP address", choice: "A category, with the choice in the cell", category: "Name of the category", nominee: "Name of the choice", skip: "Not used" };
export interface Layout {
  /** The row with the names of the columns. */
  head: number;
  columns: { name: string; role: Role; sample: string }[];
}
export interface OldReport {
  ballots: number;
  votes: number;
  sums: { counted: number; held: number; aside: number };
  reasons: { reason: Reason; n: number }[];
  /** First places as the table says, and as they would be without what would be set aside. */
  categories: { name: string; votes: number; first: string[]; after: string[]; changed: boolean }[];
  rises: { category: string; nominee: string; place: number; votes: number; usual: number; from: number; to: number; days: { day: string; own: number; rest: number }[] }[];
  /** What the table does not hold. */
  missing: ("time" | "mail" | "address")[];
  unread: number;
  names: { category: string; names: string[] }[];
}

const MAIL = /^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i;
const IP = /^(\d{1,3}(\.\d{1,3}){3}|[0-9a-f]{0,4}(:[0-9a-f]{0,4}){2,7})$/i;
const PRIVATE = /^(first|last|full|your|voter'?s?)?\s*name$|phone|mobile|zip|postal|post code|address|\bage\b|birth|comment|feedback|newsletter|subscribe|agree|consent|terms|\bid\b|entry (id|number)|user ?agent|browser|device|referr?er|\bscore\b|\bstatus\b|\bcity\b|\bstate\b|\bcountry\b|language|gender/i;

export function guessLayout(rows: string[][]): Layout {
  // Exports sometimes begin with a title or an empty line.
  const width = Math.max(...rows.slice(0, 50).map((r) => r.filter((c) => c.trim()).length));
  const head = Math.max(0, rows.findIndex((r) => r.filter((c) => c.trim()).length >= Math.max(2, width * 0.6)));
  const body = rows.slice(head + 1, head + 1 + 400);
  const names = (rows[head] ?? []).map((c, i) => c.trim() || `Column ${i + 1}`);
  const values = names.map((_, i) => body.map((r) => (r[i] ?? "").trim()).filter(Boolean));
  const share = (i: number, test: (v: string) => boolean) => (values[i]!.length ? values[i]!.filter(test).length / values[i]!.length : 0);
  const roles: Role[] = names.map((name, i) => {
    if (!values[i]!.length) return "skip";
    if (share(i, (v) => MAIL.test(v)) > 0.6) return "mail";
    if (share(i, (v) => IP.test(v)) > 0.6) return "address";
    if (share(i, (v) => readTime(v) !== null) > 0.8) return "time";
    if (PRIVATE.test(name)) return "skip";
    const distinct = new Set(values[i]!.map(nameKey)).size;
    // Choices repeat. Free text and numbers of entries do not.
    return distinct < Math.max(4, values[i]!.length * 0.6) && share(i, (v) => v.length <= 90) > 0.9 ? "choice" : "skip";
  });
  for (const role of ["time", "mail", "address"] as const) roles.forEach((r, i) => { if (r === role && roles.indexOf(role) !== i) roles[i] = "skip"; });
  // One vote per line: a column says which category, another one says who.
  const category = names.findIndex((n, i) => roles[i] === "choice" && /categor|award|race|question|division/i.test(n));
  const nominee = names.findIndex((n, i) => i !== category && roles[i] === "choice" && /nominee|business|choice|answer|candidate|vote|option|entry|winner|name/i.test(n));
  const long = category >= 0 && nominee >= 0 && roles.filter((r) => r === "choice").length <= 5;
  return { head, columns: names.map((name, i) => ({ name, sample: values[i]!.find((v) => v) ?? "", role: long ? (i === category ? "category" : i === nominee ? "nominee" : roles[i] === "choice" ? "skip" : roles[i]!) : roles[i]! })) };
}

/** Reads the clock on the wall, without a time zone. Day and month are told apart by `dayFirst`. */
export function readTime(text: string, dayFirst = false): number | null {
  const t = text.trim();
  const iso = /^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})(?:[T ,]+(\d{1,2}):(\d{2})(?::(\d{2}))?\s*([ap]\.?m\.?)?)?/i.exec(t);
  const local = /^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4}|\d{2})(?:[T ,]+(\d{1,2}):(\d{2})(?::(\d{2}))?\s*([ap]\.?m\.?)?)?/i.exec(t);
  const word = /^(?:[a-z]{3,9},?\s+)?([a-z]{3,9})\s+(\d{1,2}),?\s+(\d{4})(?:[T ,]+(?:at )?(\d{1,2}):(\d{2})(?::(\d{2}))?\s*([ap]\.?m\.?)?)?/i.exec(t);
  const m = iso ?? local ?? word;
  if (!m) return null;
  const MONTHS = "janfebmaraprmayjunjulaugsepoctnovdec";
  const [year, mo, d] = iso ? [m[1], m[2], m[3]].map(Number) as [number, number, number] : word && !local ? [Number(m[3]), MONTHS.indexOf(m[1]!.slice(0, 3).toLowerCase()) / 3 + 1, Number(m[2])] : [Number(m[3]), Number(m[dayFirst ? 2 : 1]), Number(m[dayFirst ? 1 : 2])];
  const y = year < 100 ? year + 2000 : year;
  if (!Number.isInteger(mo) || mo < 1 || mo > 12 || d < 1 || d > 31 || y < 1995 || y > 2100) return null;
  let h = Number(m[4] ?? 12);
  if (m[7]) h = (h % 12) + (/^p/i.test(m[7]) ? 12 : 0);
  return Date.UTC(y, mo - 1, d, h, Number(m[5] ?? 0), Number(m[6] ?? 0));
}

export function checkOldBallot(rows: string[][], layout: Layout, options: { daily: boolean; throwaway: (domain: string) => boolean }): OldReport {
  const at = (role: Role) => layout.columns.findIndex((c) => c.role === role);
  const [time, mail, address, category, nominee] = [at("time"), at("mail"), at("address"), at("category"), at("nominee")];
  const choices = layout.columns.flatMap((c, i) => (c.role === "choice" ? [i] : []));
  const body = rows.slice(layout.head + 1).filter((r) => r.some((c) => c.trim()));
  const dayFirst = time >= 0 && body.some((r) => { const m = /^(\d{1,2})[-/.](\d{1,2})[-/.]\d{2,4}/.exec((r[time] ?? "").trim()); return Boolean(m && Number(m[1]) > 12); });
  const label = new Map<string, string>();
  const spelled = new Map<string, Map<string, number>>();
  const name = (c: string, text: string) => {
    const key = nameKey(text);
    const id = `${c}\u0001${key}`;
    const seen = spelled.get(id) ?? new Map<string, number>();
    seen.set(text, (seen.get(text) ?? 0) + 1);
    spelled.set(id, seen);
    return key ? id : null;
  };
  const traces: Trace[] = [];
  const open = new Map<string, Trace>();
  let unread = 0;
  body.forEach((r, i) => {
    const cell = (c: number) => (c < 0 ? "" : (r[c] ?? "").trim());
    const box = readMailbox(cell(mail));
    const t = time < 0 ? null : readTime(cell(time), dayFirst);
    const picks: Record<string, string> = {};
    if (category >= 0 && nominee >= 0) {
      const c = nameKey(cell(category));
      if (c) label.set(c, label.get(c) ?? cell(category));
      const n = c && cell(nominee) ? name(c, cell(nominee)) : null;
      if (n) picks[c] = n;
    } else for (const c of choices) {
      label.set(String(c), layout.columns[c]!.name);
      const n = cell(c) ? name(String(c), cell(c)) : null;
      if (n) picks[String(c)] = n;
    }
    if (!Object.keys(picks).length) { unread++; return; }
    const day = options.daily && t !== null ? `|${Math.floor(t / 86_400_000)}` : "";
    const who = box ? box.box + day : `row${i}`;
    // In a list with one vote per line, the lines of one voter belong together.
    const known = category >= 0 ? open.get(who) : undefined;
    if (known && !Object.keys(picks).some((c) => c in known.picks)) { Object.assign(known.picks, picks); return; }
    const trace: Trace = {
      id: String(traces.length), opened: t ?? 0, confirmed: t ?? i, activeMs: 60_000, picks,
      mail: { box: who, domain: box?.domain ?? "", shape: box?.shape ?? "", throwaway: box ? options.throwaway(box.domain) : false },
      net: { address: cell(address) || `row${i}`, country: null, region: null, zone: null, hosting: false },
      device: { id: `row${i}`, look: `row${i}`, zone: null },
    };
    traces.push(trace);
    open.set(who, trace);
  });

  // An exported table says nothing about devices. Many one-sided ballots from one connection are then worth a look, not more.
  const sameHand = new Set<string>();
  const lines = new Map<string, Trace[]>();
  if (address >= 0) for (const t of traces) { const own = lines.get(t.net.address); if (own) own.push(t); else lines.set(t.net.address, [t]); }
  for (const group of lines.values()) if (group.length > 6 && oneSided(group)) group.slice(4).forEach((t) => sameHand.add(t.id));
  const verdicts = judge(traces, { country: null, region: null, zone: "UTC" }).map((v) => {
    // Without a time, every vote seems to come at an even pace and by day.
    const findings = v.findings.filter((f) => (time >= 0 || (f.reason !== "steady_rhythm" && f.reason !== "night")) && (mail >= 0 || f.reason !== "private_domain"));
    if (sameHand.has(v.id)) findings.unshift({ reason: "crowded_network", points: 45 });
    const points = findings.reduce((s, f) => s + f.points, 0);
    return { ...v, findings, points, status: points >= LIMITS.aside ? ("aside" as const) : points >= LIMITS.check ? ("check" as const) : ("counted" as const) };
  });
  const status = new Map(verdicts.map((v) => [v.id, v.status]));
  const reasons = new Map<Reason, number>();
  for (const v of verdicts) if (v.status !== "counted") { const top = [...v.findings].sort((a, b) => b.points - a.points)[0]!.reason; reasons.set(top, (reasons.get(top) ?? 0) + 1); }
  const text = (id: string) => [...(spelled.get(id) ?? [])].sort((a, b) => b[1] - a[1])[0]?.[0] ?? "";
  const tally = (stands: (id: string) => boolean) => {
    const all = new Map<string, Map<string, number>>();
    for (const t of traces) if (stands(t.id)) for (const [c, n] of Object.entries(t.picks)) { const m = all.get(c) ?? new Map<string, number>(); m.set(n, (m.get(n) ?? 0) + 1); all.set(c, m); }
    return all;
  };
  const first = (m: Map<string, number> | undefined) => { const top = Math.max(0, ...(m?.values() ?? [])); return top ? [...m!].filter(([, n]) => n === top).map(([id]) => id).sort() : []; };
  const [before, after] = [tally(() => true), tally((id) => status.get(id) !== "aside")];
  const found: Rise[] = time < 0 ? [] : findRises(traces, (id) => status.get(id) !== "aside");
  return {
    ballots: traces.length,
    votes: traces.reduce((s, t) => s + Object.keys(t.picks).length, 0),
    sums: { counted: verdicts.filter((v) => v.status === "counted").length, held: verdicts.filter((v) => v.status === "check").length, aside: verdicts.filter((v) => v.status === "aside").length },
    reasons: [...reasons].map(([reason, n]) => ({ reason, n })).sort((a, b) => b.n - a.n),
    categories: [...before].map(([c, m]) => { const [a, b] = [first(m), first(after.get(c))]; return { name: label.get(c) ?? c, votes: [...m.values()].reduce((s, n) => s + n, 0), first: a.map(text), after: b.map(text), changed: a.join() !== b.join() }; }),
    rises: found.map((r) => ({ category: label.get(r.category) ?? r.category, nominee: text(r.nominee), place: r.decides, votes: r.votes, usual: r.usual, from: r.from, to: r.to, days: perDay(traces, r) })),
    missing: ([["time", time], ["mail", mail], ["address", address]] as const).filter(([, i]) => i < 0).map(([k]) => k),
    unread,
    names: [...before].map(([c, m]) => ({ category: label.get(c) ?? c, names: [...m].sort((a, b) => b[1] - a[1]).slice(0, 10).map(([id]) => text(id)) })),
  };
}
function perDay(traces: Trace[], r: Rise) {
  const days = new Map<string, { own: number; rest: number }>();
  for (const t of traces) {
    const n = t.picks[r.category];
    if (!n) continue;
    const day = new Date(t.confirmed).toISOString().slice(0, 10);
    const d = days.get(day) ?? { own: 0, rest: 0 };
    d[n === r.nominee ? "own" : "rest"]++;
    days.set(day, d);
  }
  return [...days].sort((a, b) => (a[0] < b[0] ? -1 : 1)).map(([day, d]) => ({ day, ...d }));
}
