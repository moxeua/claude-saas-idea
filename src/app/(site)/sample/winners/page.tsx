import type { Metadata } from "next";
import Link from "next/link";
import { PhaseRibbon } from "@/components/ballot/frame";
import { WinnerList } from "@/components/ballot/winners";
import { num } from "@/lib/words";
import { result, sample } from "@/site/sample";

export const metadata: Metadata = { title: "Sample winners page", description: "What readers see when the winners go up: three places per category, paid entries marked, and a link to the count.", alternates: { canonical: "/sample/winners" } };

export default function SampleWinners() {
  return (
    <div className="mx-auto max-w-5xl px-4 pt-8 sm:px-6 sm:pt-12">
      <PhaseRibbon phase="winners" nominations />
      <h1 className="mt-5 max-w-3xl text-3xl sm:text-4xl">The winners of {sample.b.ballot.title}</h1>
      <p className="mt-3 max-w-prose text-lg">{num(result.voters.counted)} readers and {num(result.votes.counted)} votes are in this result. Voting closed on October 19, 2026 at 9:00 AM. <Link className="link" href="/sample/count">How the votes were counted</Link></p>
      <WinnerList b={sample.b} result={result} links={false} />
    </div>
  );
}
