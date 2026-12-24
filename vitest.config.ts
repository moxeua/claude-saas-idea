import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

const at = (path: string) => fileURLToPath(new URL(path, import.meta.url));

export default defineConfig({
  resolve: { alias: { "@": at("./src"), "server-only": at("./tests/empty.ts") } },
  test: {
    testTimeout: 30_000,
    hookTimeout: 60_000,
    // Every test file gets its own empty Postgres in memory, with the real migrations.
    env: { LOCAL_DATABASE_DIR: "memory", APP_URL: "http://localhost:3000", ADMIN_EMAILS: "admin@fairest.test", TRUSTED_PROXIES: "1", TRUST_PLACE_HEADERS: "1" },
    projects: [
      { extends: true, test: { name: "unit", include: ["tests/unit/**/*.test.ts"] } },
      { extends: true, test: { name: "server", include: ["tests/server/**/*.test.ts"], setupFiles: ["tests/setup.ts"] } },
    ],
  },
});
