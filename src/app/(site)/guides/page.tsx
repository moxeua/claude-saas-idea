import type { Metadata } from "next";
import Link from "next/link";
import { GUIDES } from "./list";

export const metadata: Metadata = { title: "Guides to readers’ choice votes", description: "How to run a “best of” vote: rules, categories, fake votes, what to sell, and what to answer when readers doubt the winners.", alternates: { canonical: "/guides" } };

export default function Page() {
  const parts = [...new Set(["Before you start", "While it runs", ...GUIDES.map((g) => g.for)])];
  return (
    <div className="mx-auto max-w-6xl px-4 pt-12 sm:px-6 sm:pt-16">
      <h1 className="max-w-3xl text-3xl sm:text-4xl">Guides to readers’ choice votes</h1>
      <p className="mt-4 max-w-prose text-lg">Useful with any tool. Where we name a price or a fact, there is a link to where we read it.</p>
      <div className="mt-12 grid gap-14">
        {parts.map((part) => (
          <section key={part} className="grid gap-x-16 gap-y-3 lg:grid-cols-[minmax(0,3fr)_minmax(0,9fr)]">
            <h2 className="text-xl">{part}</h2>
            <ul className="border-t-[3px] border-ink">
              {GUIDES.filter((g) => g.for === part).map((g) => (
                <li key={g.slug} className="group relative border-b border-line py-5 hover:bg-field sm:px-3">
                  <h3 className="text-lg"><Link href={`/guides/${g.slug}`} className="underline-offset-[6px] group-hover:underline after:absolute after:inset-0">{g.title}</Link></h3>
                  <p className="mt-1 max-w-prose text-muted">{g.description}</p>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </div>
  );
}
