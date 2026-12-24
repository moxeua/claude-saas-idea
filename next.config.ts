import type { NextConfig } from "next";

const config: NextConfig = {
  poweredByHeader: false,
  output: process.env.BUILD_STANDALONE ? "standalone" : undefined,
  // Read from disk at run time, so the build has to carry them along.
  outputFileTracingIncludes: { "/**": ["./migrations/*.sql", "./public/data/disposable-domains.txt", "./node_modules/@fontsource/hepta-slab/files/hepta-slab-latin-800-normal.woff", "./node_modules/@fontsource/public-sans/files/public-sans-latin-600-normal.woff"] },
  serverExternalPackages: ["@electric-sql/pglite", "postgres"],
  experimental: { serverActions: { bodySizeLimit: "4mb" } },
  headers: async () => [{ source: "/data/:path*", headers: [{ key: "Cache-Control", value: "public, max-age=86400" }] }],
};
export default config;
