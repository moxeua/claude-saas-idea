import { Notice, PageTitle, Scroll } from "@/components/ui";
import { emailConnected } from "@/server/email/send";
import { money, systemState } from "@/server/services/admin";
import { billingConnected } from "@/server/services/billing";
import { requireAdmin } from "@/server/session";

const when = (d: Date) => `${d.toISOString().slice(0, 16).replace("T", " ")} UTC`;

export default async function SystemPage() {
  await requireAdmin();
  const [m, s] = [await money(), await systemState()];
  const now = new Date().getTime();
  return (
    <>
      <PageTitle>Money, mail and scheduled work</PageTitle>
      {!billingConnected() && <Notice kind="warning">Billing is not connected, so nobody can buy a plan. See docs/deploy.md.</Notice>}
      {!emailConnected() && <Notice kind="warning">Email is not connected. Messages are kept below as held and are not sent. See docs/deploy.md.</Notice>}
      <div className="grid grid-cols-[minmax(0,1fr)] gap-7 lg:grid-cols-[repeat(2,minmax(0,1fr))]">
        <section className="border-t-[3px] border-ink pt-5">
          <h2 className="text-lg">Subscriptions</h2>
          <p className="mt-2">
            <b className="font-head text-2xl">{m.paying}</b> paying, <b className="font-head text-2xl">${m.mrr.toLocaleString("en-US")}</b> a month before fees
          </p>
          <h3 className="mt-5 text-base">Last events from Paddle</h3>
          <Table label="Billing events" rows={m.recent.map((e) => [when(e.receivedAt), e.type, e.outcome])} />
        </section>
        <section className="border-t-[3px] border-ink pt-5">
          <h2 className="text-lg">Scheduled work</h2>
          {!s.jobs ? <Notice kind="warning" className="mt-3">It has never run. The host has to call /api/cron every ten minutes. See docs/deploy.md.</Notice> : (
            <>
              {now - Date.parse(s.jobs.at) > 1_800_000 && <Notice kind="problem" className="mt-3">It stopped. The host has to call /api/cron every ten minutes. See docs/deploy.md.</Notice>}
              {s.jobs.problems.length > 0 && <Notice kind="problem" className="mt-3">{s.jobs.problems.length === 1 ? "One step failed" : `${s.jobs.problems.length} steps failed`} in the last run. The others were done.</Notice>}
              <p className="mt-2">Last run {when(new Date(s.jobs.at))}.</p>
              {s.jobs.problems.length > 0 && <Table label="Steps that failed" rows={s.jobs.problems.map((p) => [p.slice(0, p.indexOf(":")), p.slice(p.indexOf(":") + 2)])} />}
            </>
          )}
        </section>
        <section className="border-t-[3px] border-ink pt-5">
          <h2 className="text-lg">Email</h2>
          {s.oldestCode && now - s.oldestCode.getTime() > 60_000 && <Notice kind="problem" className="mt-3">A reader has been waiting for a code since {when(s.oldestCode)}.</Notice>}
          {s.oldest && now - s.oldest.getTime() > 1_200_000 && <Notice kind="warning" className="mt-3">The oldest waiting mail is from {when(s.oldest)}.</Notice>}
          <p className="mt-2">{s.mail.map((x) => `${x.n} ${x.status}`).join(", ") || "Nothing sent yet."}</p>
          <h3 className="mt-5 text-base">Not sent</h3>
          <Table label="Emails that were not sent" rows={s.problems.map((e) => [when(e.createdAt), e.template, e.error ?? e.status])} />
        </section>
      </div>
    </>
  );
}
function Table({ label, rows }: { label: string; rows: string[][] }) {
  if (!rows.length) return <p className="mt-2 text-muted">None.</p>;
  return (
    <Scroll label={label} className="mt-2">
      <table className="w-full min-w-md text-sm">
        <tbody>
          {rows.map((r, i) => (
            <tr key={i} className="border-b border-line">
              {r.map((c, j) => (
                <td key={j} className="cell first:pl-0 first:whitespace-nowrap first:text-muted">
                  {c}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </Scroll>
  );
}
