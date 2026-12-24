import { list, many } from "./words";

/** What a publisher answers, and the rules that follow from it. Plain words, no prize draw. */
export interface RulesInput {
  title: string;
  paper: string;
  area: string;
  contact: string;
  /** Days as yyyy-mm-dd, or empty. */
  nominateFrom: string;
  nominateUntil: string;
  voteFrom: string;
  voteUntil: string;
  nominations: boolean;
  finalists: number;
  frequency: "once" | "daily";
  minCategories: number;
  places: 1 | 2 | 3;
  staff: "excluded" | "allowed";
  selling: boolean;
  confirm: boolean;
}

const day = (d: string) => (/^\d{4}-\d\d-\d\d$/.test(d) ? new Date(`${d}T12:00:00Z`).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric", timeZone: "UTC" }) : "[date]");
const or = (v: string, gap: string) => v.trim() || `[${gap}]`;

export function rulesText(i: RulesInput): string {
  const [title, paper, area, contact] = [or(i.title, "name of the vote"), or(i.paper, "name of your paper"), or(i.area, "your area"), or(i.contact, "your email address")];
  const place = ["the winner", "first and second place", "first, second and third place"][i.places - 1]!;
  const sections: [string, string[]][] = [
    ["Who runs it", [`${title} is run by ${paper}. Questions and complaints go to ${contact}.`]],
    ["What can win", [
      `Businesses, organizations and people that serve ${area}. A business that has closed, or that does not serve ${area}, can be taken off the ballot.`,
      i.staff === "excluded" ? `${paper}, its staff and the people they live with cannot be nominated.` : `Staff of ${paper} can be nominated. If one of them wins, we say so next to the name.`,
      "Nobody has to pay, advertise or sign up to be nominated or to win.",
    ]],
    ...(i.nominations ? [["Nominations", [
      `Readers can nominate from ${day(i.nominateFrom)} to ${day(i.nominateUntil)}.`,
      `The ${i.finalists} most nominated names in each category go on the ballot. We join different spellings of the same name, and we can move a name to the category where it belongs.`,
    ]] as [string, string[]]] : []),
    ["Voting", [
      `Voting runs from ${day(i.voteFrom)} to ${day(i.voteUntil)}, on the page we announce.`,
      i.frequency === "once" ? "Every reader has one vote in each category. A second ballot from the same person does not count." : "Every reader has one vote in each category per day. More ballots from the same person on one day do not count.",
      ...(i.minCategories > 1 ? [`A ballot counts if at least ${i.minCategories} categories are filled in.`] : []),
      ...(i.confirm ? ["Every reader confirms an email address. A vote that is not confirmed does not count."] : []),
      "Asking customers, friends and neighbors to vote is welcome. Voting for them is not.",
    ]],
    ["Votes that do not count", [
      `Votes made by a program, bought votes, votes from throwaway mail addresses, and votes that one person gives under several names.`,
      `Offering money, discounts or gifts for a vote. We can take a name off the ballot if its owner did that.`,
      `${paper} decides which votes these are, and says how many there were when the winners are published.`,
    ]],
    ["Winners", [
      `Whoever has the most votes that count wins. We publish ${place} in each category. Names with the same number of votes share a place.`,
      "A category with very few votes can be left out. If so, we say it.",
      "The results are opinions of our readers. They are not a test of quality.",
    ]],
    ...(i.selling ? [["What money can buy", [
      "Businesses can buy a larger entry on the ballot, or sponsor a category. Both are marked as paid.",
      "Neither adds votes, changes the order of names, or keeps anyone else out.",
    ]] as [string, string[]]] : []),
    ["Changes", ["If something forces us to change these rules or the dates, we publish the change and the reason on the same page."]],
  ];
  return [`Rules of ${title}`, ...sections.map(([head, lines], n) => `${n + 1}. ${head}\n${lines.join("\n")}`)].join("\n\n") + "\n";
}

/** The gaps a publisher still has to fill in. */
export const rulesGaps = (text: string) => [...new Set([...text.matchAll(/\[([^\]]+)\]/g)].map((m) => m[1]!))];
export const gapsText = (gaps: string[]) => (gaps.length ? `${many(gaps.length, "gap")} left: ${list(gaps)}` : "Nothing left to fill in");
