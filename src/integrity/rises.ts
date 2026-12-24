/**
 * Finds the rises that decide a category: a nominee who suddenly gets far more votes than its usual share, enough to change the first places.
 *
 * A rise is not proof. A bakery that mails its customers looks the same as a bought order. So a rise never moves a vote; it asks for a
 * second look, where the same voters, and as many others from that category, are asked by mail to confirm once more.
 */
import type { Trace } from "./types";

export type Rise = { category: string; nominee: string; from: number; to: number; votes: number; usual: number; decides: 1 | 2 | 3; voters: string[] };
const HOUR = 3_600_000;
const WINDOWS = [6 * HOUR, 24 * HOUR, 72 * HOUR, 168 * HOUR];

type Best = { from: number; to: number; usual: number; surplus: number; voters: string[] };
type Row = { t: number; nominee: string; id: string };

/** The window in which this name got the most votes beyond its usual share, if it is far beyond. */
function strongest(votes: Row[], nominee: string, total: number, flood: (Best & { nominee: string }) | null): Best | null {
  if (total < 20) return null;
  const own = votes.filter((v) => v.nominee === nominee);
  const rest = votes.filter((v) => v.nominee !== nominee && !(flood && v.nominee === flood.nominee && v.t >= flood.from && v.t <= flood.to)).map((v) => v.t);
  let best: Best | null = null;
  for (const width of WINDOWS) for (let i = 0, j = 0; i < own.length; i++) {
    while (j < own.length && own[j]!.t <= own[i]!.t + width) j++;
    const k = j - i;
    if (k < 20) continue;
    const others = between(rest, own[i]!.t, own[i]!.t + width);
    // The nominee's share when it is not rising, with two votes' worth of doubt.
    const share = (total - k + 1) / Math.max(1, rest.length - others + 2);
    const usual = Math.max(0.5, others * share);
    const surplus = k - usual;
    if (surplus / Math.sqrt(usual + 0.02 * usual ** 2) < 6 || k < usual * 2) continue;
    if (!best || surplus > best.surplus) best = { from: own[i]!.t, to: own[j - 1]!.t, usual, surplus, voters: own.slice(i, j).map((v) => v.id) };
  }
  return best;
}

/** `counted` says which votes stand now, so votes already set aside do not raise a second alarm. */
export function findRises(traces: Trace[], counted: (id: string) => boolean = () => true): Rise[] {
  const categories = new Map<string, Row[]>();
  for (const v of traces) if (counted(v.id)) for (const [c, nominee] of Object.entries(v.picks)) {
    const list = categories.get(c);
    const row = { t: v.confirmed, nominee, id: v.id };
    if (list) list.push(row); else categories.set(c, [row]);
  }
  const rises: Rise[] = [];
  for (const [category, votes] of categories) {
    votes.sort((a, b) => a.t - b.t);
    const totals = new Map<string, number>();
    for (const v of votes) totals.set(v.nominee, (totals.get(v.nominee) ?? 0) + 1);
    // Votes of the biggest rise flood a category. Seen against the flood, everybody else seems to rise on the days without it,
    // so the others are measured a second time with the flood left out.
    const measure = (nominee: string, flood: (Best & { nominee: string }) | null) => strongest(votes, nominee, totals.get(nominee)!, flood);
    const first = [...totals.keys()].flatMap((nominee) => { const best = measure(nominee, null); return best ? [{ ...best, nominee }] : []; }).sort((a, b) => b.surplus - a.surplus);
    for (const { nominee } of first) {
      const best = nominee === first[0]!.nominee ? first[0]! : measure(nominee, first[0]!);
      if (!best) continue;
      const total = totals.get(nominee)!;
      const place = 1 + [...totals].filter(([n, x]) => n !== nominee && x > total).length;
      const without = 1 + [...totals].filter(([n, x]) => n !== nominee && x > total - best.surplus).length;
      if (place <= 3 && without > place) rises.push({ category, nominee, from: best.from, to: best.to, votes: best.voters.length, usual: Math.round(best.usual), decides: place as 1 | 2 | 3, voters: best.voters });
    }
  }
  return rises.sort((a, b) => a.decides - b.decides || b.votes - a.votes);
}

function between(sorted: number[], from: number, to: number): number {
  const at = (x: number) => { let lo = 0, hi = sorted.length; while (lo < hi) { const mid = (lo + hi) >> 1; if (sorted[mid]! < x) lo = mid + 1; else hi = mid; } return lo; };
  return at(to + 1) - at(from);
}
