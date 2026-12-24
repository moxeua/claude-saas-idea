import type { MetadataRoute } from "next";
import { env } from "@/server/env";
import { GUIDES } from "./(site)/guides/list";

export const dynamic = "force-dynamic";

const PAGES = ["/", "/sample", "/sample/winners", "/sample/count", "/sample/bad-year", "/how-the-count-works", "/sell", "/pricing", "/compare", "/tools", "/tools/check-a-ballot", "/tools/categories", "/tools/rules", "/tools/poster", "/guides", ...GUIDES.map((g) => `/guides/${g.slug}`), "/about", "/security", "/support", "/privacy", "/terms", "/dpa"];

export default function sitemap(): MetadataRoute.Sitemap {
  return PAGES.map((p) => ({ url: `${env().APP_URL}${p === "/" ? "" : p}` }));
}
