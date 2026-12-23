import { env } from "@/server/env";
import { report } from "@/server/errors";
import { handleWebhook, signatureValid } from "@/server/services/billing";

/** Paddle's notifications. An answer other than 2xx makes Paddle send the event again. */
export async function POST(request: Request) {
  const { PADDLE_WEBHOOK_SECRET } = env();
  if (!PADDLE_WEBHOOK_SECRET) return new Response(null, { status: 404 });
  const body = await request.text();
  if (body.length > 1_000_000 || !signatureValid(request.headers.get("paddle-signature"), body, PADDLE_WEBHOOK_SECRET)) return new Response(null, { status: 401 });
  try {
    return Response.json(await handleWebhook(body));
  } catch (e) {
    await report(e, "paddle webhook");
    return new Response(null, { status: 500 });
  }
}
