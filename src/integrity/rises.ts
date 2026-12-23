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

/** `counted` says which votes stand now, so votes already set aside do not raise a second alarm. */
export function findRises(traces: Trace[], counted: (id: string) => boolean = () => true): Rise[] {
  const categories = new Map<string, { t: number; nominee: string; id: string }[]>();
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
    for (const [nominee, total] of totals) {
      if (total < 20) continue;
      const own = votes.filter((v) => v.nominee === nominee);
      const rest = votes.filter((v) => v.nominee !== nominee).map((v) => v.t);
      let best: (Rise & { surplus: number }) | null = null;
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
        if (!best || surplus > best.surplus) best = { category, nominee, from: own[i]!.t, to: own[j - 1]!.t, votes: k, usual: Math.round(usual), decides: 1, surplus, voters: own.slice(i, j).map((v) => v.id) };
      }
      if (!best) continue;
      const place = 1 + [...totals].filter(([n, x]) => n !== nominee && x > total).length;
      const without = 1 + [...totals].filter(([n, x]) => n !== nominee && x > total - best!.surplus).length;
      if (place <= 3 && without > place) { const { surplus: _, ...rise } = best; rises.push({ ...rise, decides: place as 1 | 2 | 3 }); }
    }
  }
  return rises.sort((a, b) => a.decides - b.decides || b.votes - a.votes);
}

function between(sorted: number[], from: number, to: number): number {
  const at = (x: number) => { let lo = 0, hi = sorted.length; while (lo < hi) { const mid = (lo + hi) >> 1; if (sorted[mid]! < x) lo = mid + 1; else hi = mid; } return lo; };
  return at(to + 1) - at(from);
}
