/** What a ballot is and which part of its life it is in. Shared by the pages and the server. */

export type Phase = "draft" | "soon" | "nominate" | "tidy" | "vote" | "settle" | "counted" | "winners";

export interface Rules {
  nominations: boolean;
  frequency: "once" | "daily";
  /** Categories a reader has to fill in before a vote is taken. */
  minCategories: number;
  /** How many places are announced in each category. */
  places: 1 | 2 | 3;
  /** Print the number of votes next to each winner. */
  showVotes: boolean;
  /** With nominations: how many names go on to the vote. */
  finalists: number;
  paper: "none" | "shown" | "counted";
  /** The two money lines of the count page. */
  showBought: boolean;
  showAdvertisers: boolean;
}

export const DEFAULT_RULES: Rules = { nominations: true, frequency: "once", minCategories: 5, places: 3, showVotes: false, finalists: 5, paper: "none", showBought: true, showAdvertisers: true };

export interface Dates {
  nominateFrom: Date | null;
  nominateUntil: Date | null;
  voteFrom: Date | null;
  voteUntil: Date | null;
}
export interface Life extends Dates {
  rules: Pick<Rules, "nominations">;
  publishedAt: Date | null;
  namesReadyAt: Date | null;
  finishedAt: Date | null;
  winnersAt: Date | null;
}

export function phaseOf(b: Life, now = new Date()): Phase {
  if (b.winnersAt) return "winners";
  if (b.finishedAt) return "counted";
  if (!b.publishedAt || !b.voteFrom || !b.voteUntil) return "draft";
  if (now >= b.voteUntil) return "settle";
  if (b.rules.nominations && b.nominateFrom && b.nominateUntil) {
    if (now < b.nominateFrom) return "soon";
    if (now < b.nominateUntil) return "nominate";
    // Voting waits until a person has looked at the names.
    if (!b.namesReadyAt) return "tidy";
    return now < b.voteFrom ? "tidy" : "vote";
  }
  return now < b.voteFrom ? "soon" : "vote";
}

/** The rules cannot change from the moment the first vote could arrive. */
export const rulesLocked = (p: Phase) => p === "vote" || p === "settle" || p === "counted" || p === "winners";

export const PHASE_NAMES: Record<Phase, string> = { draft: "Draft", soon: "Opens soon", nominate: "Nominations", tidy: "Tidying up", vote: "Voting", settle: "Last checks", counted: "Counted", winners: "Winners" };

/** Reasons staff can give. Fixed, because they are published. */
export const REMOVE_REASONS = { closed: "The business has closed", asked: "The business or person asked not to be listed", twice: "Listed twice", place: "Outside the area of this vote", category: "In the wrong category", not_real: "Not a real business or person", rude: "Offensive or unlawful" } as const;
export const KEEP_REASONS = { known: "We know this reader", spoke: "The reader confirmed it to us", household: "People who share a device or a connection", travel: "A reader who was away" } as const;
export const ASIDE_REASONS = { not_reader: "Not a reader of ours", admitted: "The voter told us the vote was not theirs", no_answer: "Part of a sudden rise and did not confirm", pattern: "Clearly the same person as other voters" } as const;
export type RemoveReason = keyof typeof REMOVE_REASONS;
export type KeepReason = keyof typeof KEEP_REASONS;
export type AsideReason = keyof typeof ASIDE_REASONS;

/** What the automatic checks can say, in the words of the count page. */
export const REASON_TEXT: Record<string, string> = {
  same_mailbox: "The same mailbox again",
  throwaway_mail: "A throwaway mail address",
  same_device: "Many voters on one device",
  twin_devices: "Many voters on one connection with identical devices",
  crowded_network: "Many voters on one connection",
  data_center: "Sent from a data center, not a home or phone",
  private_domain: "Many addresses at one unusual mail domain",
  rushed: "Filled in faster than a person can read",
  abroad: "Sent from another country",
  wrong_clock: "The device’s clock belongs to another part of the world",
  out_of_region: "Sent from another state or region",
  night: "Sent in the middle of the night",
  steady_rhythm: "Votes arrived at even intervals, like a machine",
  mailbox_pattern: "Mail addresses made to one pattern",
  copied_ballot: "The same long ballot, copied",
  crowd: "Several of these together, for the same name",
};

export const MIN_SHOWN = 20;

const RESERVED = new Set("about account admin api app assets backtest ballot ballots badge blog brand categories check compare contact count dashboard data demo docs dpa embed error example examples features forgot fairest guides health help home images invite legal login logout maintenance method new news pages poll polls press pricing privacy public ready report reset robots sample security sell shop shops signup site sitemap static status support terms tools unsubscribe v verify vote votes well-known widget winners www".split(" "));
export function slugFrom(text: string, max = 40): string {
  return text.normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/&/g, " and ").replace(/['’]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, max).replace(/-+$/, "");
}
export const reservedSlug = (slug: string) => RESERVED.has(slug);

/** A stable order that differs per reader and knows nothing about who paid. */
export function shuffled<T extends { id: string }>(items: T[], seed: string): T[] {
  const weight = (id: string) => {
    let h = 2166136261;
    for (const c of `${seed}|${id}`) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
    h ^= h >>> 13; h = Math.imul(h, 0x5bd1e995); h ^= h >>> 15;
    return h >>> 0;
  };
  return [...items].sort((a, b) => weight(a.id) - weight(b.id) || (a.id < b.id ? -1 : 1));
}
