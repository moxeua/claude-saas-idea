import Link from "next/link";
import { cx, PageTitle, Scroll, Sheet } from "@/components/ui";
import { percent } from "@/lib/ledger";
import { funnel } from "@/server/services/admin";
import { requireAdmin } from "@/server/session";

const DAYS = [7, 30, 90];

export default async function FunnelPage({ searchParams }: { searchParams: Promise<{ days?: string }> }) {
  await requireAdmin();
  const asked = Number((await searchParams).days);
  const days = DAYS.includes(asked) ? asked : 30;
  const { steps, visitors, tools } = await funnel(days);
  const top = steps[0]!.n;
  return (
    <>
      <PageTitle
        lead={`Workspaces created in the last ${days} days, and how far they got.`}
        action={
          <nav aria-label="Period" className="flex gap-2">
            {DAYS.map((d) => (
              <Link key={d} href={`/admin?days=${d}`} aria-current={d === days ? "true" : undefined} className={cx("inline-flex min-h-10 items-center rounded border px-3.5 text-sm font-semibold", d === days ? "border-ink bg-ink text-white" : "border-edge bg-white")}>
                {d} days
              </Link>
            ))}
          </nav>
        }
      >
        Funnel
      </PageTitle>
      <Sheet>
        <ol className="grid gap-3">
          {steps.map((s, i) => (
            <li key={s.key} className="grid items-center gap-x-4 gap-y-1 sm:grid-cols-[13rem_minmax(0,1fr)_9rem]">
              <span>{s.label}</span>
              <span className="h-5 bg-desk-deep" aria-hidden="true">
                <span className="block h-full bg-action" style={{ width: top ? `${(s.n / top) * 100}%` : 0 }} />
              </span>
              <span className="text-sm tabular-nums">
                <b className="text-base">{s.n}</b>
                {i > 0 && steps[i - 1]!.n > 0 && <span className="text-muted"> {percent(s.n / steps[i - 1]!.n)} of the step before</span>}
              </span>
            </li>
          ))}
        </ol>
      </Sheet>
      <div className="grid gap-7 lg:grid-cols-2">
        <Count title="Visitors per page" note="A visitor counts once a day." rows={visitors.map((v) => [v.path ?? "", v.n])} />
        <Count title="Free tools" note="Started and finished, visitors per day." rows={tools.map((t) => [`${t.path} ${t.name === "tool_started" ? "started" : "finished"}`, t.n])} />
      </div>
    </>
  );
}
function Count({ title, note, rows }: { title: string; note: string; rows: [string, number][] }) {
  return (
    <Sheet>
      <h2 className="text-lg">{title}</h2>
      <p className="text-sm text-muted">{note}</p>
      <Scroll label={title} className="mt-3">
        <table className="w-full text-sm">
          <tbody>
            {rows.map(([k, n]) => (
              <tr key={k} className="border-b border-line">
                <th scope="row" className="cell pl-0 font-normal">
                  {k}
                </th>
                <td className="cell pr-0 text-right font-semibold">{n}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </Scroll>
      {!rows.length && <p className="text-muted">Nothing in this period.</p>}
    </Sheet>
  );
}
