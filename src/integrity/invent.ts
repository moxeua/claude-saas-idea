/** Invented voters for a practice run: a town's honest readers with their odd habits, and four kinds of cheats. */
import type { Area, Trace } from "./types";

export const INVENTED = {
  reader: "Honest readers",
  regulars: "Honest customers a business had asked to vote",
  office: "Honest colleagues on one office connection",
  tablet: "A business voting again and again on its own tablet",
  farm: "Votes bought from a click farm abroad",
  patient: "Votes bought from a careful seller who makes no mistake",
  slow: "The same seller, taking it slowly over the whole vote",
} as const;
export type Invented = keyof typeof INVENTED;
/** `trouble` has every kind of cheat in it, to show the count at work. `calm` is an ordinary year. */
export type InventedYear = "trouble" | "calm";
export const CHEATS: Invented[] = ["tablet", "farm", "patient", "slow"];

export interface InventedVoter extends Trace {
  kind: Invented;
}
function dice(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const HOUR = 3_600_000;
const FIRST = "maria james linda robert susan karen david emma noah olivia liam ava lucas mia henry grace carlos nina peter ruth dale joyce amy frank".split(" ");
const LAST = "lopez smith carter nguyen miller davis brown wilson garcia moore taylor clark hall young king wright scott green baker adams nelson hill".split(" ");
const LOOKS = 120;
const HOURS = [7, 8, 9, 10, 11, 12, 12, 13, 14, 15, 16, 17, 18, 19, 19, 20, 20, 21, 21, 22];
const AWAY: Record<string, string[]> = { US: ["CA", "FL", "NY", "WA", "TX", "IL"], CA: ["BC", "QC", "AB"], GB: ["SCT", "WLS"], AU: ["QLD", "VIC"] };

export function inventVoters(categories: { id: string; names: string[] }[], area: Area, from: number, until: number, seed: number, total = 1_200, year: InventedYear = "trouble"): InventedVoter[] {
  const r = dice(seed);
  const pick = <T,>(a: readonly T[]) => a[Math.floor(r() * a.length)]!;
  const open = categories.filter((c) => c.names.length > 1);
  if (!open.length) return [];
  const pull = new Map(open.flatMap((c) => c.names.map((n) => [n, r() ** 1.5 + 0.1] as const)));
  const choose = (c: (typeof open)[number]) => { let x = r() * c.names.reduce((s, n) => s + pull.get(n)!, 0); for (const n of c.names) if ((x -= pull.get(n)!) <= 0) return n; return c.names[0]!; };
  const days = Math.max(1, Math.floor((until - from) / (24 * HOUR)));
  const start = from - (from % (24 * HOUR));
  const shift = zoneHours(area.zone, from);
  const inside = (t: number) => Math.min(Math.max(t, from + 60_000), until - 60_000);
  const when = (day: number) => inside(start + day * 24 * HOUR + (pick(HOURS) - shift + r()) * HOUR);
  const local = { country: area.country, region: area.region, zone: area.zone, hosting: false };
  let n = 0;
  const box = () => { const name = `${pick(FIRST)}${pick([".", "", "_"])}${pick(LAST)}${r() < 0.5 ? Math.floor(r() * 99) : ""}`; const domain = r() < 0.6 ? "gmail.com" : pick(["yahoo.com", "outlook.com", "icloud.com", "aol.com"]); return { box: `${name}${n}@${domain}`, domain, shape: name.replace(/[a-z]/g, "a").replace(/\d/g, "9"), throwaway: false }; };
  const voter = (kind: Invented, at: number, favourite?: [string, string]): InventedVoter => {
    const id = `i${n++}`;
    const picks: Record<string, string> = {};
    const extra = favourite && r() < 0.6 ? 0 : 1 + Math.floor(r() ** 2 * Math.min(open.length, 30) * 0.8);
    for (let i = 0; i < extra; i++) { const c = pick(open); picks[c.id] = choose(c); }
    if (favourite) picks[favourite[0]] = favourite[1];
    const outside = r() < 0.07;
    return {
      id, kind, opened: at - 60_000 - r() * 600_000, confirmed: at, activeMs: Math.round(6_000 + extra * (1_500 + r() * 6_000)), mail: box(),
      net: { address: `net${id}`, ...local, ...(outside ? { region: pick(AWAY[area.country ?? ""] ?? ["XX"]) } : {}) }, device: { id: `dev${id}`, look: `look${Math.floor(r() * LOOKS)}`, zone: area.zone }, picks,
    };
  };
  const out: InventedVoter[] = [];
  const calm = year === "calm";
  const honest = Math.round(total * (calm ? 0.93 : 0.78));
  for (let i = 0; i < honest; i++) out.push(voter("reader", when(r() < 0.25 ? 0 : r() < 0.3 ? days - 1 : Math.floor(r() * days))));
  const lead = (c: (typeof open)[number]) => { const m = new Map<string, number>(); for (const v of out) { const p = v.picks[c.id]; if (p) m.set(p, (m.get(p) ?? 0) + 1); } return Math.max(0, ...m.values()); };
  const weakest = (c: (typeof open)[number]) => c.names.reduce((a, b) => (pull.get(a)! < pull.get(b)! ? a : b));
  const busy = [...open].sort((a, b) => lead(b) - lead(a));
  const at = (i: number) => busy[i % busy.length]!;

  { const c = at(0); const day = Math.floor(days * 0.3); const from = when(day); for (let i = 0; i < Math.round(total * 0.05); i++) out.push(voter("regulars", inside(from - Math.log(1 - r()) * HOUR * 2), [c.id, choose(c)])); }
  { const day = Math.floor(days * 0.5); for (let i = 0; i < Math.round(total * 0.02); i++) { const v = voter("office", when(day)); v.net = { address: "office", ...local }; v.device.look = `look${i % 3}`; out.push(v); } }
  { const c = at(1); const win: [string, string] = [c.id, weakest(c)]; const from = when(Math.floor(days * 0.4)); const need = Math.round(total * (calm ? 0.006 : 0.035)); for (let i = 0; i < need; i++) { const v = voter("tablet", inside(from + (i / need) * 60 * HOUR + r() * HOUR), win); v.picks = { [win[0]]: win[1] }; v.activeMs = Math.round(5_000 + r() * 9_000); v.device = { id: r() < 0.5 ? "tablet" : `wiped${i}`, look: "tablet", zone: area.zone }; v.net = { address: "shop", ...local }; out.push(v); } }
  { const c = at(2); const win: [string, string] = [c.id, weakest(c)]; const from = when(Math.floor(days * 0.6)); for (let i = 0; i < Math.round(total * (calm ? 0.01 : 0.045)); i++) { const v = voter("farm", inside(from + r() * 40 * HOUR), win); v.picks = { [win[0]]: win[1] }; v.mail.shape = "aaaaaaaaaaa9999"; v.net = { address: `res${i}`, country: r() < 0.1 ? "IN" : area.country, region: pick(AWAY[area.country ?? ""] ?? ["XX"]), zone: area.zone, hosting: r() < 0.15 }; v.device.zone = r() < 0.92 ? "Asia/Dhaka" : area.zone; v.device.look = `look${i % 9}`; out.push(v); } }
  // This one wins: enough votes, spread over days, from ordinary connections, with other categories filled in.
  if (!calm) { const c = at(3); const win: [string, string] = [c.id, weakest(c)]; const from = when(Math.floor(days * 0.55)); const need = Math.max(30, Math.round(lead(c) * 1.25)); for (let i = 0; i < need; i++) { const v = voter("patient", inside(from + r() * 70 * HOUR), win); for (let k = 0; k < 3; k++) { const o = pick(open); if (o.id !== win[0]) v.picks[o.id] = choose(o); } v.activeMs = Math.round(15_000 + r() * 40_000); out.push(v); } }
  // And this one makes no rise either, because the order comes in at the hours when everybody votes. Left out on a tiny ballot.
  if (!calm && open.length > 6) { const c = at(4); const win: [string, string] = [c.id, weakest(c)]; const need = Math.max(30, Math.round(lead(c) * 1.25)); for (let i = 0; i < need; i++) { const v = voter("slow", when(r() < 0.25 ? 0 : r() < 0.3 ? days - 1 : Math.floor(r() * days)), win); for (let k = 0; k < 3; k++) { const o = pick(open); if (o.id !== win[0]) v.picks[o.id] = choose(o); } v.activeMs = Math.round(15_000 + r() * 40_000); out.push(v); } }
  // These two sellers need as many as it takes, so ordinary readers make room and the total stays exact.
  let extra = out.length - total;
  return out.filter((v) => v.kind !== "reader" || extra-- <= 0);
}
function zoneHours(zone: string, at: number): number {
  const p = Object.fromEntries(new Intl.DateTimeFormat("en-US", { timeZone: zone, hourCycle: "h23", day: "numeric", hour: "numeric" }).formatToParts(at).map((x) => [x.type, Number(x.value)]));
  const d = new Date(at);
  return (p.day! === d.getUTCDate() ? 0 : p.day! > d.getUTCDate() !== p.day! - d.getUTCDate() > 20 ? 24 : -24) + p.hour! - d.getUTCHours();
}
