import type { MetadataRoute } from "next";
import { env } from "@/server/env";

export const dynamic = "force-dynamic";

/** Private pages say "noindex" themselves. A client link must not be named here either. */
export default function robots(): MetadataRoute.Robots {
  return { rules: { userAgent: "*", allow: "/", disallow: ["/app", "/admin", "/api/"] }, sitemap: `${env().APP_URL}/sitemap.xml` };
}
