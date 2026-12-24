/** Business names as people type them: "Joe's Pizza", "Joes Pizza LLC" and "JOE’S PIZZA" are one place. */

const FILLER = /\b(the|and|inc|llc|ltd|co|corp|company|pllc|pc|dds|md|dvm|restaurant|of)\b/g;

/** Two names with the same key are the same name. */
export function nameKey(name: string): string {
  const plain = name.normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/&/g, " and ").replace(/['’`.]/g, "").replace(/[^\p{L}\p{N}]+/gu, " ").trim();
  const short = plain.replace(FILLER, " ").replace(/\s+/g, " ").trim();
  return (short || plain).replace(/ /g, "");
}

/** Something in a text that leads to a page: a full address, or a path. "St. John's" and "No. 1" are fine. */
export const hasLink = (v: string) => /https?:|www\.|\w\/\w*\.|\.\w+\//i.test(v);
export const hasDomain = (v: string) => /[\p{L}\p{N}-]\.\p{L}{2,24}(?![\p{L}\p{N}])/u.test(v);
/** Papers and accounts can be called "Harborton.com". Then that is the whole name, so that it cannot carry a message with an address in it. */
export const leadsAway = (name: string) => hasLink(name) || (hasDomain(name) && /\s/.test(name.trim()));
/** Pasted lists often have the address of the business behind its name. */
export const withoutLinks = (name: string) => name.replace(/\s*[([]?\b(?:https?:\/\/|www\.)[^\s)\]]+[)\]]?/gi, "").trim();

const TITLES = new Set(["dr", "mr", "mrs", "ms", "st"]);
const words = (name: string) => name.normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/['’`.]/g, "").replace(/[^\p{L}\p{N}]+/gu, " ").replace(FILLER, " ").split(" ").filter((w) => w.length > 1 && !TITLES.has(w));
const pairs = (s: string) => { const m = new Map<string, number>(); for (let i = 0; i < s.length - 1; i++) { const p = s.slice(i, i + 2); m.set(p, (m.get(p) ?? 0) + 1); } return m; };
/** 0 to 1: how many letter pairs two names share. */
export const likeness = (a: string, b: string): number => alike(read(a), read(b));
type Read = { key: string; pairs: Map<string, number>; words: string[] };
const read = (name: string): Read => { const key = nameKey(name); return { key, pairs: pairs(key), words: words(name) }; };
function alike(a: Read, b: Read): number {
  const x = a.key;
  const y = b.key;
  if (!x || !y) return 0;
  if (x === y) return 1;
  // "Joe's" for "Joe's Pizza Kitchen".
  const [short, long] = x.length < y.length ? [x, y] : [y, x];
  const starts = short.length >= 4 && long.startsWith(short) ? 0.82 : 0;
  // "Amy Chen Dentistry" for "Dr. Amy Chen, DDS": every word of one stands in the other.
  const [few, more] = a.words.length < b.words.length ? [a.words, b.words] : [b.words, a.words];
  const within = few.length >= 2 && few.every((w) => more.includes(w)) ? 0.8 : 0;
  let both = 0;
  for (const [k, n] of a.pairs) both += Math.min(n, b.pairs.get(k) ?? 0);
  return Math.max(starts, within, (2 * both) / Math.max(1, x.length + y.length - 2));
}

/** Names in a list that a person probably meant, best first. */
export function similar<T extends { name: string }>(typed: string, list: T[], least = 0.55, most = 5): T[] {
  if (nameKey(typed).length < 2) return [];
  const key = nameKey(typed);
  return list
    .map((item) => ({ item, score: Math.max(likeness(typed, item.name), key.length >= 3 && nameKey(item.name).includes(key) ? 0.8 : 0) }))
    .filter((x) => x.score >= least)
    .sort((a, b) => b.score - a.score || a.item.name.localeCompare(b.item.name))
    .slice(0, most)
    .map((x) => x.item);
}

/** Pairs in one category that look like the same business, for a person to decide. */
export function lookalikes<T extends { id: string; name: string }>(list: T[], least = 0.72): [T, T][] {
  const found: { pair: [T, T]; score: number }[] = [];
  const keys = list.map((x) => read(x.name));
  for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) {
    const score = alike(keys[i]!, keys[j]!);
    if (score >= least) found.push({ pair: [list[i]!, list[j]!], score });
  }
  return found.sort((a, b) => b.score - a.score).slice(0, 50).map((f) => f.pair);
}

/** For every name the one in the other list that it looks like most, best pairs first. For a person to decide. */
export function nearest(names: string[], list: string[], skip: (name: string, other: string) => boolean = () => false, least = 0.72): [string, string][] {
  const other = list.map((n) => ({ name: n, ...read(n) }));
  // Only names that share enough letter pairs can be alike, so those are found first. The list can be thousands long.
  const having = new Map<string, number[]>();
  other.forEach((o, i) => { for (const p of o.pairs.keys()) { const at = having.get(p); if (at) at.push(i); else having.set(p, [i]); } });
  return names
    .map((name) => {
      const me = read(name);
      const shared = new Map<number, number>();
      for (const p of me.pairs.keys()) for (const i of having.get(p) ?? []) shared.set(i, (shared.get(i) ?? 0) + 1);
      let best: { to: string; score: number } | null = null;
      for (const [i, n] of shared) {
        const o = other[i]!;
        // Two names that are alike share at least a third of the pairs of the shorter one.
        if (n * 3 < Math.min(me.pairs.size, o.pairs.size)) continue;
        const score = alike(me, o);
        if (score >= least && score > (best?.score ?? 0) && !skip(name, o.name)) best = { to: o.name, score };
      }
      return { name, best };
    })
    .filter((x): x is { name: string; best: { to: string; score: number } } => x.best !== null)
    .sort((a, b) => b.best.score - a.best.score)
    .slice(0, 100)
    .map((x) => [x.name, x.best.to]);
}

const RUDE = /\b(f+u+c+k\w*|s+h+i+t+\w*|c+u+n+t+\w*|bitch\w*|asshole\w*|n[i1]gg\w*|fag+(ot)?s?|whore\w*|slut\w*|retard\w*|rapist\w*|p[a]?edo\w*|nazi\w*)\b/i;
/** Null when a typed name can go to the staff, otherwise what is wrong with it. */
export function nameProblem(name: string): string | null {
  const n = name.trim();
  if (nameKey(n).length < 2) return "Write the name as people know it.";
  if (n.length > 80) return "Keep the name under 80 characters.";
  if (/https?:|www\.|\b[\w-]+\.(com|net|org|biz|info|co|shop|xyz)\b/i.test(n)) return "Write the name only, without a web address.";
  if ((n.match(/\d/g) ?? []).length >= 7) return "Write the name only, without a phone number.";
  if (/@/.test(n)) return "Write the name only, without a mail address.";
  if (RUDE.test(n)) return "Please write the name without rude words.";
  return null;
}
