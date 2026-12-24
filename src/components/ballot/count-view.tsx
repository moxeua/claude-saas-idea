import Link from "next/link";
import type { ReactNode } from "react";
import { MIN_SHOWN, REASON_TEXT, type Phase, type Rules } from "@/lib/ballot";
import { moment } from "@/lib/dates";
import { recordText } from "@/lib/record-text";
import { many, num } from "@/lib/words";
import type { CountPage } from "@/server/services/countpage";
import type { PublicBallot } from "@/server/services/public";
import { shortMark } from "@/server/services/record";
import { Rosette, type Pleat } from "../rosette";
import { cx, Scroll } from "../ui";
import { CheckMark, CheckVote } from "./checks";

const KEY: { tone: Pleat; name: string; swatch: string; says: string }[] = [
  { tone: "blue", name: "Counted", swatch: "bg-blue", says: "in the result" },
  { tone: "gold", name: "Held", swatch: "bg-gold", says: "nobody could say, so not in the result" },
  { tone: "red", name: "Set aside", swatch: "striped", says: "not in the result" },
];
const pct = (n: number, all: number) => (all ? (n && (n / all) * 100 < 0.1 ? "under 0.1%" : `${((n / all) * 100).toFixed(1)}%`) : "0%");

function Row({ q, children }: { q: string; children: ReactNode }) {
  return (
    <div className="grid gap-x-10 gap-y-1 border-b border-line py-5 md:grid-cols-[14rem_minmax(0,1fr)]">
      <dt className="font-head text-lg font-extrabold">{q}</dt>
      <dd className="max-w-prose">{children}</dd>
    </div>
  );
}
export const rulesText = (r: Rules): string[] => [
  r.nominations ? `Readers nominate first. The ${r.finalists} most nominated names in each category go on the ballot, after the publisher has checked the list.` : "The publisher put the names on the ballot.",
  r.frequency === "daily" ? "One vote per category and day." : "One vote per category.",
  "One mailbox, one ballot. A vote counts once its mail address is confirmed.",
  r.minCategories > 1 ? `A ballot needs at least ${r.minCategories} categories.` : "A single category is enough.",
  r.places === 1 ? "The first place is announced." : `The first ${r.places === 2 ? "two" : "three"} places are announced.`,
  r.showVotes ? "The number of votes is printed next to each winner." : "The number of votes is not printed next to the winners.",
  { none: "There are no paper votes.", shown: "Paper votes are shown, but do not count.", counted: "Paper votes count, and are shown apart." }[r.paper],
];

/** The page a doubting reader opens. Numbers first, then who decided what, then the record that cannot be rewritten. */
export function CountView({ b, c, where }: { b: Pick<PublicBallot, "ballot" | "publication" | "groups" | "sponsors">; c: CountPage; where: [string, string] | null }) {
  const { ballot, publication } = b;
  const zone = publication.timezone;
  const r = c.result;
  const s = c.sums;
  const all = c.total.voters;
  const of = (tone: Pleat) => (s ? { blue: s.counted, gold: s.held, red: s.aside }[tone as "blue" | "gold" | "red"] : 0);
  const decided = c.staff ? c.staff.kept + c.staff.aside : 0;
  const places = r?.categories.reduce((n, x) => n + x.winners.length, 0) ?? 0;
  const reasons = Object.entries(s?.reasons ?? {}).map(([k, v]) => ({ k, ...v, n: v.aside + v.held })).sort((a, z) => z.n - a.n);
  const paid = [...b.sponsors.map((x) => `${x.name} (whole ballot)`), ...b.groups.flatMap((g) => g.categories.flatMap((x) => [...(x.sponsor ? [`${x.sponsor.name} (sponsor of ${x.name})`] : []), ...x.nominees.filter((n) => n.paid).map((n) => `${n.name} (bigger entry in ${x.name})`)]))];
  return (
    <>
      <section aria-labelledby="numbers" className="mt-10 grid items-center gap-x-14 gap-y-8 md:grid-cols-[17rem_minmax(0,1fr)]">
        <div className="mx-auto w-60 md:w-full">
          <Rosette unfold pleats={72} tails={s ? "blue" : undefined} parts={s ? KEY.map((k) => ({ tone: k.tone, n: of(k.tone) })) : [{ tone: all ? "own" : "blank", n: 1 }]}>
            <text x="50" y="51" textAnchor="middle" fontSize={all > 99_999 ? 10 : 13} fontWeight="800" fontFamily="var(--font-head)" fill="var(--color-ink)">{num(all)}</text>
            <text x="50" y="60" textAnchor="middle" fontSize="6" fill="var(--color-muted)">{all === 1 ? "voter" : "voters"}</text>
          </Rosette>
        </div>
        <div>
          <h2 id="numbers" className="text-2xl">{s ? "What became of every voter" : "So far"}</h2>
          <p className="mt-2 max-w-prose">{all === 1 ? "One mailbox was" : `${num(all)} mailboxes were`} confirmed, and {many(c.total.votes, "vote")} came from {all === 1 ? "it" : "them"}. {s ? `Each voter gets one verdict for the whole ballot, by the same checks${decided ? ` and, for ${num(decided)}, by the publisher` : ""}. Nobody who decides sees whom a voter chose.` : "What was counted, held and set aside is shown once voting has closed, so nobody can try out what gets through."}</p>
          {s && (
            <table className="mt-5 w-full max-w-xl">
              <thead className="sr-only"><tr><th>Verdict</th><th>Voters</th><th>Share</th></tr></thead>
              <tbody>
                {KEY.map((k) => (
                  <tr key={k.name} className="border-t border-line">
                    <th scope="row" className="py-2.5 pr-4 text-left font-normal"><span className={cx("mr-3 inline-block h-4 w-6 align-[-2px]", k.swatch)} aria-hidden="true" /><b>{k.name}</b><span className="block pl-9 text-sm text-muted sm:inline sm:pl-2">{k.tone === "gold" && !r ? "not decided yet" : k.says}</span></th>
                    <td className="py-2.5 text-right font-bold">{num(of(k.tone))}</td>
                    <td className="py-2.5 pl-4 text-right text-muted">{pct(of(k.tone), all)}</td>
                  </tr>
                ))}
                <tr className="border-t-[3px] border-ink"><th scope="row" className="py-2.5 text-left">All voters</th><td className="py-2.5 text-right font-bold">{num(all)}</td><td /></tr>
              </tbody>
            </table>
          )}
          {r && <p className="mt-3 text-sm text-muted">In votes: {num(r.votes.counted)} counted + {num(r.votes.held)} held + {num(r.votes.aside)} set aside{r.votes.removed > 0 && ` + ${num(r.votes.removed)} for names taken off the ballot`} = {num(c.total.votes)}.</p>}
        </div>
      </section>

      <section className="mt-14" aria-labelledby="answers">
        <h2 id="answers" className="mb-2 text-2xl">What readers ask</h2>
        <dl className="border-t-[3px] border-ink">
          {s && (
            <Row q="Why were votes set aside?">
              {reasons.length ? <ul className="space-y-1.5">{reasons.map((x) => <li key={x.k} className="flex justify-between gap-6"><span>{x.k === "staff" ? "Decided by the publisher, see below" : (REASON_TEXT[x.k] ?? "Another reason")}</span><span className="shrink-0 tabular-nums">{num(x.n)}</span></li>)}</ul> : "None were. No check found a reason."}
              {reasons.length > 0 && <p className="mt-3 text-sm text-muted">Counted per voter, by the strongest reason. Set aside and held together. <Link className="link" href="/how-the-count-works">All checks and what they miss</Link></p>}
            </Row>
          )}
          {s && c.staff && (
            <Row q="Did the publisher change anything?">
              {c.staff.kept + c.staff.aside === 0 ? "No voter was kept or set aside by hand." : `${publication.name} kept ${many(c.staff.kept, "voter")} the checks had doubts about, and set aside ${num(c.staff.aside)} more. Whoever decides sees how a vote was cast, never for whom.`}
              {r && ` ${r.staff.places ? `That changed ${num(r.staff.places)} of ${num(places)} places.` : "It changed no place."}`}
              {r && r.heldCategories > 0 && ` In ${many(r.heldCategories, "category", "categories")} the held votes could have changed a place.`}
            </Row>
          )}
          {r && (
            <Row q="Were there sudden rises?">
              {r.rises.deciding ? <>In {many(r.rises.deciding, "case")}, votes for one name came in a short time and decided a place. That can be a business that asked its customers, or votes that were bought. {!r.rises.looked && "The voters were not asked again, and none of these votes were set aside for that."}</> : "No name won its place through a sudden rise."} Votes that were bought slowly, over the whole time, do not show as a rise.
              {r.rises.looked > 0 && (
                <>
                  <p className="mt-3">{r.rises.looked === 1 ? "For one of them" : `For ${num(r.rises.looked)} of them`} the voters were asked by mail whether they had voted, and as many other voters of the same category with them. Those who said yes:</p>
                  <ul className="mt-2 space-y-1.5">
                    {r.rises.looks.map((x, i) => <li key={i} className="border-b border-line pb-1.5">{x.early ? `${num(x.asked + x.othersAsked)} voters were asked, but the publisher finished the count before their two days to answer were over.` : `${num(x.yes)} of ${num(x.asked)} behind the rise, ${num(x.othersYes)} of ${num(x.othersAsked)} others.`} {x.aside ? "Those behind the rise who did not say yes were set aside." : "The votes stayed."}</li>)}
                  </ul>
                </>
              )}
            </Row>
          )}
          {r && (
            <Row q="Did the winners’ voters really vote?">
              {r.firsts.asked === 0 ? "They were not asked." : r.firsts.early === r.firsts.asked ? "Voters of the first places got a mail with that question. But the publisher finished the count before their two days to answer were over, so there is no result." : (
                <>
                  <p>After voting closed, voters of {r.firsts.asked === r.firsts.places ? "every first place" : `${num(r.firsts.asked)} of ${num(r.firsts.places)} first places`}, and others from the same categories, got one mail: did you vote? Bought mailboxes tend not to answer.</p>
                  <ul className="mt-3 space-y-1.5">
                    <li className="border-b border-line pb-1.5">{num(r.firsts.voters.yes)} of {num(r.firsts.voters.asked)} for the first places said yes ({pct(r.firsts.voters.yes, r.firsts.voters.asked)}), and {num(r.firsts.voters.othersYes)} of {num(r.firsts.voters.othersAsked)} others ({pct(r.firsts.voters.othersYes, r.firsts.voters.othersAsked)}). A reader who was asked about several categories is counted in each of them.</li>
                    {(r.firsts.early ?? 0) > 0 && <li>In {many(r.firsts.early!, "category", "categories")} the publisher did not wait until the two days to answer were over.</li>}
                    {r.firsts.same > 0 && <li>In {many(r.firsts.same, "category", "categories")} both answered about equally often.</li>}
                    {r.firsts.fewer > 0 && <li><b>In {many(r.firsts.fewer, "category", "categories")} the voters of the first place answered far less often, and the publisher kept their votes.</b></li>}
                    {r.firsts.unclear > 0 && <li>In {many(r.firsts.unclear, "category", "categories")} too few answered to tell.</li>}
                    {r.firsts.aside > 0 && <li>{r.firsts.aside === 1 ? "One name that came first" : `${num(r.firsts.aside)} names that came first`} lost the votes nobody confirmed.</li>}
                  </ul>
                </>
              )}
            </Row>
          )}
          <Row q="Did anyone pay?">
            {paid.length ? <>These businesses bought something on this ballot: {paid.join("; ")}. It says &ldquo;Paid&rdquo; wherever it shows, and it does not move a name or a vote.</> : "Nobody has bought anything on this ballot."}
            {r && (
              <ul className="mt-3 space-y-1.5">
                <li>{!ballot.rules.showBought ? "The publisher chose not to show how many winners bought something here." : `${num(r.money.bought)} of the ${many(r.money.winners, "first-place business", "first-place businesses")} bought something on this ballot.`}</li>
                <li>{!ballot.rules.showAdvertisers ? "The publisher chose not to show how many winners advertise with them." : r.money.advertisers === null ? "The publisher has not given a list of its advertisers, so we cannot say how many of the winners advertise." : `${num(r.money.advertisers)} of the ${many(r.money.winners, "first-place business", "first-place businesses")} ${r.money.advertisers === 1 ? "is" : "are"} on the list of ${many(r.money.listed ?? 0, "advertiser")} the publisher gave before voting opened. The list is the publisher’s own, and it is matched by name.${r.money.near ? ` For ${r.money.near === 1 ? "one more" : `${num(r.money.near)} more`} a similar name is on the list, and the publisher did not say whether it is the same business.` : ""}`}</li>
              </ul>
            )}
            {!r && (!ballot.rules.showBought || !ballot.rules.showAdvertisers) && <p className="mt-3">{!ballot.rules.showBought && "The publisher chose not to show how many winners bought something here. "}{!ballot.rules.showAdvertisers && "The publisher chose not to show how many winners advertise with them."}</p>}
          </Row>
          {r && ballot.rules.paper !== "none" && <Row q="Paper votes">{many(r.paper.votes, "paper vote")}, entered by {publication.name}. We cannot check them. {ballot.rules.paper === "counted" ? `They count, as the rules said before voting opened. They changed ${many(r.paper.places, "place")}.` : "They do not count."}</Row>}
          <Row q="The rules">
            <ul className="space-y-1.5">{rulesText(ballot.rules).map((x) => <li key={x}>{x}</li>)}</ul>
            <p className="mt-3 text-sm text-muted">They cannot change once voting is open. Voting {c.phase === "vote" ? "closes" : ["settle", "counted", "winners"].includes(c.phase) ? "closed" : "runs"} {ballot.voteUntil ? `${["soon", "nominate", "tidy", "draft"].includes(c.phase) ? "until" : "on"} ${moment(ballot.voteUntil, zone)}` : ""}. The end can move later, never earlier.</p>
          </Row>
        </dl>
      </section>

      {r && ballot.kind === "ballot" && (
        <section className="mt-14" aria-labelledby="per">
          <h2 id="per" className="mb-1 text-2xl">Counted votes per category</h2>
          <p className="mb-4 max-w-prose text-sm text-muted">Under {MIN_SHOWN} votes we show no number, because it could point to single readers.</p>
          <ul className="gap-x-10 sm:columns-2 lg:columns-3">
            {b.groups.flatMap((g) => g.categories).map((x) => { const v = r.categories.find((y) => y.id === x.id)?.votes ?? -1; return <li key={x.id} className="flex break-inside-avoid justify-between gap-4 border-b border-line py-1.5 text-sm"><span>{x.name}</span><span className="shrink-0 tabular-nums">{v < 0 ? `under ${MIN_SHOWN}` : num(v)}</span></li>; })}
          </ul>
        </section>
      )}

      {where && (
        <section className="mt-14 grid gap-x-10 gap-y-8 md:grid-cols-2" aria-label="Check it yourself">
          <CheckVote where={where} />
          <CheckMark where={where} />
        </section>
      )}

      <section className="mt-14" aria-labelledby="record">
        <h2 id="record" className="text-2xl">The record</h2>
        <p className="mt-2 max-w-prose">Everything done to this ballot since it went online. The publisher cannot take a line out or change one. Each line carries a mark made from the line before, and every voter’s receipt shows the newest mark of that moment. So if anybody else changed a line, us included, voters who kept their receipt could notice.</p>
        {c.broken !== null && <p role="alert" className="mt-4 border-t-3 border-red bg-red-wash px-4 py-3 font-semibold">The record is broken at line {c.broken}. A line was changed or removed. Do not trust what stands below, and please tell us.</p>}
        <Scroll label="The record" className="mt-5 border-t-[3px] border-ink">
          <table className="w-full min-w-2xl text-sm">
            <thead><tr className="border-b border-line text-left"><th className="cell pl-0">Line</th><th className="cell">When</th><th className="cell">Who</th><th className="cell">What</th><th className="cell">Mark</th></tr></thead>
            <tbody>
              {c.lines.map((l) => (
                <tr key={l.line} className="border-b border-line">
                  <td className="cell pl-0 text-muted">{l.line}</td>
                  <td className="cell whitespace-nowrap">{moment(l.at, zone)}</td>
                  <td className="cell whitespace-nowrap">{l.who}</td>
                  <td className="cell">{recordText(l.action, l.detail)}</td>
                  <td className="cell font-mono text-xs">{shortMark(l.mark)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Scroll>
        {c.respelled.length > 0 && <p className="mt-4 max-w-prose text-sm">Spellings that were put right while voting was open: {c.respelled.map((x) => `${x.from} is now ${x.to} (${x.category})`).join("; ")}.</p>}
        {!c.lines.length && <p className="mt-3 text-muted">The record starts when the ballot goes online.</p>}
      </section>
      <p className="mt-10 max-w-prose text-sm text-muted">What this page cannot promise: a careful seller with many real mailboxes can still slip through, and we say how much we miss in <Link className="link" href="/how-the-count-works">how the count works</Link>. Names of voters are never shown to anyone here.</p>
    </>
  );
}
export const phaseLead: Partial<Record<Phase, string>> = {
  settle: "Voting has closed. The publisher is looking at voters the checks had doubts about. Nobody can see who is ahead until the count is finished.",
  counted: "The count is finished and locked. The winners are not public yet.",
};
