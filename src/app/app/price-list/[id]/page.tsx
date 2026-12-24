import type { Metadata } from "next";
import Link from "next/link";
import { PrintPage } from "@/components/print-page";
import { ownStyle } from "@/lib/colour";
import { longDate } from "@/lib/dates";
import { money } from "@/lib/plans";
import { QrCode } from "@/lib/qr";
import { anyBallot } from "@/server/desk";
import { env } from "@/server/env";
import { listOffers, OFFER_KINDS } from "@/server/services/selling";

export const metadata: Metadata = { title: "Price list" };

/** One sheet to hand over the counter, and beside it on the screen what to say when nobody can know who is ahead. */
export default async function PriceListPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { c, ballot: b, publication: p } = await anyBallot(id);
  const offers = (await listOffers(c.workspace.id, id)).filter((o) => o.open);
  const url = `${env().APP_URL}/${p.slug}/${b.slug}`;
  const day = (d: Date | null) => (d ? longDate(d, p.timezone) : null);
  const [from, until] = [day(b.voteFrom), day(b.voteUntil)];
  const cheapest = offers.filter((o) => o.kind === "entry").sort((x, y) => x.priceCents - y.priceCents)[0];
  const said: [string, string][] = [
    ["To open", `“You are on the ballot for ${b.title}. Readers put you there or we did, and it costs nothing. I am calling so that you know${until ? `, because voting closes on ${until}` : ""}.”`],
    ["First, give something", "“There is a poster with your own code, ready to print. Open the ballot, find your name and press ‘Is this your business?’. I accept you, and it is yours.”"],
    ["Then the offer", cheapest ? `“Your name stands there in the same small type as everybody else. With a bigger entry it has your picture and a line of text, for ${money(cheapest.priceCents, cheapest.currency)}.”` : "“Your name stands there in the same small type as everybody else. A bigger entry has your picture and a line of text.”"],
    ["“Am I winning?”", "“Nobody can see that, me included. It stays closed until the count is finished. That is why people will believe it if you win.”"],
    ["“So I have to pay to win?”", "“No. It is seen better, it says ‘Paid’, and it adds no vote. The count page shows how many winners bought something.”"],
    ["“Then what is it good for?”", "“For weeks people read your category who are about to choose a business like yours. It is an ad at that moment, whoever wins.”"],
  ];
  return (
    <main id="main" style={ownStyle(p.color)} className="mx-auto max-w-3xl px-4 pb-16 print:max-w-none print:p-0">
      <div className="no-print flex flex-wrap items-center gap-4 py-5"><Link className="link mr-auto" href={`/app/ballots/${id}/selling`}>Back to selling</Link><span className="text-sm text-muted">Fits Letter and A4.</span><PrintPage /></div>
      <article className="border-t-[6px] border-own bg-paper pt-8 [print-color-adjust:exact]">
        <p className="text-muted">{p.name}</p>
        <h1 className="mt-1 text-3xl sm:text-4xl">Be seen in {b.title}</h1>
        <p className="mt-3 max-w-prose text-lg">{from && until ? `Voting ${new Date() > b.voteUntil! ? "ran" : "is open"} from ${from} to ${until}. ` : ""}Being on the ballot is free, for everybody.</p>
        {offers.length ? (
          <ul className="mt-8 border-t-[3px] border-ink">
            {offers.map((o) => (
              <li key={o.id} className="grid grid-cols-[minmax(0,1fr)_auto] gap-x-8 border-b border-line py-4">
                <h2 className="text-lg">{o.name}</h2>
                <p className="font-head text-lg font-extrabold tabular-nums">{money(o.priceCents, o.currency)}</p>
                <p className="max-w-prose text-muted">{o.about || OFFER_KINDS[o.kind].does}{o.kind === "winner" && " For first, second and third places, after the winners are public."}</p>
                {o.places !== null && <p className="text-right text-sm text-muted">{Math.max(0, o.places - o.taken)} of {o.places} left</p>}
              </li>
            ))}
          </ul>
        ) : <p className="no-print mt-8 border-y border-line py-4 text-muted">Nothing is on sale yet. <Link className="link" href={`/app/ballots/${id}/selling`}>Choose what to offer</Link>, and the prices stand here.</p>}
        <div className="mt-8 grid gap-8 sm:grid-cols-[minmax(0,1fr)_9rem] print:grid-cols-[minmax(0,1fr)_9rem]">
          <div>
            <h2 className="text-lg">What money does not do</h2>
            <p className="mt-1 max-w-prose">It adds no vote and moves no name. Whatever is bought before the winners says &ldquo;Paid&rdquo;. Nobody at {p.name} can see who is ahead before the count is finished.</p>
            <h2 className="mt-5 text-lg">How to order</h2>
            <p className="mt-1 max-w-prose">Scan the code, find your name and press &ldquo;Is this your business?&rdquo;.{p.replyTo && ` Or write to ${p.replyTo}.`}</p>
          </div>
          <QrCode text={url} label="Code that opens the ballot" className="w-36" />
        </div>
      </article>
      <section className="no-print mt-16 border-t-[3px] border-ink pt-5" aria-labelledby="say">
        <h2 id="say" className="text-2xl">What to say on the phone</h2>
        <p className="mt-1 mb-4 max-w-prose text-muted">Not printed. You cannot say &ldquo;you are close&rdquo;, because nobody knows. This works without it.</p>
        <dl>{said.map(([when, words]) => <div key={when} className="grid gap-x-8 gap-y-1 border-b border-line py-3.5 sm:grid-cols-[12rem_minmax(0,1fr)]"><dt className="font-semibold">{when}</dt><dd>{words}</dd></div>)}</dl>
      </section>
    </main>
  );
}
