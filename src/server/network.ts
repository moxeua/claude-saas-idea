import "server-only";
import { readFileSync } from "node:fs";
import { isIPv4, isIPv6 } from "node:net";
import { join } from "node:path";
import { eq } from "drizzle-orm";
import { headers } from "next/headers";
import { database } from "./db/client";
import { facts } from "./db/schema";
import { report } from "./errors";
import { clientIp } from "./limits";

// ---- Throwaway mail ----

let throwaway: Set<string> | undefined;
export function isThrowaway(domain: string): boolean {
  throwaway ??= new Set(readFileSync(join(process.cwd(), "public/data/disposable-domains.txt"), "utf8").split("\n"));
  const parts = domain.split(".");
  // mail.mailinator.com belongs to mailinator.com.
  return parts.some((_, i) => i < parts.length - 1 && throwaway!.has(parts.slice(i).join(".")));
}

// ---- Addresses of cloud hosts ----

export const four = (ip: string) => ip.split(".").reduce((n, part) => n * 256 + Number(part), 0);
type Range = [number, number];

/** Overlapping blocks become one, so a lookup is a single search. */
export function mergeBlocks(blocks: string[]): Range[] {
  const ranges = blocks
    .map((b): Range | null => {
      const [ip, bits] = b.split("/");
      if (!ip || !isIPv4(ip) || !bits) return null;
      const size = 2 ** (32 - Number(bits));
      const from = Math.floor(four(ip) / size) * size;
      return [from, from + size - 1];
    })
    .filter((r) => r !== null)
    .sort((a, b) => a[0] - b[0]);
  const merged: Range[] = [];
  for (const r of ranges) {
    const last = merged.at(-1);
    if (last && r[0] <= last[1] + 1) last[1] = Math.max(last[1], r[1]);
    else merged.push([...r]);
  }
  return merged;
}
export function inside(ip: string, ranges: Range[]): boolean {
  if (!isIPv4(ip)) return false;
  const n = four(ip);
  let lo = 0;
  let hi = ranges.length - 1;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    const r = ranges[mid]!;
    if (n < r[0]) hi = mid - 1;
    else if (n > r[1]) lo = mid + 1;
    else return true;
  }
  return false;
}

const SOURCES: { url: string; read: (body: string) => string[] }[] = [
  { url: "https://ip-ranges.amazonaws.com/ip-ranges.json", read: (b) => (JSON.parse(b) as { prefixes: { ip_prefix: string; service: string }[] }).prefixes.filter((p) => p.service === "EC2").map((p) => p.ip_prefix) },
  { url: "https://www.gstatic.com/ipranges/cloud.json", read: (b) => (JSON.parse(b) as { prefixes: { ipv4Prefix?: string }[] }).prefixes.flatMap((p) => p.ipv4Prefix ?? []) },
  { url: "https://docs.oracle.com/iaas/tools/public_ip_ranges.json", read: (b) => (JSON.parse(b) as { regions: { cidrs: { cidr: string }[] }[] }).regions.flatMap((r) => r.cidrs.map((c) => c.cidr)) },
  { url: "https://digitalocean.com/geofeed/google.csv", read: (b) => b.split("\n").map((l) => l.split(",")[0]!.trim()).filter((c) => c.includes("/") && !c.includes(":")) },
];
/** Each host publishes its own list. One that does not answer keeps the others. */
export async function refreshCloudRanges(get: (url: string) => Promise<string> = fetchText): Promise<number> {
  const lists = await Promise.all(SOURCES.map(async (s) => { try { return s.read(await get(s.url)); } catch (e) { await report(new Error(`Cloud ranges from ${new URL(s.url).host}: ${e instanceof Error ? e.message : e}`), "network"); return null; } }));
  const good = lists.filter((l) => l?.length);
  // With half of the lists missing, yesterday's are better.
  if (good.length < SOURCES.length / 2) return 0;
  const payload = mergeBlocks(good.flatMap((l) => l!));
  await (await database()).insert(facts).values({ key: "cloud", payload }).onConflictDoUpdate({ target: facts.key, set: { payload, updatedAt: new Date() } });
  cloud = undefined;
  return payload.length;
}
async function fetchText(url: string): Promise<string> {
  const res = await fetch(url, { signal: AbortSignal.timeout(20_000) });
  if (!res.ok) throw new Error(`answered ${res.status}`);
  return res.text();
}
export async function cloudRangesAge(): Promise<Date | null> {
  const [row] = await (await database()).select({ at: facts.updatedAt }).from(facts).where(eq(facts.key, "cloud"));
  return row?.at ?? null;
}
let cloud: { until: number; ranges: Range[] } | undefined;
async function cloudRanges(): Promise<Range[]> {
  if (cloud && cloud.until > Date.now()) return cloud.ranges;
  const [row] = await (await database()).select({ payload: facts.payload }).from(facts).where(eq(facts.key, "cloud"));
  cloud = { until: Date.now() + 3_600_000, ranges: (row?.payload as Range[] | undefined) ?? [] };
  return cloud.ranges;
}

// ---- Where a request comes from ----

export interface Origin {
  /** The address, or for IPv6 the household's block. Only ever stored as a one-way code. */
  address: string;
  country: string | null;
  region: string | null;
  zone: string | null;
  hosting: boolean;
}
export const household = (ip: string) => (isIPv6(ip) ? expand(ip).slice(0, 4).join(":") : ip);
function expand(ip: string): string[] {
  const [head = "", tail = ""] = ip.split("%")[0]!.split("::");
  const a = head ? head.split(":") : [];
  const b = tail ? tail.split(":") : [];
  return ip.includes("::") ? [...a, ...Array<string>(Math.max(0, 8 - a.length - b.length)).fill("0"), ...b] : a;
}
const clean = (v: string | null, shape: RegExp) => (v && shape.test(v) ? v : null);
export async function origin(): Promise<Origin> {
  const h = await headers();
  const ip = await clientIp();
  return {
    address: household(ip),
    country: clean(h.get("x-vercel-ip-country"), /^[A-Z]{2}$/),
    region: clean(h.get("x-vercel-ip-country-region"), /^[A-Z0-9]{1,3}$/),
    zone: clean(h.get("x-vercel-ip-timezone"), /^[\w+/-]{1,40}$/),
    hosting: inside(ip, await cloudRanges()),
  };
}
