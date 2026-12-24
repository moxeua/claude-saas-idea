import type { Metadata } from "next";
import Link from "next/link";
import { Notice, Scroll, Tag } from "@/components/ui";
import { SecondLook } from "@/components/site/second-look";
import { TryIt } from "@/components/site/article";
import { num } from "@/lib/words";
import { FIRST_SAMPLE } from "@/integrity/second-look";
import data from "@/site/measured.json";

export const metadata: Metadata = { title: "How the count works", description: "Every check a vote goes through, what staff can change, what stays public, and how many bought votes still get through. In numbers.", alternates: { canonical: "/how-the-count-works" } };

const share = (part: number, all: number) => {
  const p = (part / all) * 100;
  return p === 0 || p === 100 ? `${p}%` : `${p.toFixed(1)}%`;
};

const PATH: [string, string][] = [
  ["A reader votes", "The choices, the mailbox, and how the ballot was sent: connection, kind of device, clock, and how long it took."],
  ["The mailbox answers", "We mail six digits. Without them the vote does not exist. One mailbox has one ballot, also when somebody adds dots or a plus sign."],
  ["The checks run", "Every ten minutes, because the ninth vote from one tablet changes how the first eight look. While people vote, a check never uses which name a vote was for. Otherwise staff could read from it who is ahead."],
  ["Voting closes", "Now all checks run once with the names, and look for crowds around one of them. Then the editor goes through the votes on hold and the sudden rises, without seeing which name they helped or who is ahead."],
  ["The voters are asked", "If the paper wants to, one mail goes to voters of every first place and to others drawn by the same lot: did you vote?"],
  ["The count is finished", "Now the standings open. From here nothing can change, for anybody."],
  ["The winners go public", "Together with the count page: what did not count, why, and what staff decided."],
];

/** What each check does when it is the only sign. The points are in src/integrity/judge.ts. */
const CHECKS: { group: string; rows: [string, string, "aside" | "held" | "sign"][] }[] = [
  { group: "The mailbox", rows: [
    ["Throwaway address", "The mail domain is on a public list of services that hand out addresses for ten minutes.", "aside"],
    ["The same mailbox again", "One mailbox, spelled in different ways.", "aside"],
    ["Addresses made to one pattern", "Many like mary4821 for the same name, and few elsewhere on the ballot.", "sign"],
    ["One unusual mail domain", "More than eight voters at a domain that is not a mail service, nearly all for one name.", "sign"],
  ] },
  { group: "The device and the connection", rows: [
    ["Many voters on one device", "Four people may share a tablet. From the fifth on, votes are set aside.", "aside"],
    ["Identical devices on one connection", "More than six alike, nearly all for one name. It looks like one tablet that is wiped between votes.", "held"],
    ["Data center", "Sent from rented servers and not from a home or a phone.", "sign"],
    ["Crowded connection", "More than a dozen on one connection. Schools and offices look like this too, so it weighs little.", "sign"],
  ] },
  { group: "The place", rows: [
    ["Another country, or another state", "A few are relatives who moved away. A crowd round one name is something else.", "sign"],
    ["A clock from elsewhere", "The connection says Ohio, the device keeps the time of another part of the world.", "sign"],
  ] },
  { group: "The manner", rows: [
    ["Copied ballots", "Eight or more ballots with four or more choices, all the same.", "held"],
    ["Faster than reading", "Sent within four seconds.", "sign"],
    ["In the dead of night", "Between one and five, much more often than for other names.", "sign"],
    ["At even intervals", "People come in clumps. A list that is worked through does not.", "sign"],
  ] },
];
const DOES = { aside: ["red", "Set aside"], held: ["gold", "Held"], sign: ["grey", "A sign"] } as const;

const CHEATS: { key: keyof typeof data.cheats; name: string; text: string }[] = [
  { key: "script", name: "A script on a rented server", text: "Fills in the ballot every few seconds" },
  { key: "shop_tablet", name: "The tablet on the counter", text: "Staff vote with address after address, wiping the tablet in between" },
  { key: "click_farm", name: "A click farm abroad", text: "Real people, real phones, wrong country" },
  { key: "throwaway", name: "Throwaway addresses", text: "One person with many ten-minute mailboxes" },
  { key: "one_gmail", name: "One Gmail address in forty spellings", text: "Dots, plus signs, and a few real extra mailboxes" },
  { key: "careful", name: "A careful seller who slips", text: "Local connections and real mailboxes, but wrong clocks or a steady rhythm" },
  { key: "flawless", name: "A seller without a mistake", text: "Real mailboxes, local connections, human pace, delivered within five days" },
  { key: "slow", name: "The same seller, taking it slowly", text: "The order comes in over the whole vote, at the hours when real readers vote" },
];

export default function HowPage() {
  const c = data.cheats;
  const easy = CHEATS.filter((x) => !["careful", "flawless", "slow"].includes(x.key)).map((x) => c[x.key]);
  const least = Math.min(...easy.map((x) => x.caught / x.votes));
  const none = data.contests - CHEATS.reduce((n, x) => n + c[x.key].contests, 0);
  return (
    <div className="mx-auto max-w-6xl px-4 pt-12 sm:px-6 sm:pt-16">
      <h1 className="max-w-2xl text-3xl sm:text-4xl">How the count works</h1>
      <p className="mt-4 max-w-prose text-lg">You can show this page to anyone who doubts a result. It says what we check, what your staff can change, and how much still gets past us.</p>
      <ul className="mt-6 max-w-prose list-disc space-y-1.5 pl-5">
        <li>Every vote needs a mailbox that answered. One mailbox, one ballot.</li>
        <li>Votes that look wrong are held or set aside, each with a reason, and the totals are public.</li>
        <li>Nobody at the paper sees who leads before the count is finished.</li>
        <li>Everything staff changed stands on the count page.</li>
        <li>A good seller of votes gets past the checks. Asking the voters finds most of them, as long as those mailboxes do not answer.</li>
      </ul>

      <section className="mt-14 grid gap-x-16 gap-y-6 lg:grid-cols-[minmax(0,4fr)_minmax(0,8fr)]" aria-labelledby="path">
        <h2 id="path" className="text-2xl">The way of one vote</h2>
        <ol className="border-t-[3px] border-ink">
          {PATH.map(([name, text]) => (
            <li key={name} className="grid gap-x-8 gap-y-1 border-b border-line py-4 sm:grid-cols-[13rem_minmax(0,1fr)]">
              <h3 className="text-lg">{name}</h3>
              <p>{text}</p>
            </li>
          ))}
        </ol>
      </section>

      <section className="mt-24" aria-labelledby="checks">
        <h2 id="checks" className="text-2xl">What gets checked</h2>
        <div className="mt-3 grid gap-x-16 gap-y-3 lg:grid-cols-2">
          <p className="max-w-prose">Some facts speak for themselves. Most do not: a vote from abroad may be somebody’s sister. So a single sign does nothing. It counts when signs come together, and when one name has far more of them than everybody else on the same ballot.</p>
          <ul className="grid content-start gap-2 text-sm">
            <li><Tag tone="red">Set aside</Tag> <span className="ml-1">The vote does not count, unless your staff brings it back with a reason.</span></li>
            <li><Tag tone="gold">Held</Tag> <span className="ml-1">A person decides. Undecided votes do not count, and the page says how many.</span></li>
            <li><Tag tone="grey">A sign</Tag> <span className="ml-1">Alone it changes nothing. Several together hold a vote or set it aside.</span></li>
          </ul>
        </div>
        <Scroll label="All checks" className="mt-8 border-t-[3px] border-ink">
          <table className="w-full min-w-2xl">
            <thead className="sr-only"><tr><th>Check</th><th>What it means</th><th>What it does alone</th></tr></thead>
            {CHECKS.map((g) => (
              <tbody key={g.group}>
                <tr><th scope="rowgroup" colSpan={3} className="cell bg-field pl-3 text-left font-head font-extrabold">{g.group}</th></tr>
                {g.rows.map(([name, text, does]) => (
                  <tr key={name} className="border-b border-line align-baseline">
                    <th scope="row" className="cell w-64 pl-3 text-left font-semibold">{name}</th>
                    <td className="cell">{text}</td>
                    <td className="cell w-32 pr-0"><Tag tone={DOES[does][0]}>{DOES[does][1]}</Tag></td>
                  </tr>
                ))}
              </tbody>
            ))}
          </table>
        </Scroll>
      </section>

      <section className="mt-24 grid items-center gap-x-16 gap-y-8 lg:grid-cols-2" aria-labelledby="rises">
        <div>
          <h2 id="rises" className="text-2xl">Sudden rises, and asking the voters</h2>
          <p className="mt-4 max-w-prose">Somebody who buys a win in a hurry needs many votes in a short time. We look for every name that suddenly gets far more than its usual share, if that decides a first, second or third place.</p>
          <p className="mt-3 max-w-prose">A rise proves nothing. A bakery that mails its customers looks just the same. In our tests an honest vote with thirty categories had about {Math.round(data.rises / data.contests)} of them.</p>
          <p className="mt-3 max-w-prose">So the publisher can ask. Everybody who voted in that category gets one question by mail, “Did you vote?”, also those who chose somebody else. What matters is only whether one side answers far less than the other.</p>
          <p className="mt-3 max-w-prose">Somebody with patience makes no rise. For that there is a second question to the whole ballot: voters are drawn by lot until up to {FIRST_SAMPLE} of every first place are among them, with the same chance for everybody, and all get one mail on the same day. So nobody can tell from getting the mail, or not, who is ahead. The publisher sees the answers after two days, and later ones change nothing. Where the voters of a winner stay silent far more often, everybody else in that category is asked too, and two days later the publisher can set aside those who did not confirm.</p>
          <p className="mt-3 max-w-prose">The count page says what was asked, how many answered, and what came out. A publisher who never asks leaves a line that says so.</p>
        </div>
        <SecondLook />
      </section>

      <section id="misses" className="mt-24 scroll-mt-8" aria-labelledby="misses-title">
        <h2 id="misses-title" className="max-w-2xl text-2xl sm:text-3xl">How much gets through</h2>
        <p className="mt-4 max-w-prose">We built eight kinds of cheats and set them on {num(data.contests)} invented ballots, {num(c.script.contests)} for each kind, and {num(none)} more without any cheat. In every one, the cheat bought enough votes to win if nobody checks.</p>
        <div className="mt-8 border-t-[3px] border-ink">
          <Scroll label="Share of cheated votes that the checks stopped">
            <table className="w-full min-w-3xl">
              <thead>
                <tr className="border-b border-line text-left text-sm">
                  <th className="cell pl-0">Who cheats</th>
                  <th className="cell w-80">Votes stopped by the checks alone</th>
                  <th className="cell w-36 text-right">Right winner after the checks</th>
                  <th className="cell w-32 text-right">Rise seen that decides a place</th>
                  <th className="cell w-36 pr-0 text-right">Right winner after asking the voters</th>
                </tr>
              </thead>
              <tbody>
                {CHEATS.map(({ key, name, text }) => {
                  const x = c[key];
                  return (
                    <tr key={key} className="border-b border-line">
                      <th scope="row" className="cell pl-0 text-left font-normal"><b>{name}</b><br /><span className="text-sm text-muted">{text}</span></th>
                      <td className="cell">
                        <span className="flex items-center gap-3">
                          <span className="h-5 flex-1 bg-field"><span className="block h-full rounded-r-[4px] bg-blue" style={{ width: `${(x.caught / x.votes) * 100}%` }} aria-hidden="true" /></span>
                          <b className="w-16 text-right tabular-nums">{share(x.caught, x.votes)}</b>
                        </span>
                      </td>
                      <td className="cell text-right tabular-nums">{x.right} of {x.contests}</td>
                      <td className="cell text-right tabular-nums">{x.seen} of {x.contests}</td>
                      <td className="cell pr-0 text-right tabular-nums">{x.checked} of {x.contests}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </Scroll>
        </div>
        <div className="mt-10 grid gap-x-16 gap-y-6 lg:grid-cols-2">
          <div>
            <h3 className="text-lg">What that means</h3>
            <p className="mt-2 max-w-prose">Against lazy cheats the checks stop at least {Math.floor(least * 100)} of 100 votes. A seller without a mistake gets past all of them. If the order comes in a hurry, the rise gives it away: it showed in {c.flawless.seen} of {c.flawless.contests} such votes, between honest rises that look the same. If it comes slowly, it showed in {c.slow.seen} of {c.slow.contests}. Then only asking the voters of the first places helped. It pointed at the bought name in {c.slow.first} of {c.slow.contests} votes, and at an honest one in {num(data.wronglyFirst)} of {num(data.firsts)}.</p>
          </div>
          <div>
            <h3 className="text-lg">What it costs honest readers</h3>
            <p className="mt-2 max-w-prose">Of {num(data.honest)} honest votes, the checks set {share(data.aside, data.honest)} aside and held {share(data.held, data.honest)}. In the worst single vote it was {share(data.worst, 1)}. Most of them came from people with a throwaway address. Asking about first places costs about two in three voters one more mail.</p>
          </div>
        </div>
        <Notice kind="warning" className="mt-10" title="These are our own tests, not the world">
          The voters are invented, and the same person wrote the checks and the cheats. The last column rests on a guess: {data.answer.honest * 100}% of real readers answer the mail, and {data.answer.seller * 100}% of bought mailboxes. If sellers start to answer, it gets worse. In smaller tests the slow seller was found 5 times of 7 when a fifth of the bought mailboxes answered, and once in 7 when three in ten did. We will put real numbers here when there are any.
        </Notice>
      </section>

      <section className="mt-24 grid gap-x-16 gap-y-6 lg:grid-cols-[minmax(0,4fr)_minmax(0,8fr)]" aria-labelledby="staff">
        <h2 id="staff" className="text-2xl">What the publisher’s staff can do</h2>
        <dl className="border-t-[3px] border-ink">
          {([
            ["Before voting opens", "Set the categories, the names, the dates and the rules. Rules lock with the first possible vote."],
            ["While it runs", "Remove a name, for one of seven fixed reasons. Move the closing date later, never earlier. They see how many people voted, and not who leads. The town, the state and the time zone of the paper stay as they were, because the checks use them."],
            ["After closing", "Bring back a vote or set one aside, for a fixed reason. They see the signs on a vote, not the name it helped. A whole rise or the voters of a first place can only go two days after they were asked, and only if far fewer of them confirmed."],
            ["After the count", "Nothing. Not the votes, not the names, not the order."],
          ] as const).map(([name, text]) => (
            <div key={name} className="grid gap-x-8 gap-y-1 border-b border-line py-4 sm:grid-cols-[13rem_minmax(0,1fr)]"><dt className="font-head text-lg font-extrabold">{name}</dt><dd>{text}</dd></div>
          ))}
        </dl>
      </section>

      <section className="mt-24 grid gap-x-16 gap-y-6 lg:grid-cols-[minmax(0,4fr)_minmax(0,8fr)]" aria-labelledby="record">
        <h2 id="record" className="text-2xl">How a rewrite would show</h2>
        <div className="grid max-w-prose gap-4">
          <p>Every change by staff becomes a line in a public record. Each line carries a mark, twelve letters and digits made from its own text and the mark before it. Change one old line and every mark after it changes too.</p>
          <p>Each voter’s receipt shows the newest mark of that moment. So thousands of people hold a piece of the record, and anyone can look up whether the mark on their receipt is still there.</p>
          <p>With the receipt a voter can also check that their own vote is in, as they gave it.</p>
          <p><b>What it does not protect against:</b> <Link className="link" href="/about">us</Link>. We run the machine that counts. A dishonest owner of Fairest could invent voters, and no page would show it. What anybody can check is their own vote, the marks, and the sums: the publisher can download all votes added up by name, result and reason. There is no list of single votes, because somebody could find a neighbor’s in it.</p>
        </div>
      </section>

      <TryIt title="See it with your own categories" text="A practice run fills a private copy of your ballot with 1,200 invented voters, cheats included." href="/signup?from=how" label="Make a ballot" />
      <p className="mt-8"><Link className="link" href="/sample/count">The count page of our sample town</Link></p>
    </div>
  );
}
