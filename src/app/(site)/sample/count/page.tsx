import type { Metadata } from "next";
import Link from "next/link";
import { CountView } from "@/components/ballot/count-view";
import { PhaseRibbon } from "@/components/ballot/frame";
import { TryIt } from "@/components/site/article";
import { sample } from "@/site/sample";

export const metadata: Metadata = { title: "Sample count page", description: "The page that answers “only advertisers win”: how many votes counted, how many did not and why, what the publisher changed, and who paid.", alternates: { canonical: "/sample/count" } };

export default function SampleCount() {
  return (
    <div className="mx-auto max-w-5xl px-4 pt-8 sm:px-6 sm:pt-12">
      <PhaseRibbon phase="winners" nominations />
      <h1 className="mt-5 max-w-3xl text-3xl sm:text-4xl">How the votes were counted</h1>
      <p className="mt-3 max-w-prose text-lg">{sample.b.ballot.title}, by the readers of {sample.b.publication.name}.</p>
      <CountView b={sample.b} c={sample.count} where={null} />
      <section className="mt-16 border-t-[3px] border-gold pt-6">
        <h2 className="text-2xl">This was an easy year</h2>
        <p className="mt-2 max-w-prose">One tablet on a counter and one small order of votes. The year before, somebody bought a first place. <Link className="link" href="/sample/bad-year">See the count of the bad year</Link>, and who really cheated in it.</p>
      </section>
      <TryIt title="See it with your own categories" text="A practice run fills a private copy of your ballot with 1,200 invented voters and counts them." href="/signup?from=sample" label="Make your ballot" />
    </div>
  );
}
