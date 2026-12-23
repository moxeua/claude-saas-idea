import { closeDatabase, runMigrations } from "../src/server/db/client";

if (!process.env.DATABASE_URL) throw new Error("Set DATABASE_URL to the database that should be updated. The built-in development database updates itself.");
const applied = await runMigrations();
console.log(applied.length ? `Applied: ${applied.join(", ")}` : "The database is up to date.");
await closeDatabase();
