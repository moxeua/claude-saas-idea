/**
 * Decides which confirmed votes count, which a person should look at, and which are set aside, and says why.
 *
 * Two ideas carry it. Some facts speak for themselves (the ninth mailbox on one tablet). Most do not: a vote from abroad may be
 * somebody's sister. So each habit is compared with everyone else on the same ballot. Forty votes from abroad among a thousand
 * is a town with relatives; forty among one florist's fifty is a purchase. Only that kind of crowding moves a vote by itself.
 */
import type { Area, Finding, Reason, Status, Trace, Verdict } from "./types";

export const LIMITS = { check: 35, aside: 60 };
/** People allowed on one device: a family round a tablet. */
export const PER_DEVICE = 4;

const PUBLIC_MAIL = new Set("gmail.com yahoo.com outlook.com hotmail.com live.com msn.com aol.com icloud.com me.com mac.com comcast.net verizon.net att.net sbcglobal.net bellsouth.net cox.net charter.net spectrum.net earthlink.net proton.me protonmail.com gmx.com mail.com ymail.com rocketmail.com yahoo.co.uk hotmail.co.uk btinternet.com sky.com bigpond.com optonline.net frontier.com windstream.net centurylink.net juno.com zoho.com fastmail.com".split(" "));

/** Hours between two time zones at a moment, or null when one is unknown. */
function hoursApart(a: string | null, b: string | null, at: number): number | null {
  if (!a || !b) return null;
  if (a === b) return 0;
  const x = offset(a, at);
  const y = offset(b, at);
  return x === null || y === null ? null : Math.abs(x - y);
}
const offsets = new Map<string, number | null>();
function offset(zone: string, at: number): number | null {
  // Offsets change twice a year, so a day is fine enough.
  const key = `${zone}|${Math.floor(at / 86_400_000)}`;
  const known = offsets.get(key);
  if (known !== undefined) return known;
  let value: number | null = null;
  try {
    const parts = Object.fromEntries(new Intl.DateTimeFormat("en-US", { timeZone: zone, hourCycle: "h23", year: "numeric", month: "numeric", day: "numeric", hour: "numeric", minute: "numeric" }).formatToParts(at).map((p) => [p.type, Number(p.value)]));
    value = Math.round((Date.UTC(parts.year!, parts.month! - 1, parts.day, parts.hour, parts.minute) - at) / 900_000) / 4;
  } catch { /* not a time zone we know */ }
  if (offsets.size > 5000) offsets.clear();
  offsets.set(key, value);
  return value;
}

const groupBy = (traces: Trace[], key: (t: Trace) => string | null) => {
  const map = new Map<string, Trace[]>();
  for (const t of traces) {
    const k = key(t);
    if (k === null) continue;
    const list = map.get(k);
    if (list) list.push(t); else map.set(k, [t]);
  }
  return map;
};

/** Habits that mean little alone and a lot in a crowd: [points alone, points when crowded round one nominee]. */
const HABITS: Record<"abroad" | "wrong_clock" | "out_of_region" | "night" | "mailbox_pattern", [number, number]> = {
  abroad: [15, 35], wrong_clock: [15, 45], out_of_region: [0, 20], night: [0, 12], mailbox_pattern: [0, 25],
};

export function judge(traces: Trace[], area: Area): Verdict[] {
  const findings = new Map<string, Finding[]>(traces.map((t) => [t.id, []]));
  const add = (t: Trace, reason: Reason, points: number, about?: string) => { findings.get(t.id)!.push({ reason, points, ...(about && { about }) }); };
  const byTime = [...traces].sort((a, b) => a.confirmed - b.confirmed);

  /* Facts about one vote, or about votes that share a mailbox, device or network. */
  for (const [, same] of groupBy(byTime, (t) => t.mail.box)) same.slice(1).forEach((t) => add(t, "same_mailbox", 100));
  for (const [, same] of groupBy(byTime, (t) => t.device.id)) if (same.length > PER_DEVICE) same.slice(PER_DEVICE).forEach((t) => add(t, "same_device", 60, String(same.length)));
  for (const [, same] of groupBy(byTime, (t) => t.net.address)) {
    if (same.length > 12) same.slice(12).forEach((t) => add(t, "crowded_network", 10, String(same.length)));
    // The same make of device, settings and network under a new cookie each time: a tablet that is wiped between votes, or one script.
    for (const [, twins] of groupBy(same, (t) => t.device.look)) if (twins.length > 6 && oneSided(twins)) twins.slice(PER_DEVICE).forEach((t) => add(t, "twin_devices", 45, String(twins.length)));
  }
  for (const [domain, same] of groupBy(byTime, (t) => (PUBLIC_MAIL.has(t.mail.domain) ? null : t.mail.domain))) if (same.length > 8 && oneSided(same)) same.forEach((t) => add(t, "private_domain", 10, domain));
  for (const t of byTime) {
    if (t.mail.throwaway) add(t, "throwaway_mail", 60, t.mail.domain);
    if (t.net.hosting) add(t, "data_center", 30);
    if (t.activeMs < 4000) add(t, "rushed", 25);
  }
  for (const [, same] of groupBy(byTime, (t) => { const p = Object.entries(t.picks).sort(); return p.length >= 4 ? JSON.stringify(p) : null; })) if (same.length > 7) same.forEach((t) => add(t, "copied_ballot", 40, String(same.length)));

  /* Habits, compared between one nominee's voters and everybody else. */
  const shape = new Map<string, number>();
  for (const t of byTime) shape.set(`${t.mail.shape}@${t.mail.domain}`, (shape.get(`${t.mail.shape}@${t.mail.domain}`) ?? 0) + 1);
  const has: Record<keyof typeof HABITS, (t: Trace) => boolean> = {
    abroad: (t) => Boolean(area.country && t.net.country && t.net.country !== area.country),
    wrong_clock: (t) => (hoursApart(t.device.zone, t.net.zone ?? (t.net.country === area.country ? area.zone : null), t.confirmed) ?? 0) >= 3.5,
    out_of_region: (t) => Boolean(area.region && t.net.region && t.net.country === area.country && t.net.region !== area.region),
    night: (t) => { const o = offset(area.zone, t.confirmed); const h = (((t.confirmed / 3_600_000 + (o ?? 0)) % 24) + 24) % 24; return h >= 1 && h < 5; },
    mailbox_pattern: (t) => /9{3,}$/.test(t.mail.shape),
  };
  const nominees = new Map<string, Trace[]>();
  for (const t of byTime) for (const [category, nominee] of Object.entries(t.picks)) {
    const key = `${category}\u0000${nominee}`;
    const list = nominees.get(key);
    if (list) list.push(t); else nominees.set(key, [t]);
  }
  const crowded = new Map<string, Map<Reason, { about: string; strong: boolean }>>();
  for (const habit of Object.keys(HABITS) as (keyof typeof HABITS)[]) {
    const marked = new Set(byTime.filter(has[habit]).map((t) => t.id));
    for (const [key, fans] of nominees) {
      const n = fans.length;
      const k = fans.reduce((s, t) => s + (marked.has(t.id) ? 1 : 0), 0);
      if (k < 8 || k / n < 0.12) continue;
      const others = traces.length - n;
      // How common the habit is elsewhere on this ballot. With nobody to compare with, assume it is rare but not unheard of.
      const usual = (marked.size - k + 0.03 * 60) / (others + 60);
      const surplus = (k - n * usual) / Math.sqrt(n * usual * (1 - usual));
      if (surplus > 5 && k / n > usual * 2.2) for (const t of fans) if (marked.has(t.id)) {
        const own = crowded.get(t.id) ?? new Map<Reason, { about: string; strong: boolean }>();
        // When a third of one nominee's voters share a habit four times rarer elsewhere, it weighs half as much again.
        own.set(habit, { about: key.split("\u0000")[1]!, strong: k / n >= 0.33 && k / n > usual * 4 });
        crowded.set(t.id, own);
      }
    }
    for (const t of byTime) if (marked.has(t.id)) {
      const crowd = crowded.get(t.id)?.get(habit);
      const points = HABITS[habit][crowd ? 1 : 0] * (crowd?.strong ? 1.5 : 1);
      if (points) add(t, habit, points, crowd?.about);
    }
  }
  /* Votes that arrive like a clock. People come in clumps; a queue being worked through does not. */
  for (const [key, fans] of nominees) for (const run of steadyRuns(fans)) for (const t of run) if (!findings.get(t.id)!.some((f) => f.reason === "steady_rhythm")) add(t, "steady_rhythm", 25, key.split("\u0000")[1]);
  /* Where several habits crowd round the same nominee, the crowd itself is the evidence. */
  for (const [id, own] of crowded) if (own.size >= 3) findings.get(id)!.push({ reason: "crowd", points: 15, about: [...own.values()][0]!.about });

  return traces.map((t) => {
    const own = findings.get(t.id)!;
    const points = own.reduce((s, f) => s + f.points, 0);
    const status: Status = points >= LIMITS.aside ? "aside" : points >= LIMITS.check ? "check" : "counted";
    return { id: t.id, status, points, findings: own };
  });
}

/** Do nearly all of these votes help one nominee? Colleagues and classmates do not agree on everything; hired hands do. */
export function oneSided(traces: Trace[]): boolean {
  const tally = new Map<string, number>();
  for (const t of traces) for (const [c, n] of Object.entries(t.picks)) tally.set(`${c}|${n}`, (tally.get(`${c}|${n}`) ?? 0) + 1);
  return Math.max(0, ...tally.values()) >= traces.length * 0.8;
}

function steadyRuns(fans: Trace[]): Trace[][] {
  const SIZE = 20;
  const runs: Trace[][] = [];
  for (let i = 0; i + SIZE <= fans.length; i += SIZE / 2) {
    const run = fans.slice(i, i + SIZE);
    const gaps = run.slice(1).map((t, j) => t.confirmed - run[j]!.confirmed);
    const mean = gaps.reduce((a, b) => a + b, 0) / gaps.length;
    const spread = Math.sqrt(gaps.reduce((a, b) => a + (b - mean) ** 2, 0) / gaps.length);
    // Random arrivals have a spread about as large as the mean. A third of that does not happen by chance in twenty.
    if (mean > 0 && spread / mean < 0.36) runs.push(run);
  }
  return runs;
}
