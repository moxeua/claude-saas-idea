import type { Metadata } from "next";
import Link from "next/link";
import { datesLine, pathOf, Title } from "@/components/ballot/frame";
import { ballotForm } from "@/components/ballot/make-form";
import { VoteForm } from "@/components/ballot/vote-form";
import { LinkButton } from "@/components/ui";
import { countUp, phaseNow } from "@/server/services/public";
import { shownAt } from "@/server/visit";

type P = { params: Promise<{ publication: string; ballot: string }> };

export async function generateMetadata({ params }: P): Promise<Metadata> {
  const { publication, ballot } = await params;
  const s = await shownAt(publication, ballot);
  if (s.kind !== "page") return { title: "Ballot", robots: { index: false } };
  const { b, preview } = s;
  return { title: { absolute: `${b.ballot.title} | ${b.publication.name}` }, description: b.ballot.intro.slice(0, 160) || `${b.ballot.title}, a vote by the readers of ${b.publication.name} in ${b.publication.place}. ${datesLine(b, phaseNow(b.ballot))}`, alternates: { canonical: pathOf(b) }, robots: preview ? { index: false } : undefined, openGraph: { siteName: b.publication.name, images: [{ url: `/api/picture${pathOf(b)}`, width: 1200, height: 630, alt: b.ballot.title }] } };
}

export default async function BallotPage({ params }: P) {
  const { publication, ballot } = await params;
  const s = await shownAt(publication, ballot);
  if (s.kind !== "page") return null;
  const { b, preview } = s;
  const phase = phaseNow(b.ballot);
  if (!preview) await countUp(b.ballot, b.publication.timezone, "ballot_viewed");
  const open = phase === "vote" || phase === "nominate" || (preview && !b.ballot.practiceOf && phase === "draft");
  const base = pathOf(b);
  return (
    <>
      <Title b={b} phase={phase} />
      <div className="mx-auto max-w-5xl px-4 pt-10 sm:px-6">
        {open ? (
          <>
            <noscript><p className="mb-6 border-t-3 border-gold bg-gold-wash px-4 py-3">You can read the ballot without JavaScript. To vote, please switch it on.</p></noscript>
            <VoteForm {...await ballotForm(b, preview)} />
          </>
        ) : phase === "winners" ? (
          <div className="flex flex-wrap gap-3">
            <LinkButton look="own" size="lg" href={`${base}/winners`}>See the winners</LinkButton>
            <LinkButton look="plain" size="lg" href={`${base}/count`}>How the votes were counted</LinkButton>
          </div>
        ) : (
          <Shelf b={b} waiting={phase === "settle" || phase === "counted"} />
        )}
      </div>
    </>
  );
}

function Shelf({ b, waiting }: { b: Extract<Awaited<ReturnType<typeof shownAt>>, { kind: "page" }>["b"]; waiting: boolean }) {
  return (
    <>
      {waiting && <p className="mb-8 max-w-prose">Nobody knows who won yet, not even {b.publication.name}. First the count is checked, then it is locked, then the names are shown. <Link className="link" href={`${pathOf(b)}/count`}>See where the count is</Link>.</p>}
      {b.groups.map((g) => (
        <section key={g.id} className="mt-10 first:mt-0">
          <h2 className="mb-3 border-b-[3px] border-ink pb-1.5 text-2xl">{g.name}</h2>
          <ul className="gap-x-10 sm:columns-2 lg:columns-3">{g.categories.map((c) => <li key={c.id} className="break-inside-avoid border-b border-line py-2">{c.name}</li>)}</ul>
        </section>
      ))}
    </>
  );
}
