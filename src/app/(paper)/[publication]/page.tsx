import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { cache } from "react";
import { datesLine } from "@/components/ballot/frame";
import { Mark } from "@/components/rosette";
import { ownStyle } from "@/lib/colour";
import { phaseNow, publicBallots } from "@/server/services/public";

type P = { params: Promise<{ publication: string }> };
const load = cache(publicBallots);
export async function generateMetadata({ params }: P): Promise<Metadata> {
  const found = await load((await params).publication);
  return found ? { title: { absolute: `Votes by ${found.publication.name}` }, description: `Readers of ${found.publication.name} in ${found.publication.place} vote here.`, alternates: { canonical: `/${found.publication.slug}` } } : { title: "Not found" };
}

export default async function PaperPage({ params }: P) {
  const found = await load((await params).publication);
  if (!found) notFound();
  const { publication: p, ballots } = found;
  return (
    <div className="flex min-h-dvh flex-col" style={ownStyle(p.color)}>
      <main id="main" className="mx-auto w-full max-w-3xl flex-1 px-4 pt-12 sm:px-6">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {p.logoId && <img src={`/api/image/${p.logoId}`} alt="" className="mb-6 max-h-14 max-w-64" />}
        <h1 className="text-3xl sm:text-4xl">Votes by {p.name}</h1>
        {ballots.length ? (
          <ul className="mt-8 border-t-[3px] border-ink">
            {ballots.map((b) => (
              <li key={b.id} className="border-b border-line py-5">
                <Link href={`/${p.slug}/${b.slug}`} className="font-head text-xl font-extrabold underline-offset-4 hover:underline">{b.title}</Link>
                <p className="mt-1 text-muted">{datesLine({ ballot: b, publication: p }, phaseNow(b))}</p>
              </li>
            ))}
          </ul>
        ) : <p className="mt-6 text-muted">There is no vote here at the moment.</p>}
      </main>
      <footer className="mx-auto w-full max-w-3xl px-4 py-10 sm:px-6"><Link href="/?utm_source=paper" className="inline-flex items-center gap-2 text-sm text-muted"><Mark className="h-7 w-auto" />Votes counted by <b className="text-ink">Fairest</b></Link></footer>
    </div>
  );
}
