/** Carries categories from a free tool into the first ballot. They wait in the browser and reach us only when the ballot is created. */
export interface BroughtGroup { name: string; categories: { name: string; nominees: { name: string }[] }[] }
export interface Brought { from: string; at: number; tree: BroughtGroup[]; /** Known when we prepared the list for one paper. */ paper?: { name: string; place: string; title: string } }

const KEY = "fairest:brought";
const WEEK = 7 * 86_400_000;

export function bring(from: string, tree: BroughtGroup[], paper?: Brought["paper"]) {
  try { localStorage.setItem(KEY, JSON.stringify({ from, at: Date.now(), tree, paper } satisfies Brought)); } catch { /* A full or closed store only costs the shortcut. */ }
}
export function readBrought(now = Date.now()): Brought | null {
  try {
    const b = JSON.parse(localStorage.getItem(KEY) ?? "null") as Brought | null;
    return b && Array.isArray(b.tree) && b.tree.length > 0 && now - b.at < WEEK ? b : null;
  } catch { return null; }
}
export function bringNothing() {
  try { localStorage.removeItem(KEY); } catch { /* see above */ }
}
