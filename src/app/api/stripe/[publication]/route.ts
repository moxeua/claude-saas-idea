import { report } from "@/server/errors";
import { stripeWebhook } from "@/server/services/selling";

/** A publisher's own Stripe account tells us that a shop paid. Another answer than 2xx makes Stripe send it again. */
export async function POST(request: Request, { params }: { params: Promise<{ publication: string }> }) {
  const body = await request.text();
  if (body.length > 1_000_000) return new Response(null, { status: 413 });
  try {
    const { status, outcome } = await stripeWebhook((await params).publication, body, request.headers.get("stripe-signature"));
    return Response.json({ outcome }, { status });
  } catch (e) {
    await report(e, "stripe webhook");
    return new Response(null, { status: 500 });
  }
}
