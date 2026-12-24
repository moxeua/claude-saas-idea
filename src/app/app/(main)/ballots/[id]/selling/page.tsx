import type { Metadata } from "next";
import Link from "next/link";
import { Offers, Orders, Shops } from "@/components/desk/selling";
import { DownloadLink, LinkButton, Notice } from "@/components/ui";
import { anyBallot } from "@/server/desk";
import { billingConnected } from "@/server/paddle";
import { orderLines, shopLines } from "@/server/lines";
import { listOffers, OFFER_KINDS } from "@/server/services/selling";

export const metadata: Metadata = { title: "Selling" };
const CURRENCY: Record<string, string> = { US: "USD", CA: "CAD", GB: "GBP", AU: "AUD", NZ: "NZD" };

export default async function SellingPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { c, publication: p, phase } = await anyBallot(id);
  const [offers, orders, shops] = await Promise.all([listOffers(c.workspace.id, id), orderLines(c.workspace.id, id), shopLines(c.workspace.id, id)]);
  const selling = c.plan.plan.selling;
  return (
    <>
      <section>
        <h2 className="text-xl">What businesses can buy from you</h2>
        <p className="mt-1 mb-5 max-w-prose text-muted">Businesses order on their own page. They pay you, not us. Whatever they buy says &ldquo;Paid&rdquo; next to it, and buying does not move a single vote.</p>
        {selling ? <Offers id={id} offers={offers} kinds={OFFER_KINDS} currency={offers[0]?.currency ?? CURRENCY[p.country] ?? "USD"} />
          : <Notice title="Selling comes with the Town plan" action={<LinkButton size="sm" href="/app/settings/billing">See plans</LinkButton>}>{billingConnected() ? `Four bigger entries at $120 pay for a year of it.` : "Paid plans are not on sale yet. Write to us if you want to sell on this ballot."} Businesses can already ask for their page on the Free plan.</Notice>}
        {selling && c.role !== "seller" && <p className="mt-6 text-sm text-muted">Do you use Stripe payment links? Then orders can switch themselves to paid: <Link className="link" href="/app/settings">Papers, Stripe</Link>.</p>}
      </section>
      <section>
        <div className="mb-3 flex flex-wrap items-center justify-between gap-3"><h2 className="text-xl">Orders</h2>{orders.length > 0 && <DownloadLink href={`/app/export/${id}/orders`}>Spreadsheet</DownloadLink>}</div>
        <Orders rows={orders} />
      </section>
      <section>
        <div className="mb-3 flex flex-wrap items-center justify-between gap-3"><h2 className="text-xl">Businesses</h2>{shops.length > 0 && <DownloadLink href={`/app/export/${id}/shops`}>Spreadsheet</DownloadLink>}</div>
        {phase === "draft" && !shops.length ? <p className="border-t border-line py-4 text-muted">Businesses can ask for their page once the ballot is public.</p> : <Shops rows={shops} />}
      </section>
    </>
  );
}
