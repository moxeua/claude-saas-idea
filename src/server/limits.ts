import "server-only";
import { sql } from "drizzle-orm";
import { headers } from "next/headers";
import { createHash } from "node:crypto";
import { database } from "./db/client";
import { rateLimits } from "./db/schema";
import { env } from "./env";

export class TooMany extends Error {
  constructor(public readonly retrySeconds: number) {
    super("Too many attempts. Wait a few minutes and try again.");
  }
}

/** Fixed-window counter in the database, so it holds across servers. */
export async function limit(key: string, max: number, seconds: number, now = new Date()): Promise<void> {
  const windowStart = new Date(Math.floor(now.getTime() / 1000 / seconds) * seconds * 1000);
  const db = await database();
  const [row] = await db
    .insert(rateLimits)
    .values({ key: createHash("sha256").update(key).digest("base64url"), windowStart, count: 1 })
    .onConflictDoUpdate({ target: [rateLimits.key, rateLimits.windowStart], set: { count: sql`${rateLimits.count} + 1` } })
    .returning({ count: rateLimits.count });
  if (row && row.count > max) throw new TooMany(Math.ceil((windowStart.getTime() + seconds * 1000 - now.getTime()) / 1000));
}

/** The caller's address, read from the end of x-forwarded-for that our own proxies wrote. */
export async function clientIp(): Promise<string> {
  const h = await headers();
  const chain = (h.get("x-forwarded-for") ?? "").split(",").map((x) => x.trim()).filter(Boolean);
  const { TRUSTED_PROXIES } = env();
  return (TRUSTED_PROXIES > 0 ? chain[chain.length - TRUSTED_PROXIES] : undefined) ?? "local";
}
