import "server-only";
import { shuffled } from "@/lib/ballot";
import { moment } from "@/lib/dates";
import { env } from "@/server/env";
import { phaseNow, type PublicBallot } from "@/server/services/public";
import { knownVoter, optInText } from "@/server/services/voting";
import { orderSeed } from "@/server/visit";
import { pathOf } from "./frame";

/** Only what the form needs leaves the server. */
export async function ballotForm(b: PublicBallot, preview: boolean, embedded = false) {
  const now = phaseNow(b.ballot);
  const phase: "nominate" | "vote" = now === "nominate" || (now === "draft" && b.ballot.rules.nominations) ? "nominate" : "vote";
  const seed = await orderSeed(b.ballot.id);
  return {
    where: [b.publication.slug, b.ballot.slug] as [string, string],
    ballotId: b.ballot.id,
    title: b.ballot.title,
    paper: b.publication.name,
    phase,
    groups: b.groups.map((g) => ({ id: g.id, name: g.name, categories: g.categories.map((c) => ({ id: c.id, name: c.name, sponsor: c.sponsor, nominees: shuffled(c.nominees, seed).map(({ id, name, about, link, imageId, paid }) => ({ id, name, about, link, imageId, paid })) })).filter((c) => phase === "nominate" || preview || c.nominees.length) })).filter((g) => g.categories.length),
    min: b.ballot.rules.minCategories,
    daily: b.ballot.rules.frequency === "daily",
    known: preview ? null : await knownVoter(b, phase),
    optIn: optInText(b.publication.name),
    url: env().APP_URL + pathOf(b),
    closes: phase === "vote" ? (b.ballot.voteUntil ? moment(b.ballot.voteUntil, b.publication.timezone) : "closing time") : b.ballot.nominateUntil ? moment(b.ballot.nominateUntil, b.publication.timezone) : "the end of nominations",
    embedded,
    preview,
    poll: b.ballot.kind === "poll",
  };
}
