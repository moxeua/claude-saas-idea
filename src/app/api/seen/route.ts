import { z } from "zod";
import { headers } from "next/headers";
import { track, visitorCode } from "@/server/events";
import { clientIp, limit, TooMany } from "@/server/limits";

const body = z.object({
  name: z.enum(["page_viewed", "tool_started", "tool_completed"]),
  // Links with a secret in them never reach the counter.
  path: z.string().max(100).regex(/^\/(?!d\/|invite|verify|reset|app|admin)[a-z0-9/-]*$/),
  props: z.record(z.string().max(30), z.union([z.string().max(40), z.number()])).refine((p) => Object.keys(p).length <= 6),
});
const BOTS = /bot|crawl|spider|preview|headless|lighthouse/i;

export async function POST(request: Request) {
  try {
    if (BOTS.test((await headers()).get("user-agent") ?? "bot")) return new Response(null, { status: 204 });
    await limit(`seen:${await clientIp()}`, 120, 600);
    const text = await request.text();
    if (text.length > 1000) return new Response(null, { status: 413 });
    const d = body.parse(JSON.parse(text));
    await track(d.name, { visitor: await visitorCode(), path: d.path }, d.props);
    return new Response(null, { status: 204 });
  } catch (e) {
    return new Response(null, { status: e instanceof TooMany ? 429 : 400 });
  }
}
