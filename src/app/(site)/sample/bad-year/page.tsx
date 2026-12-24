import type { Metadata } from "next";
import Link from "next/link";
import { CountView } from "@/components/ballot/count-view";
import { TryIt } from "@/components/site/article";
import { TruthTable } from "@/components/site/truth";
import { num } from "@/lib/words";
import { badYear } from "@/site/sample";

export const metadata: Metadata = { title: "A count with cheating in it", description: "The same invented town in a year when somebody bought a first place. What the checks caught, what they missed, and what the count page told readers.", alternates: { canonical: "/sample/bad-year" } };

const sum = (of: "all" | "counted", cheat: boolean) => badYear.truth.filter((t) => t.cheat === cheat).reduce((n, t) => n + t[of], 0);

export default function BadYear() {
  const { b, count } = badYear;
  const staff = count.result!.staff;
  return (
    <div className="mx-auto max-w-5xl px-4 pt-8 sm:px-6 sm:pt-12">
      <h1 className="max-w-3xl text-3xl sm:text-4xl">The year somebody bought a first place</h1>
      <p className="mt-3 max-w-prose text-lg">{b.ballot.title}, one year before our <Link className="link" href="/sample/count">ordinary sample</Link>. We put every cheat we could think of into one ballot. No town has a year like this one.</p>
      <section className="mt-10" aria-labelledby="truth">
        <h2 id="truth" className="text-2xl">Who really cheated</h2>
        <p className="mt-2 mb-5 max-w-prose">In a real vote nobody can know this. These voters are invented, so we do. Of {num(sum("all", true))} fake voters {num(sum("counted", true))} were counted in the end. Of {num(sum("all", false))} honest ones {num(sum("all", false) - sum("counted", false))} were not.</p>
        <TruthTable />
        <p className="mt-4 max-w-prose text-muted">The two careful sellers make no mistake that a check could see. The publisher found them by asking the voters of sudden rises and of first places whether they had voted. How many bought mailboxes answer such a mail is our guess: one in twenty, against four in ten readers. If a seller answered for all of them, those votes would have stayed.</p>
      </section>
      <section className="mt-16">
        <h2 className="text-2xl">What readers saw</h2>
        <p className="mt-2 max-w-prose">{num(staff.aside)} voters were set aside by the publisher, and that changed {num(staff.places)} places. The page says so. It is the price of doing it in the open, and the reason nobody can call it a secret.</p>
        <CountView b={b} c={count} where={null} />
      </section>
      <TryIt title="See it with your own categories" text="A practice run fills a private copy of your ballot with 1,200 invented voters and counts them." href="/signup?from=bad-year" label="Make your ballot" />
    </div>
  );
}
