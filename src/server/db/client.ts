import "server-only";
import { AsyncLocalStorage } from "node:async_hooks";
import { mkdirSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { sql } from "drizzle-orm";
import type { PgDatabase, PgQueryResultHKT } from "drizzle-orm/pg-core";
import { env } from "../env";
import * as schema from "./schema";

export type Database = PgDatabase<PgQueryResultHKT, typeof schema>;
export type Tx = Parameters<Parameters<Database["transaction"]>[0]>[0];

interface Handle {
  db: Database;
  /** Runs plain SQL inside one transaction. The files may hold several statements. */
  raw: <T>(run: (exec: (statements: string) => Promise<Record<string, unknown>[]>) => Promise<T>) => Promise<T>;
  close: () => Promise<void>;
}

/** Set while a transaction is open. A second connection asked for inside one can wait for itself forever. */
const inside = new AsyncLocalStorage<boolean>();
const store = globalThis as unknown as { __fairestDb?: Promise<Handle> };

async function open(): Promise<Handle> {
  const { DATABASE_URL, LOCAL_DATABASE_DIR } = env();
  if (DATABASE_URL) {
    const [{ default: postgres }, { drizzle }] = await Promise.all([import("postgres"), import("drizzle-orm/postgres-js")]);
    // prepare:false keeps this working behind a transaction pooler such as PgBouncer.
    const client = postgres(DATABASE_URL, { max: 10, prepare: false, idle_timeout: 20, onnotice: () => {} });
    const db = drizzle(client, { schema }) as unknown as Database;
    // Drizzle passes times through untouched, so a Date inside a hand-written sql`` would stop the query on a real server.
    for (const type of ["1184", "1114", "1082"]) client.options.serializers[type as unknown as number] = (v: unknown) => (v instanceof Date ? v.toISOString() : v);
    return { db, raw: async (run) => (await client.begin((tx) => run((s) => tx.unsafe(s) as unknown as Promise<Record<string, unknown>[]>))) as never, close: () => client.end() };
  }
  const [{ PGlite }, { drizzle }] = await Promise.all([import("@electric-sql/pglite"), import("drizzle-orm/pglite")]);
  const memory = LOCAL_DATABASE_DIR === "memory";
  if (!memory) mkdirSync(LOCAL_DATABASE_DIR, { recursive: true });
  const client = memory ? new PGlite() : new PGlite(LOCAL_DATABASE_DIR);
  await client.waitReady;
  const handle: Handle = { db: drizzle(client, { schema }) as unknown as Database, raw: (run) => client.transaction((tx) => run(async (s) => ((await tx.exec(s)).at(-1)?.rows ?? []) as Record<string, unknown>[])), close: () => client.close() };
  // The built-in database belongs to this one process, so it can migrate itself.
  await migrate(handle);
  return handle;
}

function handle(): Promise<Handle> {
  store.__fairestDb ??= open().catch((e) => {
    store.__fairestDb = undefined;
    throw e;
  });
  return store.__fairestDb;
}

/** For tables that are not tied to one workspace. Use withWorkspace for customer data. */
export async function database(): Promise<Database> {
  if (inside.getStore() && process.env.NODE_ENV !== "production") throw new Error("database() was called inside a transaction. Use the transaction, or do it before or after.");
  return (await handle()).db;
}

export async function closeDatabase() {
  const open = store.__fairestDb;
  store.__fairestDb = undefined;
  if (open) await (await open).close();
}

/**
 * Runs queries as a role that can only see one workspace. Postgres enforces it,
 * so a forgotten "where" returns nothing instead of someone else's voters.
 */
export async function withWorkspace<T>(workspaceId: string, run: (tx: Tx) => Promise<T>): Promise<T> {
  if (!/^[0-9a-f-]{36}$/i.test(workspaceId)) throw new Error("Not a workspace id");
  const db = await database();
  return inside.run(true, () => db.transaction(async (tx) => {
    await tx.execute(sql`select set_config('app.workspace_id', ${workspaceId}, true)`);
    await tx.execute(sql`set local role fairest_app`);
    return run(tx);
  }));
}

/** Applies the missing files in one transaction. A second process that starts at the same time waits, then finds nothing to do. */
async function migrate(h: Handle): Promise<string[]> {
  const dir = join(process.cwd(), "migrations");
  return h.raw(async (exec) => {
    await exec("select pg_advisory_xact_lock(726700)");
    await exec("create table if not exists schema_migrations (name text primary key, applied_at timestamptz not null default now())");
    const done = new Set((await exec("select name from schema_migrations")).map((r) => r.name));
    const applied: string[] = [];
    for (const file of readdirSync(dir).filter((f) => /^[\w-]+\.sql$/.test(f) && !done.has(f)).sort()) {
      await exec(readFileSync(join(dir, file), "utf8"));
      await exec(`insert into schema_migrations (name) values ('${file}')`);
      applied.push(file);
    }
    return applied;
  });
}
export async function runMigrations(): Promise<string[]> {
  return migrate(await handle());
}
