import Link from "next/link";
import { cx, PageTitle, Scroll } from "@/components/ui";
import { num } from "@/lib/words";
import { funnel } from "@/server/services/admin";
import { requireAdmin } from "@/server/session";

const DAYS = [7, 30, 90, 365];

export default async function FunnelPage({ searchParams }: { searchParams: Promise<{ days?: string }> }) {
  await requireAdmin();
  const asked = Number((await searchParams).days);
  const days = DAYS.includes(asked) ? asked : 30;
  const { steps, visitors, tools } = await funnel(days);
  const top = Math.max(...steps.map((s) => s.n), 1);
  return (
    <>
      <PageTitle lead={`Publishers who signed up in the last ${days} days, and how far they got.`} action={<nav aria-label="Period" className="flex gap-2">{DAYS.map((d) => <Link key={d} href={`/admin?days=${d}`} aria-current={d === days ? "page" : undefined} className={cx("inline-flex min-h-9 items-center rounded border px-3 text-sm font-semibold", d === days ? "border-blue bg-blue text-paper" : "border-edge")}>{d} days</Link>)}</nav>}>Funnel</PageTitle>
      <ol className="border-t-[3px] border-ink">
        {steps.map((s, i) => (
          <li key={s.key} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-1 border-b border-line py-2 sm:grid-cols-[14rem_minmax(0,1fr)_14rem]">
            <span>{s.label}</span>
            <span className="order-last col-span-2 h-4 max-sm:h-2 sm:order-none sm:col-span-1" aria-hidden="true"><span className="block h-full rounded-r-[4px] bg-blue" style={{ width: `${(s.n / top) * 100}%` }} /></span>
            <span className="text-sm tabular-nums"><b className="text-base">{num(s.n)}</b>{i > 0 && steps[i - 1]!.n > 0 && <span className="text-muted"> {Math.round((s.n / steps[i - 1]!.n) * 100)}% of the step before</span>}</span>
          </li>
        ))}
      </ol>
      <div className="grid gap-10 lg:grid-cols-2">
        <Count title="Visitors per page" note="A visitor counts once a day." rows={visitors.map((v) => [v.path ?? "", v.n])} />
        <Count title="Free tools used" note="Visitors per day." rows={tools.map((t) => [t.path ?? "", t.n])} />
      </div>
    </>
  );
}
function Count({ title, note, rows }: { title: string; note: string; rows: [string, number][] }) {
  return (
    <section>
      <h2 className="text-lg">{title}</h2>
      <p className="text-sm text-muted">{note}</p>
      {rows.length ? <Scroll label={title} className="mt-3"><table className="w-full text-sm"><tbody>{rows.map(([k, n]) => <tr key={k} className="border-b border-line"><th scope="row" className="cell pl-0 font-normal">{k}</th><td className="cell pr-0 text-right font-semibold">{num(n)}</td></tr>)}</tbody></table></Scroll> : <p className="mt-3 text-muted">Nothing in this period.</p>}
    </section>
  );
}
