import type { Metadata } from "next";
import Link from "next/link";
import { Orders, Shops } from "@/components/desk/selling";
import { PageTitle } from "@/components/ui";
import { PHASE_NAMES } from "@/lib/ballot";
import { orderLines, shopLines } from "@/server/lines";
import { listBallots } from "@/server/services/ballots";
import { requireContext } from "@/server/session";

export const metadata: Metadata = { title: "Businesses" };

export default async function ShopsPage() {
  const { workspace, role } = await requireContext();
  const [shops, orders, ballots] = await Promise.all([shopLines(workspace.id), orderLines(workspace.id), role === "seller" ? listBallots(workspace.id) : []]);
  const waiting = shops.filter((s) => s.state === "waiting");
  const open = orders.filter((o) => (o.status === "reserved" && !o.ranOut) || o.status === "late");
  return (
    <>
      <PageTitle lead="Everybody who asked for their page or bought something, on all ballots.">Businesses</PageTitle>
      {waiting.length > 0 && <section><h2 className="mb-3 text-xl">Is this their business?</h2><Shops rows={waiting} several /></section>}
      {open.length > 0 && <section><h2 className="mb-3 text-xl">Orders to look after</h2><Orders rows={open} several /></section>}
      {ballots.length > 0 && <section><h2 className="mb-3 text-xl">Ballots you sell on</h2><ul className="border-t-[3px] border-ink">{ballots.filter((b) => b.ballot.kind === "ballot").map((b) => <li key={b.ballot.id} className="border-b border-line py-3"><Link className="link font-semibold" href={`/app/ballots/${b.ballot.id}/selling`}>{b.ballot.title}</Link> <span className="text-sm text-muted">{PHASE_NAMES[b.phase]}</span></li>)}</ul></section>}
      <section><h2 className="mb-3 text-xl">All businesses</h2><Shops rows={shops.filter((s) => s.state !== "waiting")} several /></section>
      <section><h2 className="mb-3 text-xl">All orders</h2><Orders rows={orders.filter((o) => !open.includes(o))} several /></section>
    </>
  );
}
