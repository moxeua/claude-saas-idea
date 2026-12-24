import type { Metadata } from "next";
import Link from "next/link";
import { Notice, Scroll, Tag } from "@/components/ui";
import { SecondLook } from "@/components/site/second-look";
import { TryIt } from "@/components/site/article";
import { num } from "@/lib/words";
import data from "@/site/measured.json";

export const metadata: Metadata = { title: "How the count works", description: "Every check a vote goes through, what staff can change, what stays public, and how many bought votes still get through. In numbers.", alternates: { canonical: "/how-the-count-works" } };

const share = (part: number, all: number) => {
  const p = (part / all) * 100;
  return p === 0 || p === 100 ? `${p}%` : `${p.toFixed(1)}%`;
};

const PATH: [string, string][] = [
  ["A reader votes", "The choices, the mailbox, and how the ballot was sent: connection, kind of device, clock, and how long it took."],
  ["The mailbox answers", "We mail six digits. Without them the vote does not exist. One mailbox has one ballot, also when somebody adds dots or a plus sign."],
  ["The checks run", "Again and again until the end, because the ninth vote from one tablet changes how the first eight look."],
  ["Voting closes", "The editor goes through the votes on hold and the sudden rises, without seeing which name they helped or who is ahead."],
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
  { key: "flawless", name: "A patient seller without a mistake", text: "Real mailboxes, local connections, human pace" },
];

export default function HowPage() {
  const c = data.cheats;
  const easy = CHEATS.filter((x) => x.key !== "careful" && x.key !== "flawless").map((x) => c[x.key]);
  const least = Math.min(...easy.map((x) => x.caught / x.votes));
  return (
    <div className="mx-auto max-w-6xl px-4 pt-12 sm:px-6 sm:pt-16">
      <h1 className="max-w-2xl text-3xl sm:text-4xl">How the count works</h1>
      <p className="mt-4 max-w-prose text-lg">You can show this page to anyone who doubts a result. It says what we check, what your staff can change, and how much still gets past us.</p>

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
          <h2 id="rises" className="text-2xl">Sudden rises, and the second look</h2>
          <p className="mt-4 max-w-prose">Somebody who buys a win needs many votes in a short time. We look for every name that suddenly gets far more than its usual share, if that decides a first, second or third place.</p>
          <p className="mt-3 max-w-prose">A rise proves nothing. A bakery that mails its customers looks just the same. In our tests an honest vote with thirty categories had about {Math.round(data.rises / data.contests)} of them.</p>
          <p className="mt-3 max-w-prose">So the publisher can ask. The voters behind the rise get one question by mail, “Did you vote?”, and so do as many other voters from the same category. What matters is only whether one side answers far less than the other.</p>
          <p className="mt-3 max-w-prose">The count page says how many rises there were, how many were looked at, and what came out. A publisher who never asks leaves a line that says so.</p>
        </div>
        <SecondLook />
      </section>

      <section id="misses" className="mt-24 scroll-mt-8" aria-labelledby="misses-title">
        <h2 id="misses-title" className="max-w-2xl text-2xl sm:text-3xl">How much gets through</h2>
        <p className="mt-4 max-w-prose">We built seven kinds of cheats and set them on {num(data.contests)} invented ballots, {num(data.contests / 8)} without any cheat and {num(c.script.contests)} for each kind. In every one, the cheat bought enough votes to win if nobody checks.</p>
        <div className="mt-8 border-t-[3px] border-ink">
          <Scroll label="Share of cheated votes that the checks stopped">
            <table className="w-full min-w-3xl">
              <thead>
                <tr className="border-b border-line text-left text-sm">
                  <th className="cell pl-0">Who cheats</th>
                  <th className="cell w-80">Votes stopped by the checks alone</th>
                  <th className="cell w-36 text-right">Right winner after the checks</th>
                  <th className="cell w-36 pr-0 text-right">Rise seen that decides a place</th>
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
                      <td className="cell pr-0 text-right tabular-nums">{x.seen} of {x.contests}</td>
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
            <p className="mt-2 max-w-prose">Against lazy cheats the checks stop at least {Math.floor(least * 100)} of 100 votes. A patient seller gets past all of them. Then only the rise gives the order away: it showed in {c.flawless.seen} of {c.flawless.contests} such votes, between honest rises that look the same, and it takes a second look to tell them apart.</p>
          </div>
          <div>
            <h3 className="text-lg">What it costs honest readers</h3>
            <p className="mt-2 max-w-prose">Of {num(data.honest)} honest votes, the checks set {share(data.aside, data.honest)} aside and held {share(data.held, data.honest)}. In the worst single vote it was {share(data.worst, 1)}. Most of them came from people with a throwaway address.</p>
          </div>
        </div>
        <Notice kind="warning" className="mt-10" title="These are our own tests, not the world">
          The voters are invented, and the same person wrote the checks and the cheats. For second looks we assumed that {data.answer.honest * 100}% of real readers answer and {data.answer.seller * 100}% of bought mailboxes. Under that assumption the second look picked out the seller {c.flawless.agreed} times out of {c.flawless.seen}. If sellers start to answer, it gets worse: in an earlier test the right winner came out 7 times of 10 when a fifth of bought mailboxes answered, and never when three in ten did. We will put real numbers here when there are any.
        </Notice>
      </section>

      <section className="mt-24 grid gap-x-16 gap-y-6 lg:grid-cols-[minmax(0,4fr)_minmax(0,8fr)]" aria-labelledby="staff">
        <h2 id="staff" className="text-2xl">What the publisher’s staff can do</h2>
        <dl className="border-t-[3px] border-ink">
          {([
            ["Before voting opens", "Set the categories, the names, the dates and the rules. Rules lock with the first possible vote."],
            ["While it runs", "Remove a name, for one of seven fixed reasons. Move the closing date later, never earlier. They see how many people voted, and not who leads."],
            ["After closing", "Bring back a vote or set one aside, for a fixed reason. They see the signs on a vote, not the name it helped."],
            ["After the count", "Nothing. Not the votes, not the names, not the order."],
          ] as const).map(([name, text]) => (
            <div key={name} className="grid gap-x-8 gap-y-1 border-b border-line py-4 sm:grid-cols-[13rem_minmax(0,1fr)]"><dt className="font-head text-lg font-extrabold">{name}</dt><dd>{text}</dd></div>
          ))}
        </dl>
      </section>

      <section className="mt-24 grid gap-x-16 gap-y-6 lg:grid-cols-[minmax(0,4fr)_minmax(0,8fr)]" aria-labelledby="record">
        <h2 id="record" className="text-2xl">Why nobody can rewrite it later</h2>
        <div className="grid max-w-prose gap-4">
          <p>Every change by staff becomes a line in a public record. Each line carries a mark, twelve letters and digits made from its own text and the mark before it. Change one old line and every mark after it changes too.</p>
          <p>Each voter’s receipt shows the newest mark of that moment. So thousands of people hold a piece of the record, and anyone can look up whether the mark on their receipt is still there.</p>
          <p>With the receipt a voter can also check that their own vote is in, as they gave it.</p>
          <p><b>What it does not protect against:</b> us. We run the machine that counts. A dishonest owner of Fairest could invent voters, and no page would show it. If that worries you, ask the publisher for the list of all votes. It has every vote with its result and its reason, without addresses, and you can add it up yourself.</p>
        </div>
      </section>

      <TryIt title="See it with your own categories" text="A practice run fills a private copy of your ballot with 1,200 invented voters, cheats included." href="/signup?from=how" label="Make a ballot" />
      <p className="mt-8"><Link className="link" href="/sample/count">The count page of our sample town</Link></p>
    </div>
  );
}
