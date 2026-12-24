import { clientIp, limit } from "@/server/limits";
import { countUp, loadPublic } from "@/server/services/public";

/** Somebody followed the link of a bigger entry. A number per day, no person. */
export async function POST(_: Request, { params }: { params: Promise<{ publication: string; ballot: string; nominee: string }> }) {
  const p = await params;
  try {
    await limit(`seen:${await clientIp()}`, 120, 600);
    const b = await loadPublic(p.publication, p.ballot);
    if (b?.groups.some((g) => g.categories.some((c) => c.nominees.some((n) => n.id === p.nominee && n.link)))) await countUp(b.ballot, b.publication.timezone, "link_clicked", p.nominee);
  } catch { /* Counting is never worth an error. */ }
  return new Response(null, { status: 204 });
}
