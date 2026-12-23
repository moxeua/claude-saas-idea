/** What an ad click leaves in the address, and how it is remembered. */
export const CLICK_IDS = {
  gclid: "google", gbraid: "google", wbraid: "google", fbclid: "meta", msclkid: "microsoft", ttclid: "tiktok",
  li_fat_id: "linkedin", rdt_cid: "reddit", epik: "pinterest", twclid: "x", ScCid: "snapchat",
} as const;
export type ClickId = keyof typeof CLICK_IDS;
const UTM = ["utm_source", "utm_medium", "utm_campaign", "utm_term", "utm_content"] as const;

/** One arrival on the website. Short names, because this lives in a cookie. */
export type Touch = { t: number; p: string; r?: string; u?: Record<string, string>; c?: ClickId };
export type Memory = {
  /** The latest click for each kind of click id: [id, when]. */
  k: Partial<Record<ClickId, [string, number]>>;
  /** First and latest arrival that did not come from typing the address. */
  f?: Touch; l?: Touch;
};

const cut = (text: string, at: number) => text.slice(0, at);
const site = (host: string) => host.replace(/^www\./, "");

/** Reads one page view. Returns null when it says nothing new about where the visitor came from. */
export function readArrival(address: string, referrer: string, now: number): { touch: Touch; ids: Memory["k"] } | null {
  const url = new URL(address);
  const ids: Memory["k"] = {};
  let first: ClickId | undefined;
  for (const name of Object.keys(CLICK_IDS) as ClickId[]) {
    const value = url.searchParams.get(name);
    if (value && /^[\w.~-]{6,600}$/.test(value)) { ids[name] = [value, now]; first ??= name; }
  }
  const u: Record<string, string> = {};
  for (const name of UTM) {
    const value = url.searchParams.get(name);
    if (value) u[name.slice(4)] = cut(value, 120);
  }
  let r: string | undefined;
  try { r = referrer ? site(new URL(referrer).hostname) : undefined; } catch { /* a broken referrer says nothing */ }
  if (r === site(url.hostname)) r = undefined;
  if (!first && !Object.keys(u).length && !r) return null;
  return { ids, touch: { t: now, p: cut(url.pathname, 120), ...(r && { r }), ...(Object.keys(u).length && { u }), ...(first && { c: first }) } };
}

const KEEP = 90 * 86_400_000;

export function remember(memory: Memory, arrival: { touch: Touch; ids: Memory["k"] } | null, now: number): Memory {
  const k = Object.fromEntries(Object.entries({ ...memory.k, ...arrival?.ids }).filter(([, v]) => now - v[1] < KEEP)) as Memory["k"];
  const first = memory.f && now - memory.f.t < KEEP ? memory.f : undefined;
  const last = arrival?.touch ?? (memory.l && now - memory.l.t < KEEP ? memory.l : undefined);
  return { k, ...((first ?? last) && { f: first ?? last }), ...(last && { l: last }) };
}
