import { REASON_TEXT, REMOVE_REASONS, KEEP_REASONS, ASIDE_REASONS } from "./ballot";
import { many, num } from "./words";

type Detail = Record<string, string | number | boolean | null>;
const reasonOf = (d: Detail) => {
  const all: Record<string, string> = { ...REMOVE_REASONS, ...KEEP_REASONS, ...ASIDE_REASONS, ...REASON_TEXT };
  return all[String(d.reason)]?.replace(/^./, (c) => c.toLowerCase()) ?? "";
};
const n = (d: Detail, key: string) => Number(d[key] ?? 0);
const DATE = { nominations_end: "The end of nominations", voting_starts: "The start of voting", voting_ends: "The end of voting" } as Record<string, string>;
const SOLD = { entry: "A bigger entry was sold", category: "A category sponsor was sold", ballot: "A ballot sponsor was sold", winner: "A winner package was sold, after the count" } as Record<string, string>;

/** One line of the public record as a sentence. Numbers and listed reasons only, never a name. */
export function recordText(action: string, d: Detail): string {
  switch (action) {
    case "published": return `Put the ballot online. Voting closes on ${d.closes}.`;
    case "rules_changed": return "Changed the rules before voting opened.";
    case "date": return d.from ? `${DATE[String(d.which)] ?? "A date"} moved from ${d.from} to ${d.to}.` : `${DATE[String(d.which)] ?? "A date"} was set to ${d.to}.`;
    case "categories": return `Changed the categories. There are ${num(n(d, "categories"))} now.`;
    case "added": return `Added a name in ${d.category}.`;
    case "joined": return `Joined ${many(n(d, "names"), "spelling")} of one name in ${d.category}${d.nominations ? `. Together they have ${many(n(d, "nominations"), "nomination")}` : ""}.`;
    case "respelled": return `Put the spelling of a name right in ${d.category}.`;
    case "moved": return `Moved a name from ${d.from} to ${d.to}.`;
    case "removed": return `Took a name off in ${d.category}: ${reasonOf(d)}.`;
    case "restored": return `Put a name back in ${d.category}.`;
    case "finalists": return `Took the most nominated names forward: ${num(n(d, "on"))} on the ballot, ${num(n(d, "off"))} not.`;
    case "names_ready": return `Approved the list of names in ${many(n(d, "categories"), "category", "categories")}.${n(d, "dropped") ? ` ${many(n(d, "dropped"), "category", "categories")} without names left the ballot.` : ""}`;
    case "advertisers": return `Gave a list of ${many(n(d, "names"), "advertiser")}. It cannot change after voting opens.`;
    case "opened": return `Voting opened with ${many(n(d, "names"), "name")}. The rules are fixed from here. Voting closes on ${d.closes}.`;
    case "closed": return "Voting closed.";
    case "kept": return `Kept ${many(n(d, "voters"), "voter")}: ${reasonOf(d)}.`;
    case "set_aside": return `Set aside ${many(n(d, "voters"), "voter")}: ${reasonOf(d)}.`;
    case "erased": return `Erased the address of ${many(n(d, "voters"), "voter")} on request. The votes stay as they were.`;
    case "undone": return `Took back a decision about ${many(n(d, "voters"), "voter")}.`;
    case "looked": return `Asked everybody who voted in a category with a rise whether they had voted: ${many(n(d, "asked"), "voter")}.`;
    case "rise_left": return "Looked at a rise and left the votes as they are.";
    case "rise_aside": return `Set aside ${many(n(d, "voters"), "voter")} of a rise who did not confirm.`;
    case "firsts_looked": return n(d, "asked") ? `Asked voters of ${many(n(d, "places"), "first place")}, and others from the same categories, whether they had voted: ${many(n(d, "asked"), "mail")}.` : "Another name came first now. Its voters had been asked before.";
    case "rest_looked": return `Asked everybody else in a category whose first place had few confirmations: ${many(n(d, "asked"), "voter")}.`;
    case "first_left": return "Looked at a first place and left the votes as they are.";
    case "first_aside": return `Set aside ${many(n(d, "voters"), "voter")} of a first place who did not confirm.`;
    case "paper": return `Entered paper votes in ${d.category}: ${n(d, "change") > 0 ? "+" : ""}${num(n(d, "change"))}.`;
    case "sold": return `${SOLD[String(d.kind)] ?? "Something was sold"}${d.late ? " while people voted and paid after the count" : ""}.`;
    case "sale_undone": return "A sale was taken back.";
    case "finished": return `Finished the count: ${many(n(d, "counted"), "voter")} counted, ${num(n(d, "held"))} held, ${num(n(d, "aside"))} set aside. Nothing can change from here.`;
    case "winners": return "Published the winners.";
    case "taken_down": return "Took the ballot offline.";
    case "put_back": return "Put the ballot back online.";
    default: return action.replaceAll("_", " ");
  }
}
