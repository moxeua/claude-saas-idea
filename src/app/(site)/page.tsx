import type { Metadata } from "next";
import Link from "next/link";
import { Poster } from "@/components/shop/poster";
import { Out } from "@/components/site/article";
import { Earn } from "@/components/site/earn";
import { SecondLook } from "@/components/site/second-look";
import { TryRace } from "@/components/site/try-race";
import { Rosette } from "@/components/rosette";
import { cx, LinkButton } from "@/components/ui";
import { ownStyle } from "@/lib/colour";
import { PLANS, REFUND_DAYS } from "@/lib/plans";
import { READY_COUNT } from "@/lib/ready";
import { many, num } from "@/lib/words";
import measured from "@/site/measured.json";
import { result, sample, sums } from "@/site/sample";
import { billingConnected } from "@/server/paddle";

export const metadata: Metadata = { alternates: { canonical: "/" } };

const own = ownStyle(sample.b.publication.color);
const all = sample.count.total.voters;
const firsts = result.firsts!.voters;
const seller = measured.cheats.slow;
const staff = sample.count.staff!.kept + sample.count.staff!.aside;
const coffee = sample.b.groups.flatMap((g) => g.categories).find((c) => c.name === "Coffee Shop")!;

/** What the sample's count page answers, in the order in which people ask. */
const ANSWERS: [string, React.ReactNode][] = [
  [`${result.money.advertisers} of ${result.money.winners}`, "first-place businesses are on the paper’s list of advertisers. The list was locked before voting opened, and it is matched by name."],
  [`${result.money.bought} of ${result.money.winners}`, "bought a bigger entry or a sponsorship on this ballot. It says “Paid” wherever it shows."],
  [num(sums.held + sums.aside), <>of {num(all)} voters did not count. The page gives the totals by reason.</>],
  [num(staff), <>voters were decided by the editor and not by the checks. That changed {result.staff.places ? many(result.staff.places, "place") : "no place"}.</>],
  [`${Math.round((firsts.yes / firsts.asked) * 100)}%`, <>of the voters of first places answered “yes, I voted” when the paper asked them. Among all others it was {Math.round((firsts.othersYes / firsts.othersAsked) * 100)}%.</>],
];
const questions = (): [string, React.ReactNode][] => [
  ["Do readers need an account?", "No. They fill in the ballot, type their email address, and then the six digits we mail them. One mailbox has one ballot, however it is spelled."],
  ["Can I see who is ahead while voting runs?", "No. No screen shows it, not even ours. You see how many people voted, in which categories, and which votes look odd. The standings open when you finish the count, and after that nothing can change. It is the best answer to anyone who thinks you steered it."],
  ["Will we get fewer votes than last year?", "Probably, if your old form counted everything. Here every vote is confirmed by mail, and repeats fall out. Say it before somebody asks: the page for sharing has a sentence ready to print."],
  ["What happens when more people vote than our plan covers?", billingConnected() ? `Voting goes on. On the free plan it stops at ${num(PLANS.free.stop!)} voters. Winners go up when you are on the plan that fits the voters you had.` : `Voting goes on. On the free plan it stops at ${num(PLANS.free.stop!)} voters. The bigger plans are not on sale yet, so until then winners go up for free.`],
  ["What if the numbers look bad for us?", "Before voting opens you decide whether the page says how many winners advertise with you, and how many bought something. If you leave one out, the page says that you chose to. Everything else is shown for every ballot."],
  ["Who is behind Fairest, and who uses it?", <>It is new. No paper has run a vote on it yet, and every number on this page comes from an invented town. <Link className="link" href="/about">Who we are</Link></>],
  ["Does it work on our own website?", "Yes. One line of code puts the ballot on any page of your site. Our address works too, for posters and social media."],
  ["We already have a list from last year.", <>Paste it from your website, a Word file or a spreadsheet. You see what we understood and fix it before anything is saved. It reads most lists well, not all of them.</>],
  ["Can chambers of commerce or radio stations use it?", "Yes. Anyone who asks a town to vote for its favorites can. It is not made for elections, and the terms forbid them."],
];

function Wide({ children, className, ...rest }: React.ComponentProps<"section">) {
  return <section className={cx("mx-auto max-w-6xl px-4 sm:px-6", className)} {...rest}>{children}</section>;
}

export default function Home() {
  return (
    <>
      <Wide className="grid items-center gap-x-16 gap-y-12 pt-12 sm:pt-16 lg:grid-cols-[minmax(0,1fr)_25rem]">
        <div>
          <h1 className="max-w-xl text-3xl sm:text-4xl">The best-of ballot that comes with the proof</h1>
          <p className="mt-5 max-w-xl text-lg">For local papers and magazines that run a yearly readers’ choice. Readers vote. Local businesses spread the word, and pay you to stand out on the ballot. And when somebody says only advertisers win, you send them the count.</p>
          <div className="mt-8 flex flex-wrap gap-3">
            <LinkButton href="/signup?from=home" size="lg">Make your ballot</LinkButton>
            <LinkButton href="/sample/count" size="lg" look="plain">See a finished count</LinkButton>
          </div>
          <p className="mt-4 text-sm text-muted">{billingConnected() ? `Free up to ${num(PLANS.free.voters)} voters a year.` : `Free for now, with up to ${num(PLANS.free.stop!)} voters a year.`} No card, no call.</p>
        </div>
        <figure>
          <Rosette unfold pleats={72} tails="blue" className="mx-auto w-72 sm:w-80 lg:w-full" parts={[{ tone: "blue", n: sums.counted }, { tone: "gold", n: sums.held }, { tone: "red", n: sums.aside }]} label={`Of ${num(all)} voters, ${num(sums.counted)} were counted, ${num(sums.held)} stayed unclear and ${num(sums.aside)} were left out.`}>
            <text x="50" y="51" textAnchor="middle" fontSize="13" fontWeight="800" fontFamily="var(--font-head)" fill="var(--color-ink)">{num(all)}</text>
            <text x="50" y="60" textAnchor="middle" fontSize="6" fill="var(--color-muted)">voters</text>
          </Rosette>
          <figcaption className="mt-5 text-sm">
            <ul className="flex flex-wrap justify-center gap-x-5 gap-y-1">
              {([["bg-blue", sums.counted, "counted"], ["bg-gold", sums.held, "unclear, not counted"], ["striped", sums.aside, "left out"]] as const).map(([swatch, n, name]) => <li key={name}><span className={cx("mr-2 inline-block h-3.5 w-5 align-[-2px]", swatch)} aria-hidden="true" /><b>{num(n)}</b> {name}</li>)}
            </ul>
            <p className="mt-2 text-center text-muted">The count of our sample ballot. The town is invented.</p>
          </figcaption>
        </figure>
      </Wide>

      <div className="mt-24 bg-blue-wash">
        <Wide className="grid gap-x-16 gap-y-12 py-16 sm:py-20 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]" aria-labelledby="letter">
          <div>
            <h2 id="letter" className="text-2xl sm:text-3xl">You may know this letter</h2>
            <div className="mt-7 border border-line bg-paper px-6 pt-5 pb-7 font-head text-lg leading-relaxed">
              <p className="font-sans text-sm text-muted">To the editor</p>
              <p className="mt-3">Congratulations on another year of awards for your own advertisers. Do the rest of us need to buy a page first, or can we just stop voting?</p>
              <p className="mt-4 font-sans text-sm text-muted">We made it up. The reproach is real, and papers keep answering it in public, for example <Out href="https://harrisburgmagazine.com/addressing-false-criticisms-of-simply-the-best-competition/">Harrisburg Magazine</Out>, <Out href="https://bestofthepines.com/elementor-1322/">The Pilot</Out> and <Out href="https://missourisbest.co/faqs">Missouri Magazine</Out>.</p>
            </div>
          </div>
          <div>
            <h3 className="text-xl">You answer with one link</h3>
            <p className="mt-2 max-w-prose">Every ballot has a public count page. This is what the one of our sample town says:</p>
            <dl className="mt-6 border-t-[3px] border-ink">
              {ANSWERS.map(([n, text]) => (
                <div key={n} className="grid items-baseline gap-x-6 border-b border-edge/50 py-4 sm:grid-cols-[8.5rem_minmax(0,1fr)]">
                  <dt className="font-head text-2xl font-extrabold tabular-nums">{n}</dt>
                  <dd>{text}</dd>
                </div>
              ))}
            </dl>
            <p className="mt-5 max-w-prose">Staff changes go into a record with a mark on every line. Each voter’s receipt shows the newest mark, so voters who keep it can notice when somebody rewrites the record later. That includes you, and us.</p>
            <p className="mt-4"><Link className="link font-semibold" href="/sample/count">Open the whole count page</Link></p>
          </div>
        </Wide>
      </div>

      <Wide className="mt-24 grid gap-x-16 gap-y-10 lg:grid-cols-2" aria-labelledby="earn">
        <div>
          <h2 id="earn" className="text-2xl sm:text-3xl">You sell the space around it</h2>
          <p className="mt-4 max-w-prose">A business buys a bigger entry with a picture and a line of text, sponsors a category, or takes a winner’s package once the result is out. They pay through your own Stripe link, or you send an invoice. We take no share.</p>
          <p className="mt-3 max-w-prose">What a bought entry does: it is seen better. What it does not: move a name up the list, or add a vote. The ballot says so next to it.</p>
          <p className="mt-3 max-w-prose text-sm text-muted">What to charge? A maker of another voting tool describes publishers who sell bigger entries at $75 to $199 and category sponsors at $350 to $450 (<Out href="https://lab.secondstreet.com/">Second Street Lab</Out>, chosen success stories). <Link className="link" href="/sell">What your sales people get</Link></p>
        </div>
        <div>
          <h3 className="mb-3 text-lg">Your numbers</h3>
          <Earn />
          <p className="text-sm text-muted">Selling comes with every paid plan, from {`$${PLANS.town.yearly / 12}`} a month, paid yearly.{!billingConnected() && " These plans are not on sale yet."} <Link className="link" href="/compare">How others compare</Link></p>
        </div>
      </Wide>

      <Wide className="mt-28" aria-labelledby="see">
        <h2 id="see" className="max-w-2xl text-2xl sm:text-3xl">What your town sees</h2>
        <div className="mt-10 grid items-center gap-x-16 gap-y-8 lg:grid-cols-2">
          <div style={own}><TryRace c={coffee} /></div>
          <div>
            <h3 className="text-xl">Readers get a ballot, not a survey</h3>
            <p className="mt-3 max-w-prose">It opens on a phone without an account. Names stand in a different order for every reader, so nobody profits from the top of the list. Whoever comes back finds their choices filled in and can change them until voting closes.</p>
            <p className="mt-3 max-w-prose">You decide whether a reader has one vote, or one vote a day.</p>
          </div>
        </div>
        <div className="mt-20 grid items-center gap-x-16 gap-y-8 lg:grid-cols-2">
          <div className="lg:order-2"><div style={own} className="mx-auto max-w-80"><Poster url="https://example.com/sample" name="Paper Lantern" category="Coffee Shop" ballot={sample.b.ballot.title} paper={sample.b.publication.name} head="Vote for us" foot="Scan the code to vote" /></div></div>
          <div>
            <h3 className="text-xl">Businesses do the advertising</h3>
            <p className="mt-3 max-w-prose">Every nominated business can claim its page and gets a poster with a code to scan, pictures for social media, and after the vote a badge for its website. The badge leads back to your winners page.</p>
            <p className="mt-3 max-w-prose">You get a list of whom to call, with the ones that claimed a page on top. <Link className="link" href="/sell">For your sales people</Link></p>
          </div>
        </div>
        <div className="mt-20 grid items-center gap-x-16 gap-y-8 lg:grid-cols-2">
          <SecondLook />
          <div>
            <h3 className="text-xl">You get told when something is odd</h3>
            <p className="mt-3 max-w-prose">Every vote is checked for shared devices, foreign clocks, copied ballots and a dozen other signs. Votes nobody can be sure about wait for you, with the reason and never with the name they helped.</p>
            <p className="mt-3 max-w-prose">When votes for one name shoot up and decide a place, you can ask everybody who voted in that category one question by mail: did you vote? You can put the same question to voters of every first place. We expect real readers to answer at about the same rate, whoever they chose, and bought mailboxes to stay silent.</p>
            <p className="mt-4"><Link className="link font-semibold" href="/how-the-count-works">All checks, and what gets past them</Link></p>
          </div>
        </div>
      </Wide>

      <div className="mt-28 bg-ink text-paper on-ink">
        <Wide className="grid gap-x-16 gap-y-8 py-16 sm:py-20 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]" aria-labelledby="limits">
          <h2 id="limits" className="text-2xl sm:text-3xl">What we do not promise</h2>
          <div className="grid max-w-prose gap-4">
            <p>No online vote is safe from everyone. A patient seller with real mailboxes, local connections and good manners passes every automatic check. We built such a seller to test ourselves, and the checks caught none of those votes.</p>
            <p>An order in a hurry shows as a sudden rise, and we show you every rise that decides a place. An order spread over the whole vote may not show at all. Then only the voters can tell: ask those of every first place whether they voted. In our tests that found {seller.first} of {seller.contests} such orders, but only because we assumed that bought mailboxes seldom answer. If you do not ask, the count page says so.</p>
            <p>So we do not certify anyone, and we never write &ldquo;fraud-proof&rdquo;. We record what happened and publish it.</p>
            <p><Link className="font-semibold underline underline-offset-4" href="/how-the-count-works#misses">How much gets through, in numbers</Link></p>
          </div>
        </Wide>
      </div>

      <Wide className="mt-28" aria-labelledby="start">
        <h2 id="start" className="max-w-2xl text-2xl sm:text-3xl">You could have a ballot tonight</h2>
        <ol className="mt-8 border-t-[3px] border-ink">
          {([
            ["Name your paper and your town", "Nothing to install and nobody to call."],
            ["Choose the categories", `Take the ready list of ${READY_COUNT}, or paste last year’s winners.`],
            ["Try it with invented voters", "One click fills a private copy with 1,200 voters, some of them bought. You see the whole count before one reader has voted."],
            ["Set the dates and go public", "Nominations, voting and closing then follow the calendar."],
          ] as const).map(([name, text], i) => (
            <li key={name} className="grid items-baseline gap-x-8 gap-y-1 border-b border-line py-5 sm:grid-cols-[3rem_minmax(0,2fr)_minmax(0,3fr)]">
              <span className="font-head text-2xl font-extrabold text-blue" aria-hidden="true">{i + 1}</span>
              <h3 className="text-lg">{name}</h3>
              <p className="text-muted">{text}</p>
            </li>
          ))}
        </ol>
      </Wide>

      <Wide className="mt-28 grid gap-x-16 gap-y-6 lg:grid-cols-[minmax(0,4fr)_minmax(0,8fr)]" aria-labelledby="faq">
        <h2 id="faq" className="text-2xl sm:text-3xl">Before you ask</h2>
        <div className="border-t-[3px] border-ink">
          {questions().map(([q, a]) => (
            <details key={q} className="group border-b border-line">
              <summary className="flex min-h-13 list-none items-center justify-between gap-6 py-3 font-head text-lg font-extrabold">{q}<span className="shrink-0 font-sans text-2xl font-normal text-blue group-open:rotate-45" aria-hidden="true">+</span></summary>
              <p className="max-w-prose pb-5">{a}</p>
            </details>
          ))}
        </div>
      </Wide>

      <Wide className="mt-28">
        <div className="grid items-center gap-8 border-y-[3px] border-ink py-10 sm:grid-cols-[minmax(0,1fr)_auto]">
          <div>
            <h2 className="text-2xl">Look for odd votes in last year’s file</h2>
            <p className="mt-2 max-w-prose">Open the file from Google Forms, SurveyMonkey or any other tool. Some of the same checks run in your browser, and the file stays on your computer.</p>
          </div>
          <div className="flex flex-wrap gap-3"><LinkButton href="/tools/check-a-ballot" look="plain">Check an old ballot</LinkButton><LinkButton href="/signup?from=home-end">Make this year’s</LinkButton></div>
        </div>
        <p className="mt-6 text-sm text-muted">Every plan can be cancelled in your account. Your first payment comes back in full within {REFUND_DAYS} days, as long as no winners were published and nothing was sold on the plan. <Link className="link" href="/pricing">Pricing</Link></p>
      </Wide>
    </>
  );
}
