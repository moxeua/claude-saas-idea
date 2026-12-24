import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { pathOf, PhaseRibbon, SponsorLine } from "@/components/ballot/frame";
import { Share } from "@/components/ballot/receipt";
import { WinnerList } from "@/components/ballot/winners";
import { moment } from "@/lib/dates";
import { num } from "@/lib/words";
import { env } from "@/server/env";
import { phaseNow } from "@/server/services/public";
import { countPage } from "@/server/services/countpage";
import { pageAt, shownAt } from "@/server/visit";

type P = { params: Promise<{ publication: string; ballot: string }> };
export async function generateMetadata({ params }: P): Promise<Metadata> {
  const { publication, ballot } = await params;
  const s = await shownAt(publication, ballot);
  if (s.kind !== "page" || phaseNow(s.b.ballot) !== "winners") return { title: "Winners", robots: { index: false } };
  const { b } = s;
  return { title: { absolute: `Winners of ${b.ballot.title} | ${b.publication.name}` }, description: `The readers of ${b.publication.name} chose. All winners of ${b.ballot.title}, and how the votes were counted.`, alternates: { canonical: `${pathOf(b)}/winners` }, robots: s.preview ? { index: false } : undefined, openGraph: { siteName: b.publication.name, images: [{ url: `/api/picture${pathOf(b)}`, width: 1200, height: 630, alt: b.ballot.title }] } };
}

export default async function WinnersPage({ params }: P) {
  const { publication, ballot } = await params;
  const { b } = await pageAt(publication, ballot);
  if (phaseNow(b.ballot) !== "winners") notFound();
  const { result } = await countPage(b);
  if (!result) notFound();
  return (
    <div className="mx-auto max-w-5xl px-4 pt-8 sm:px-6 sm:pt-12">
      {b.ballot.kind === "ballot" && <PhaseRibbon phase="winners" nominations={b.ballot.rules.nominations} />}
      <h1 className="mt-5 max-w-3xl text-3xl sm:text-4xl">{b.ballot.kind === "poll" ? b.ballot.title : `The winners of ${b.ballot.title}`}</h1>
      <p className="mt-3 max-w-prose text-lg">{num(result.voters.counted)} readers and {num(result.votes.counted)} votes are in this result. Voting closed on {moment(b.ballot.voteUntil!, b.publication.timezone)}. <Link className="link" href={`${pathOf(b)}/count`}>How the votes were counted</Link></p>
      <div className="mt-5"><Share url={`${env().APP_URL}${pathOf(b)}/winners`} title={`Winners of ${b.ballot.title}`} label="Share the winners" /></div>
      {b.sponsors.length > 0 && <ul className="mt-6 flex flex-wrap gap-x-8 gap-y-3 border-y border-line py-3">{b.sponsors.map((s, i) => <li key={i}><SponsorLine s={s} by="Presented by" /></li>)}</ul>}
      <WinnerList b={b} result={result} />
    </div>
  );
}
