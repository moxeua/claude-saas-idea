import type { MetadataRoute } from "next";
import { GUIDES } from "./(site)/guides/list";
import { env } from "@/server/env";

export const dynamic = "force-dynamic";

export default function sitemap(): MetadataRoute.Sitemap {
  const pages = ["/", "/backtest", "/check", "/tools/job-title-level", "/pricing", "/compare", "/guides", ...GUIDES.map((g) => `/guides/${g.slug}`), "/docs/api", "/security", "/support", "/privacy", "/terms", "/dpa", "/signup"];
  return pages.map((p) => ({ url: `${env().APP_URL}${p === "/" ? "" : p}` }));
}
