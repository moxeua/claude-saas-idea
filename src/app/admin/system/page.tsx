import { Notice, PageTitle, Scroll, Sheet } from "@/components/ui";
import { emailConnected } from "@/server/email/send";
import { money, systemState } from "@/server/services/admin";
import { billingConnected } from "@/server/services/billing";
import { requireAdmin } from "@/server/session";

const when = (d: Date) => `${d.toISOString().slice(0, 16).replace("T", " ")} UTC`;

export default async function SystemPage() {
  await requireAdmin();
  const [m, s] = [await money(), await systemState()];
  return (
    <>
      <PageTitle>Money and mail</PageTitle>
      {!billingConnected() && <Notice kind="warning">Billing is not connected, so nobody can buy a plan. See docs/deploy.md.</Notice>}
      {!emailConnected() && <Notice kind="warning">Email is not connected. Messages are kept below as held and are not sent. See docs/deploy.md.</Notice>}
      <div className="grid gap-7 lg:grid-cols-2">
        <Sheet>
          <h2 className="text-lg">Subscriptions</h2>
          <p className="mt-2">
            <b className="font-head text-2xl">{m.paying}</b> paying, <b className="font-head text-2xl">${m.mrr.toLocaleString("en-US")}</b> a month before fees
          </p>
          <h3 className="mt-5 text-base">Last events from Paddle</h3>
          <Table label="Billing events" rows={m.recent.map((e) => [when(e.receivedAt), e.type, e.outcome])} />
        </Sheet>
        <Sheet>
          <h2 className="text-lg">Email</h2>
          <p className="mt-2">{s.mail.map((x) => `${x.n} ${x.status}`).join(", ") || "Nothing sent yet."}</p>
          <h3 className="mt-5 text-base">Not sent</h3>
          <Table label="Emails that were not sent" rows={s.problems.map((e) => [when(e.createdAt), e.template, e.error ?? e.status])} />
        </Sheet>
      </div>
    </>
  );
}
function Table({ label, rows }: { label: string; rows: string[][] }) {
  if (!rows.length) return <p className="mt-2 text-muted">None.</p>;
  return (
    <Scroll label={label} className="mt-2">
      <table className="w-full text-sm">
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
