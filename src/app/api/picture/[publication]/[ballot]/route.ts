import { PLACE } from "@/components/ballot/winners";
import { readable } from "@/lib/colour";
import { longDate } from "@/lib/dates";
import { env } from "@/server/env";
import { picture, SHAPES, type Shape } from "@/server/picture";
import { loadPublic, phaseNow } from "@/server/services/public";

/** Pictures to post: for the ballot, for one entry, and for a winner. Only what is public already. */
export async function GET(request: Request, { params }: { params: Promise<{ publication: string; ballot: string }> }) {
  const p = await params;
  const b = await loadPublic(p.publication, p.ballot);
  if (!b || b.ballot.removedAt) return new Response(null, { status: 404 });
  const q = new URL(request.url).searchParams;
  const shape = (Object.hasOwn(SHAPES, q.get("shape") ?? "") ? q.get("shape") : "wide") as Shape;
  const phase = phaseNow(b.ballot);
  const colour = readable(b.publication.color);
  const foot = `${new URL(env().APP_URL).host}/${b.publication.slug}/${b.ballot.slug}`;
  const until = b.ballot.voteUntil ? longDate(b.ballot.voteUntil, b.publication.timezone) : "";
  const say = phase === "vote" ? `Vote until ${until}` : phase === "nominate" ? "Nominate now" : phase === "winners" ? "See the winners" : `By the readers of ${b.publication.name}`;
  const id = q.get("n");
  if (!id) return picture({ shape, colour, top: b.publication.name, big: b.ballot.title, small: say, foot });
  for (const c of b.groups.flatMap((g) => g.categories)) {
    const n = c.nominees.find((x) => x.id === id);
    if (!n) continue;
    const place = phase === "winners" ? b.ballot.result?.categories.find((x) => x.id === c.id)?.winners.find((w) => w.nomineeId === id)?.place : undefined;
    const file = q.has("download") ? `${n.name.replace(/[^\w-]+/g, "-")}-${shape}.png` : undefined;
    return picture({ shape, colour: place === 2 ? "#c4232f" : place === 3 ? "#d99a05" : colour, top: b.ballot.title, big: n.name, small: place ? `${PLACE[place]} place: ${c.name}` : phase === "vote" ? `Vote for us: ${c.name}` : `Nominated: ${c.name}`, foot, file });
  }
  return new Response(null, { status: 404 });
}
