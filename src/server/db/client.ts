import "server-only";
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
  exec: (statements: string) => Promise<unknown>;
  close: () => Promise<void>;
}

const store = globalThis as unknown as { __passmusterDb?: Promise<Handle> };

async function open(): Promise<Handle> {
  const { DATABASE_URL, LOCAL_DATABASE_DIR } = env();
  if (DATABASE_URL) {
    const [{ default: postgres }, { drizzle }] = await Promise.all([import("postgres"), import("drizzle-orm/postgres-js")]);
    // prepare:false keeps this working behind a transaction pooler such as PgBouncer.
    const client = postgres(DATABASE_URL, { max: 10, prepare: false, idle_timeout: 20, onnotice: () => {} });
    return { db: drizzle(client, { schema }) as unknown as Database, exec: (s) => client.unsafe(s), close: () => client.end() };
  }
  const [{ PGlite }, { drizzle }] = await Promise.all([import("@electric-sql/pglite"), import("drizzle-orm/pglite")]);
  const memory = LOCAL_DATABASE_DIR === "memory";
  if (!memory) mkdirSync(LOCAL_DATABASE_DIR, { recursive: true });
  const client = memory ? new PGlite() : new PGlite(LOCAL_DATABASE_DIR);
  await client.waitReady;
  const handle: Handle = { db: drizzle(client, { schema }) as unknown as Database, exec: (s) => client.exec(s), close: () => client.close() };
  // The built-in database belongs to this one process, so it can migrate itself.
  await migrate(handle);
  return handle;
}

function handle(): Promise<Handle> {
  store.__passmusterDb ??= open().catch((e) => {
    store.__passmusterDb = undefined;
    throw e;
  });
  return store.__passmusterDb;
}

/** For tables that are not tied to one workspace. Use withWorkspace for customer data. */
export async function database(): Promise<Database> {
  return (await handle()).db;
}

export async function closeDatabase() {
  const open = store.__passmusterDb;
  store.__passmusterDb = undefined;
  if (open) await (await open).close();
}

/**
 * Runs queries as a role that can only see one workspace. Postgres enforces it,
 * so a forgotten "where" returns nothing instead of someone else's leads.
 */
export async function withWorkspace<T>(workspaceId: string, run: (tx: Tx) => Promise<T>): Promise<T> {
  if (!/^[0-9a-f-]{36}$/i.test(workspaceId)) throw new Error("Not a workspace id");
  const db = await database();
  return db.transaction(async (tx) => {
    await tx.execute(sql`select set_config('app.workspace_id', ${workspaceId}, true)`);
    await tx.execute(sql`set local role passmuster_app`);
    return run(tx);
  });
}

async function migrate(h: Handle): Promise<string[]> {
  await h.exec("create table if not exists schema_migrations (name text primary key, applied_at timestamptz not null default now())");
  const done = new Set((await h.db.select({ name: sql<string>`name` }).from(sql`schema_migrations`)).map((r) => r.name));
  const dir = join(process.cwd(), "migrations");
  const applied: string[] = [];
  for (const file of readdirSync(dir).filter((f) => f.endsWith(".sql")).sort()) {
    if (done.has(file)) continue;
    await h.exec(`begin;\n${readFileSync(join(dir, file), "utf8")}\ninsert into schema_migrations (name) values ('${file.replace(/'/g, "")}');\ncommit;`);
    applied.push(file);
  }
  return applied;
}
export async function runMigrations(): Promise<string[]> {
  return migrate(await handle());
}
