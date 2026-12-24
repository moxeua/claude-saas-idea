import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { PLACE } from "@/components/ballot/winners";
import { ConfirmShop, EntryForm, OrderForm, SponsorForm } from "@/components/shop/forms";
import { Mark } from "@/components/rosette";
import { CopyField } from "@/components/forms";
import { LinkButton, Notice, Tag } from "@/components/ui";
import { ownStyle } from "@/lib/colour";
import { moment } from "@/lib/dates";
import { money } from "@/lib/plans";
import { many } from "@/lib/words";
import { env } from "@/server/env";
import { listOffers, OFFER_KINDS, onSaleIn, shopByToken } from "@/server/services/selling";
import { loadPublic } from "@/server/services/public";
import { planOf } from "@/server/services/usage";

export const metadata: Metadata = { title: "Your page on the ballot", robots: { index: false, follow: false } };
const STATE = { reserved: ["gold", "Waiting for payment"], paid: ["blue", "Paid"], cancelled: ["grey", "Ran out"], late: ["red", "Paid late"] } as const;

export default async function ShopPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const page = await shopByToken(token);
  if (!page) notFound();
  const { shop, ballot, publication: p, phase } = page;
  const url = `${env().APP_URL}/${p.slug}/${ballot.slug}`;
  // Text, link and picture only show in a bigger entry. A paper that sells none does not ask for them.
  const { plan } = await planOf(shop.workspaceId);
  const selling = plan.selling;
  const offers = shop.acceptedAt ? (await listOffers(shop.workspaceId, ballot.id)).filter((o) => o.open && onSaleIn(o.kind, phase) && (o.kind !== "winner" || page.entries.some((e) => e.place))).map((o) => ({ ...o, left: o.places === null ? null : Math.max(0, o.places - o.taken) })) : [];
  const b = offers.some((o) => o.kind === "category") ? await loadPublic(p.slug, ballot.slug) : null;
  return (
    <div style={ownStyle(p.color)}>
      <main id="main" className="mx-auto max-w-4xl px-4 pt-10 sm:px-6">
        <p className="text-muted">{p.name}, <Link className="link" href={`/${p.slug}/${ballot.slug}`}>{ballot.title}</Link></p>
        <h1 className="mt-2 text-3xl sm:text-4xl">{shop.name}</h1>
        {!shop.confirmedAt ? (
          <div className="mt-8 max-w-prose border-t-[3px] border-own pt-5">
            <h2 className="text-xl">One press to confirm your address</h2>
            <p className="mt-2 mb-5 text-muted">After that {p.name} checks that this is your business. Then your poster and pictures are here.</p>
            <ConfirmShop token={token} />
          </div>
        ) : !shop.acceptedAt ? (
          <Notice className="mt-8" title="Your address is confirmed">{p.name} has a look now. You get a mail when your page is yours. This link stays the same, so keep it.</Notice>
        ) : (
          <>
            <Notice className="mt-6">This link is your key. Whoever has it can change your page, so do not post it.</Notice>
            {page.entries.map((e) => {
              const own = `${url}/n/${e.id}`;
              const pic = (shape: string) => `/api/picture/${p.slug}/${ballot.slug}?n=${e.id}&shape=${shape}&download=1`;
              return (
                <section key={e.id} className="mt-12 border-t-[3px] border-ink pt-5" aria-label={e.category}>
                  <h2 className="text-2xl">{e.category}{e.place && <Tag tone="blue" className="ml-3 align-middle font-sans">{PLACE[e.place as 1 | 2 | 3]} place</Tag>}{e.paid && <Tag tone="gold" className="ml-3 align-middle font-sans">Bigger entry</Tag>}</h2>
                  <p className="mt-1 text-muted">{many(e.views, "person", "people")} looked at your page{e.clicks > 0 && `, ${e.clicks} followed your link`}.</p>
                  <div className="mt-5 grid gap-x-10 gap-y-8 md:grid-cols-2">
                    <div className="grid content-start gap-5">
                      <div>
                        <h3 className="text-lg">{phase === "winners" ? "Tell people" : "Ask for votes"}</h3>
                        <p className="mt-1 mb-3 text-sm text-muted">Print the poster for your counter and post the pictures. The code on them opens your page.</p>
                        <div className="flex flex-wrap gap-2">
                          <LinkButton size="sm" look="own" href={`/shop/${token}/poster?n=${e.id}`}>Poster to print</LinkButton>
                          <a className="inline-flex min-h-9 items-center rounded border border-ink px-3 text-sm font-semibold hover:bg-ink hover:text-paper" href={pic("square")} download>Square picture</a>
                          <a className="inline-flex min-h-9 items-center rounded border border-ink px-3 text-sm font-semibold hover:bg-ink hover:text-paper" href={pic("story")} download>Story picture</a>
                        </div>
                      </div>
                      <CopyField label="Link to your page" value={own} />
                      {e.place && (
                        <div>
                          <h3 className="text-lg">Your badge</h3>
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img src={`/api/badge/${p.slug}/${ballot.slug}/${e.id}`} alt={`${PLACE[e.place as 1 | 2 | 3]} place, ${e.category}`} width={150} height={191} className="my-3" />
                          <p className="mb-2 text-sm text-muted">Paste this on your website. It links to the winners, so everyone can see that it is real.</p>
                          <CopyField label="Code for your website" value={`<a href="${url}/winners"><img src="${env().APP_URL}/api/badge/${p.slug}/${ballot.slug}/${e.id}" alt="${PLACE[e.place as 1 | 2 | 3]} place, ${e.category.replace(/"/g, "&quot;")}, ${ballot.title.replace(/"/g, "&quot;")}" width="180"></a>`} />
                        </div>
                      )}
                    </div>
                    {selling || e.paid ? <EntryForm token={token} entry={e} paper={p.name} /> : null}
                  </div>
                </section>
              );
            })}
            {offers.length > 0 && (
              <section className="mt-14 border-t-[3px] border-ink pt-5">
                <h2 className="text-2xl">{phase === "winners" ? "Celebrate it" : "Stand out on the ballot"}</h2>
                <p className="mt-1 max-w-prose text-muted">You buy this from {p.name}, not from us. {phase === "winners" ? "The count is finished, so it changes nothing about the result." : <>It says &ldquo;Paid&rdquo; next to it. It does not move your name or your votes.</>}</p>
                <ul className="mt-5 grid gap-6">
                  {offers.map((o) => {
                    const free = o.kind === "entry" ? page.entries.filter((e) => !e.paid) : o.kind === "winner" ? page.entries.filter((e) => e.place && !page.orders.some((x) => x.offerId === o.id && x.nomineeId === e.id && (x.status === "paid" || x.status === "reserved"))) : [];
                    return (
                      <li key={o.id} className="grid gap-x-10 gap-y-3 border-b border-line pb-6 md:grid-cols-2">
                        <div>
                          <h3 className="text-lg">{o.name} <span className="font-sans font-semibold">{money(o.priceCents, o.currency)}</span></h3>
                          <p className="mt-1">{o.about || OFFER_KINDS[o.kind].does}</p>
                          {o.places !== null && <p className="mt-1 text-sm text-muted">{o.left ? `${o.left} of ${o.places} left` : "All taken"}</p>}
                        </div>
                        <OrderForm token={token} offer={{ id: o.id, kind: o.kind, soldOut: o.left === 0 }} entries={free.map((e) => ({ id: e.id, name: o.kind === "winner" ? `${PLACE[e.place as 1 | 2 | 3]} place, ${e.category}` : e.category }))} categories={o.kind === "category" ? (b?.groups.flatMap((g) => g.categories).map((c) => ({ id: c.id, name: c.name, taken: Boolean(c.sponsor) })) ?? []) : []} />
                      </li>
                    );
                  })}
                </ul>
              </section>
            )}
            {page.orders.length > 0 && (
              <section className="mt-14 border-t-[3px] border-ink pt-5">
                <h2 className="text-2xl">Your orders</h2>
                <ul>
                  {page.orders.map((o) => (
                    <li key={o.id} className="grid gap-3 border-b border-line py-4">
                      <p className="flex flex-wrap items-center gap-x-4 gap-y-1"><b>{o.what}</b><span>{money(o.priceCents, o.currency)}</span><Tag tone={STATE[o.status][0]}>{STATE[o.status][1]}</Tag></p>
                      {o.status === "reserved" && <p className="text-sm">The place is yours until {moment(o.reservedUntil, p.timezone)}. {o.pay ? <a className="link font-semibold" href={o.pay}>Pay now</a> : `${p.name} will write to you about payment.`}</p>}
                      {o.status === "late" && <p className="text-sm">Your payment came after the place went to somebody else. {p.name} will give you the next free place or pay you back.</p>}
                      {o.status === "paid" && (o.kind === "category" || o.kind === "ballot") && <SponsorForm token={token} order={o} />}
                    </li>
                  ))}
                </ul>
              </section>
            )}
          </>
        )}
      </main>
      <footer className="mx-auto max-w-4xl px-4 py-12 text-sm text-muted sm:px-6"><Link href="/?utm_source=shop" className="inline-flex items-center gap-2"><Mark className="h-7 w-auto" />Votes counted by <b className="text-ink">Fairest</b></Link></footer>
    </div>
  );
}
