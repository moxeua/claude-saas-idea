import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { PLACE } from "@/components/ballot/winners";
import { Poster } from "@/components/shop/poster";
import { PrintButton } from "@/components/shop/forms";
import { ownStyle } from "@/lib/colour";
import { longDate } from "@/lib/dates";
import { env } from "@/server/env";
import { shopByToken } from "@/server/services/selling";

export const metadata: Metadata = { title: "Poster", robots: { index: false, follow: false } };

export default async function PosterPage({ params, searchParams }: { params: Promise<{ token: string }>; searchParams: Promise<{ n?: string }> }) {
  const { token } = await params;
  const page = await shopByToken(token);
  const { n } = await searchParams;
  const e = page?.entries.find((x) => x.id === n) ?? page?.entries[0];
  if (!page?.shop.acceptedAt || !e) notFound();
  const { publication: p, ballot, phase } = page;
  const place = e.place as 1 | 2 | 3 | null;
  return (
    <main id="main" style={ownStyle(p.color)}>
      <div className="no-print mx-auto flex max-w-3xl flex-wrap items-center gap-4 px-4 py-5"><Link className="link mr-auto" href={`/shop/${token}`}>Back to your page</Link><span className="text-sm text-muted">Fits Letter and A4.</span><PrintButton token={token} /></div>
      <Poster url={`${env().APP_URL}/${p.slug}/${ballot.slug}/n/${e.id}`} name={e.name} category={e.category} ballot={ballot.title} paper={p.name} head={place ? `${PLACE[place]} place` : phase === "nominate" ? "Nominate us" : "Vote for us"} foot={place ? "Thank you for your votes" : ballot.voteUntil && phase === "vote" ? `Voting closes on ${longDate(ballot.voteUntil, p.timezone)}` : "Scan to see the ballot"} />
    </main>
  );
}
