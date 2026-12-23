import "server-only";
import { and, eq, isNull, lt, or } from "drizzle-orm";
import { entitlement } from "@/lib/plans";
import { sha256, Vault } from "./crypto";
import { database } from "./db/client";
import { apiKeys, workspaces } from "./db/schema";
import { failure, Problem } from "./errors";
import { limit, TooMany } from "./limits";
import type { Actor } from "./services/workspaces";

const STATUS: Record<string, number> = { invalid: 400, not_found: 404, forbidden: 403, limit: 402, conflict: 409, rate: 429, server: 500 };
const MAX_BODY = 4 * 1024 * 1024;

class NoKey extends Error {}

async function actorFor(request: Request): Promise<Actor> {
  const key = /^Bearer (pm_[\w-]{20,60})$/.exec(request.headers.get("authorization") ?? "")?.[1];
  if (!key) throw new NoKey();
  const db = await database();
  const [row] = await db.select({ id: apiKeys.id, name: apiKeys.name, workspace: workspaces }).from(apiKeys).innerJoin(workspaces, eq(workspaces.id, apiKeys.workspaceId)).where(and(eq(apiKeys.keyHash, sha256(key)), isNull(apiKeys.revokedAt)));
  if (!row) throw new NoKey();
  if (row.workspace.suspendedAt) throw new Problem("This workspace is suspended. Write to support.", "forbidden");
  if (!entitlement(row.workspace).plan.api) throw new Problem("The API is part of the Team and Network plans.", "forbidden");
  await limit(`api:${row.id}`, 120, 60);
  await db.update(apiKeys).set({ lastUsedAt: new Date() }).where(and(eq(apiKeys.id, row.id), or(isNull(apiKeys.lastUsedAt), lt(apiKeys.lastUsedAt, new Date(Date.now() - 300_000)))));
  return { workspaceId: row.workspace.id, vault: new Vault(row.workspace.id, row.workspace.dataKey), userId: null, name: `API key ${row.name}` };
}

const reply = (body: unknown, status = 200, headers: Record<string, string> = {}) => Response.json(body, { status, headers: { "cache-control": "no-store", ...headers } });

/** Checks the key, runs the handler and turns every problem into JSON. */
export async function api(request: Request, run: (actor: Actor) => Promise<unknown>): Promise<Response> {
  try {
    return reply(await run(await actorFor(request)));
  } catch (e) {
    if (e instanceof NoKey) return reply({ error: { code: "unauthorized", message: "Send a valid API key: Authorization: Bearer pm_..." } }, 401, { "www-authenticate": "Bearer" });
    const f = failure(e);
    return reply({ error: { code: f.code, message: f.error } }, STATUS[f.code] ?? 500, e instanceof TooMany ? { "retry-after": String(e.retrySeconds) } : {});
  }
}

export async function readJson(request: Request): Promise<unknown> {
  const text = await request.text();
  if (text.length > MAX_BODY) throw new Problem("The request is larger than 4 MB. Send fewer leads at a time.");
  try {
    return JSON.parse(text);
  } catch {
    throw new Problem("The body is not valid JSON.");
  }
}
