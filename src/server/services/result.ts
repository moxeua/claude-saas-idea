import { MIN_SHOWN } from "@/lib/ballot";

/** What the count page and the winners page show, worked out once when the count is finished. */
export interface Sums {
  counted: number;
  held: number;
  aside: number;
}
export interface Place {
  place: 1 | 2 | 3;
  nomineeId: string;
  name: string;
  votes: number;
  paper: number;
}
export interface CountResult {
  voters: Sums;
  /** Picks. `removed` are votes for names that were taken off the ballot. */
  votes: Sums & { removed: number };
  /** Voters set aside or held, by their main reason. Names of reasons are in src/lib/ballot.ts. */
  reasons: Record<string, { aside: number; held: number }>;
  staff: { kept: number; aside: number; places: number };
  /** Categories where the held votes could have changed a place. */
  heldCategories: number;
  rises: {
    deciding: number;
    looked: number;
    aside: number;
    /** One entry per second look: how many of each side said "yes, that was me", and whether the rest were set aside. */
    looks: { asked: number; yes: number; othersAsked: number; othersYes: number; aside: boolean; /** The count was finished before the time to answer was over, so the numbers mean nothing. */ early?: boolean }[];
  };
  /** First places whose voters were asked whether they had voted. `places` is how many first places there are. */
  firsts: {
    places: number;
    asked: number;
    same: number;
    fewer: number;
    unclear: number;
    /** Asked, but the count was finished before the time to answer was over. */
    early?: number;
    /** Names that came first and lost the votes nobody confirmed. */
    aside: number;
    voters: { asked: number; yes: number; othersAsked: number; othersYes: number };
  };
  paper: { votes: number; places: number };
  categories: { id: string; votes: number; removed: number; winners: Place[] }[];
  money: { winners: number; bought: number; advertisers: number | null; /** First places that look like an advertiser, where the publisher did not say whether they are. */ near: number; listed: number | null; people: number };
  seal: string;
}

/** A few votes can point at single readers, so a small category has winners but no numbers. Staff do not get them either. */
export const withoutSmall = <T extends Pick<CountResult, "categories">>(r: T): T => ({ ...r, categories: r.categories.map((c) => (c.votes < MIN_SHOWN ? { ...c, votes: -1, winners: c.winners.map((w) => ({ ...w, votes: -1, paper: -1 })) } : c)) });

export type Row = { category: string; nominee: string; name: string; status: "counted" | "check" | "aside"; decision: "keep" | "aside" | null; removed: boolean; votes: number };

export const finalStatus = (status: "counted" | "check" | "aside", decision: "keep" | "aside" | null) => (decision === "keep" ? "counted" : decision === "aside" ? "aside" : status);

/** Ties share a place, and the next place is skipped, as in sport. Nobody wins with no votes. */
export function places(votes: Map<string, number>, most: number): { id: string; place: number }[] {
  const list = [...votes].filter(([, n]) => n > 0).sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1));
  return list.map(([id, n]) => ({ id, place: 1 + list.filter(([, m]) => m > n).length })).filter((x) => x.place <= most);
}
const same = (a: { id: string; place: number }[], b: { id: string; place: number }[]) => a.length === b.length && a.every((x) => b.some((y) => y.id === x.id && y.place === x.place));
/** Places in `after` that are held by somebody else than in `before`. */
export const moved = (before: { id: string; place: number }[], after: { id: string; place: number }[]) => after.filter((x) => !before.some((y) => y.id === x.id && y.place === x.place)).length;

export interface Tally {
  categories: { id: string; votes: number; removed: number; winners: (Omit<Place, "name"> & { place: 1 | 2 | 3 })[] }[];
  votes: CountResult["votes"];
  staffPlaces: number;
  heldCategories: number;
  paperPlaces: number;
}
/** Everything that follows from the votes alone. Names without votes come as rows with 0, so paper votes for them are seen. */
export function tally(rows: Row[], paper: Map<string, number>, order: string[], options: { places: number; paperCounts: boolean }): Tally {
  const out: Tally = { categories: [], votes: { counted: 0, held: 0, aside: 0, removed: 0 }, staffPlaces: 0, heldCategories: 0, paperPlaces: 0 };
  const byCategory = new Map<string, Row[]>(order.map((c) => [c, []]));
  for (const r of rows) byCategory.get(r.category)?.push(r);
  for (const id of order) {
    const own = byCategory.get(id)!;
    const live = own.filter((r) => !r.removed);
    const removed = own.filter((r) => r.removed).reduce((s, r) => s + r.votes, 0);
    // Names that share a place stand in alphabetical order.
    const nameOf = new Map(live.map((r) => [r.nominee, r.name]));
    const names = [...nameOf.keys()];
    const sum = (test: (r: Row) => boolean) => new Map(names.map((n) => [n, live.filter((r) => r.nominee === n && test(r)).reduce((s, r) => s + r.votes, 0)]));
    const counted = sum((r) => finalStatus(r.status, r.decision) === "counted");
    const held = sum((r) => finalStatus(r.status, r.decision) === "check");
    const aside = sum((r) => finalStatus(r.status, r.decision) === "aside");
    const machine = sum((r) => r.status === "counted");
    const withPaper = (m: Map<string, number>) => new Map([...m].map(([n, x]) => [n, x + (paper.get(n) ?? 0)]));
    const base = options.paperCounts ? withPaper(counted) : counted;
    const ranked = places(base, options.places);
    out.staffPlaces += moved(places(options.paperCounts ? withPaper(machine) : machine, options.places), ranked);
    if (options.paperCounts) out.paperPlaces += moved(places(counted, options.places), ranked);
    // Held votes for one name alone are the strongest push that name could get.
    const could = [...held].some(([n, x]) => x > 0 && !same(places(new Map(base).set(n, (base.get(n) ?? 0) + x), options.places), ranked)) || !same(places(new Map([...base].map(([n, x]) => [n, x + (held.get(n) ?? 0)])), options.places), ranked);
    if (could) out.heldCategories++;
    const total = (m: Map<string, number>) => [...m.values()].reduce((s, x) => s + x, 0);
    out.votes.counted += total(counted);
    out.votes.held += total(held);
    out.votes.aside += total(aside);
    out.votes.removed += removed;
    out.categories.push({ id, votes: total(counted), removed, winners: ranked.sort((a, b) => a.place - b.place || nameOf.get(a.id)!.localeCompare(nameOf.get(b.id)!, "en")).map((w) => ({ place: w.place as 1 | 2 | 3, nomineeId: w.id, votes: counted.get(w.id) ?? 0, paper: paper.get(w.id) ?? 0 })) });
  }
  return out;
}
