import "server-only";
import { and, eq, sql } from "drizzle-orm";
import { headers } from "next/headers";
import { createHmac } from "node:crypto";
import { isIPv6 } from "node:net";
import { database } from "./db/client";
import { rateLimits } from "./db/schema";
import { env } from "./env";

export class TooMany extends Error {
  constructor(
    public readonly retrySeconds: number,
    public readonly count: number,
  ) {
    super("Too many attempts. Wait a few minutes and try again.");
  }
}

/** Keys hold addresses of people and networks. Without our secret nobody can guess them back from a copy of the table. */
const sealed = (key: string) => createHmac("sha256", `limits:${env().DATA_KEY ?? "dev"}`).update(key).digest("base64url");
const windowOf = (seconds: number, now: Date) => new Date(Math.floor(now.getTime() / 1000 / seconds) * seconds * 1000);

/** Fixed-window counter in the database, so it holds across servers. Returns the count with this one. */
export async function limit(key: string, max: number, seconds: number, now = new Date()): Promise<number> {
  const windowStart = windowOf(seconds, now);
  const db = await database();
  const [row] = await db
    .insert(rateLimits)
    .values({ key: sealed(key), windowStart, count: 1 })
    .onConflictDoUpdate({ target: [rateLimits.key, rateLimits.windowStart], set: { count: sql`${rateLimits.count} + 1` } })
    .returning({ count: rateLimits.count });
  if (row!.count > max) throw new TooMany(Math.ceil((windowStart.getTime() + seconds * 1000 - now.getTime()) / 1000), row!.count);
  return row!.count;
}
/** Takes one off again, for limits that count failures only. Counting first and giving back keeps parallel tries within the limit. */
export async function giveBack(key: string, seconds: number, now = new Date()): Promise<void> {
  await (await database()).update(rateLimits).set({ count: sql`greatest(${rateLimits.count} - 1, 0)` }).where(and(eq(rateLimits.key, sealed(key)), eq(rateLimits.windowStart, windowOf(seconds, now))));
}

/** The caller's address, read from the end of x-forwarded-for that our own proxies wrote. */
export async function clientIp(): Promise<string> {
  const h = await headers();
  const chain = (h.get("x-forwarded-for") ?? "").split(",").map((x) => x.trim()).filter(Boolean);
  const { TRUSTED_PROXIES } = env();
  const ip = (TRUSTED_PROXIES > 0 ? chain[chain.length - TRUSTED_PROXIES] : undefined) ?? "local";
  // Some servers write an IPv4 address in the IPv6 way.
  return /^::ffff:(\d{1,3}(?:\.\d{1,3}){3})$/i.exec(ip)?.[1] ?? ip;
}
/** One home or office. With IPv6 that is a whole block, because every device picks new addresses from it all day. */
export const household = (ip: string) => (isIPv6(ip) ? expand(ip).slice(0, 4).map((x) => x.toLowerCase().replace(/^0+(?=.)/, "")).join(":") : ip);
function expand(ip: string): string[] {
  const [head = "", tail = ""] = ip.split("%")[0]!.split("::");
  const a = head ? head.split(":") : [];
  const b = tail ? tail.split(":") : [];
  return ip.includes("::") ? [...a, ...Array<string>(Math.max(0, 8 - a.length - b.length)).fill("0"), ...b] : a;
}
/** The bigger block a home gets its own from. One customer of a data center can hold thousands of homes. Null for the older kind of address. */
export const neighbourhood = (home: string) => (home.includes(":") ? home.split(":").slice(0, 3).join(":") : null);
/** Who is asking, for limits. */
export const caller = async () => household(await clientIp());
