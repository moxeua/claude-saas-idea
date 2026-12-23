import { env } from "@/server/env";

export const dynamic = "force-dynamic";

export function GET() {
  const { SUPPORT_EMAIL, APP_URL } = env();
  const expires = new Date(Date.now() + 180 * 86_400_000).toISOString();
  return new Response(`Contact: ${SUPPORT_EMAIL ? `mailto:${SUPPORT_EMAIL}` : `${APP_URL}/support`}\nExpires: ${expires}\nPolicy: ${APP_URL}/security\nPreferred-Languages: en\n`, { headers: { "content-type": "text/plain; charset=utf-8" } });
}
