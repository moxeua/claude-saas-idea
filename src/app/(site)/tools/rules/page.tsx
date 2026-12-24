import type { Metadata } from "next";
import Link from "next/link";
import { RulesWriter } from "@/components/tools/rules";

export const metadata: Metadata = { title: "Rules for a readers’ choice vote", description: "Answer a dozen questions and get the rules of your “best of” vote in plain words: who can win, how voting works, which votes do not count, and what money can buy.", alternates: { canonical: "/tools/rules" } };

export default function Page() {
  return (
    <div className="mx-auto max-w-6xl px-4 pt-12 sm:px-6 sm:pt-16">
      <div className="no-print">
        <h1 className="max-w-3xl text-3xl sm:text-4xl">Write the rules of your vote</h1>
        <p className="mt-4 mb-10 max-w-prose text-lg">Most quarrels about a readers’ choice vote are about something the rules did not say. Answer on the left, and the text grows on the right.</p>
      </div>
      <RulesWriter />
      <section className="mt-20 max-w-prose no-print">
        <h2 className="text-xl">Before you publish them</h2>
        <p className="mt-3">This is a starting text, not legal advice. It has no prize draw in it on purpose. As soon as voters can win something, many states and countries treat the vote as a sweepstake, with rules of its own. Then ask a lawyer first.</p>
        <p className="mt-3"><Link className="link" href="/guides/readers-choice-rules">What rules should say, and what readers complain about</Link></p>
      </section>
    </div>
  );
}
