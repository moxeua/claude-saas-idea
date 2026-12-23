/** Business names as people type them: "Joe's Pizza", "Joes Pizza LLC" and "JOE’S PIZZA" are one place. */

const FILLER = /\b(the|and|inc|llc|ltd|co|corp|company|pllc|pc|dds|md|dvm|restaurant|of)\b/g;

/** Two names with the same key are the same name. */
export function nameKey(name: string): string {
  const plain = name.normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/&/g, " and ").replace(/['’`.]/g, "").replace(/[^\p{L}\p{N}]+/gu, " ").trim();
  const short = plain.replace(FILLER, " ").replace(/\s+/g, " ").trim();
  return (short || plain).replace(/ /g, "");
}

const pairs = (s: string) => { const m = new Map<string, number>(); for (let i = 0; i < s.length - 1; i++) { const p = s.slice(i, i + 2); m.set(p, (m.get(p) ?? 0) + 1); } return m; };
/** 0 to 1: how many letter pairs two names share. */
export function likeness(a: string, b: string): number {
  const x = nameKey(a);
  const y = nameKey(b);
  if (!x || !y) return 0;
  if (x === y) return 1;
  // "Joe's" for "Joe's Pizza Kitchen".
  const [short, long] = x.length < y.length ? [x, y] : [y, x];
  const starts = short.length >= 4 && long.startsWith(short) ? 0.82 : 0;
  const p = pairs(x);
  const q = pairs(y);
  let both = 0;
  for (const [k, n] of p) both += Math.min(n, q.get(k) ?? 0);
  return Math.max(starts, (2 * both) / Math.max(1, x.length + y.length - 2));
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
  for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) {
    const score = likeness(list[i]!.name, list[j]!.name);
    if (score >= least) found.push({ pair: [list[i]!, list[j]!], score });
  }
  return found.sort((a, b) => b.score - a.score).slice(0, 50).map((f) => f.pair);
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
