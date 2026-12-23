import { closeDatabase, runMigrations } from "../src/server/db/client";

const applied = await runMigrations();
console.log(applied.length ? `Applied: ${applied.join(", ")}` : "The database is up to date.");
await closeDatabase();
