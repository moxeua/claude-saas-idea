import type { Metadata } from "next";
import Link from "next/link";
import { DropLink, TakeOver } from "@/components/desk/ready";
import { Logo } from "@/components/ui";
import { longDate } from "@/lib/dates";
import { PLANS } from "@/lib/plans";
import { many, num } from "@/lib/words";
import { env } from "@/server/env";
import { readReady } from "@/server/services/ready";

export const metadata: Metadata = { title: "A ballot made for your paper", robots: { index: false, follow: false } };

export default async function ReadyPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const row = await readReady(token);
  const { SUPPORT_EMAIL } = env();
  const cats = row?.tree.flatMap((g) => g.categories) ?? [];
  const names = cats.reduce((n, c) => n + c.nominees.length, 0);
  return (
    <>
      <header className="border-b border-line"><div className="mx-auto max-w-4xl px-4 py-3 sm:px-6"><Link href="/" aria-label="Fairest, home" className="inline-block py-1.5"><Logo /></Link></div></header>
      <main id="main" className="mx-auto max-w-4xl px-4 pt-12 pb-24 sm:px-6">
        {!row ? (
          <>
            <h1 className="text-3xl">This page is gone</h1>
            <p className="mt-3 max-w-prose text-muted">The link has run out, or somebody deleted the list behind it. You can paste the same list into a new ballot yourself in a minute.</p>
            <p className="mt-6"><Link className="link" href="/">See what Fairest does</Link></p>
          </>
        ) : (
          <>
            <h1 className="max-w-3xl text-3xl sm:text-4xl">{row.title}, ready for {row.paper}</h1>
            <p className="mt-4 max-w-prose text-lg">The {many(cats.length, "category", "categories")}{names > 0 && <> and {many(names, "name")}</>} are from <a className="link" href={row.sourceUrl} rel="noreferrer nofollow">the winners you published</a>. Nothing is public. Take it over, change what you like, and try a count with invented voters before a reader sees it.</p>
            <div className="mt-8"><TakeOver token={token} /></div>
            <p className="mt-3 text-sm text-muted">You open an account with your email address. No card. Free up to {num(PLANS.free.voters)} voters a year.</p>
            <section className="mt-14">
              <h2 className="text-2xl">Why us and not a form</h2>
              <ul className="mt-3 max-w-prose list-disc space-y-2 pl-5">
                <li>Every vote is confirmed by mail, and votes that look bought or repeated are held for you to look at.</li>
                <li>Readers get a page that shows how the votes were counted. <Link className="link" href="/sample/count">See one from an invented town</Link>.</li>
                <li>Businesses can buy a bigger entry from you. It says &ldquo;Paid&rdquo;, and it moves no vote.</li>
              </ul>
            </section>
            <section className="mt-14">
              <h2 className="text-2xl">The list</h2>
              <div className="mt-4 columns-1 gap-x-12 border-t-[3px] border-ink pt-4 sm:columns-2">
                {row.tree.map((g, i) => (
                  <div key={i} className="mb-6">
                    {row.tree.length > 1 && <h3 className="mb-1 text-lg">{g.name}</h3>}
                    <ul>{g.categories.map((c, j) => <li key={j} className="break-inside-avoid border-b border-line py-1.5"><b>{c.name}</b>{c.nominees.length > 0 && <span className="block text-sm text-muted">{c.nominees.map((n) => n.name).join(", ")}</span>}</li>)}</ul>
                  </div>
                ))}
              </div>
            </section>
            <section className="mt-10 border-t border-line pt-6 text-sm text-muted">
              <p>This page deletes itself on {longDate(row.expiresAt)}. Search engines are told to leave it out, and it holds no personal data.{SUPPORT_EMAIL && <> Questions go to <a className="link" href={`mailto:${SUPPORT_EMAIL}`}>{SUPPORT_EMAIL}</a>.</>}</p>
              <div className="mt-2 -ml-3"><DropLink token={token} /></div>
            </section>
          </>
        )}
      </main>
    </>
  );
}
