import type { Metadata } from "next";
import Link from "next/link";
import { AcceptWaiting, LinkSwitch, Replacements } from "@/components/app/delivery-actions";
import { CopyField } from "@/components/forms";
import { LeadList } from "@/components/leads/lead-list";
import { buttonClass, LinkButton, Notice, PageTitle, Sheet, Tag, type Tone } from "@/components/ui";
import { REFUSAL_REASONS, type RefusalReason } from "@/engine/refusals";
import { longDate } from "@/lib/dates";
import { closeDue, readDelivery } from "@/server/services/deliveries";
import { emailConnected } from "@/server/email/send";
import { actorOf, requireContext } from "@/server/session";
import { orNotFound } from "../../campaigns/[id]/load";

export const metadata: Metadata = { title: "Delivery" };
const STATUS: Record<string, [Tone, string]> = { delivered: ["blue", "Waiting"], accepted: ["green", "Accepted"], refused: ["pink", "Refused"] };

export default async function DeliveryPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ new?: string }> }) {
  const { id } = await params;
  const fresh = (await searchParams).new === "1";
  const context = await requireContext();
  await closeDue(context.workspace.id);
  const { delivery: d, campaign, client, leads, link } = await orNotFound(readDelivery(actorOf(context), id));
  const n = (s: string) => leads.filter((l) => l.status === s).length;
  const kept = leads.some((l) => l.data);
  const mailed = emailConnected();
  const events: [string, string][] = [
    ["Delivered", longDate(d.deliveredAt)],
    ...(d.openedAt ? ([["First opened", longDate(d.openedAt)]] as [string, string][]) : []),
    ...(d.downloadedAt ? ([["Downloaded", longDate(d.downloadedAt)]] as [string, string][]) : []),
    d.reviewedAt ? ["Reviewed", `${longDate(d.reviewedAt)}${d.reviewerName ? ` by ${d.reviewerName}` : ""}`] : [d.closedAt ? "Review ended" : "Review until", longDate(d.reviewDueAt)],
  ];
  return (
    <>
      <div>
        <p>
          <Link className="link" href={`/app/campaigns/${campaign.id}`}>
            {campaign.name}
          </Link>
          <span className="text-muted"> for {client.name}</span>
        </p>
        <PageTitle
          action={
            kept && (
              <a className={buttonClass({ look: "plain" })} href={`/app/deliveries/${id}/download`} download>
                Download the file
              </a>
            )
          }
        >
          Delivery {d.number}, {d.leadCount.toLocaleString("en-US")} {d.leadCount === 1 ? "lead" : "leads"}
        </PageTitle>
      </div>

      {fresh && d.channel === "link" && (
        <Notice kind={d.recipients.length && !mailed ? "warning" : "done"} title={d.recipients.length ? (mailed ? `Sent to ${d.recipients.join(", ")}` : "The page is ready, but no email went out") : "The client page is ready"}>
          {d.recipients.length && !mailed ? "Email is not connected on this installation. Copy the link below and send it yourself." : d.recipients.length ? "You get an email when the client has decided." : "Copy the link below and send it to the client."}
        </Notice>
      )}
      {fresh && d.channel === "elsewhere" && (
        <Notice kind="done" title="Recorded" action={<a className={buttonClass({ size: "sm" })} href={`/app/deliveries/${id}/download`} download>Download the file</a>}>
          Send the file to the client. When their rejection report comes back, upload it to the campaign.
        </Notice>
      )}

      <div className="grid gap-7 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <Sheet>
          <dl className="grid grid-cols-3 gap-4">
            {[
              ["Accepted", n("accepted")],
              ["Refused", n("refused")],
              ["Waiting", n("delivered")],
            ].map(([label, value]) => (
              <div key={label}>
                <dt className="text-sm text-muted">{label}</dt>
                <dd className="font-head text-2xl font-bold tabular-nums">{value!.toLocaleString("en-US")}</dd>
              </div>
            ))}
          </dl>
          {d.channel === "link" && (
            <div className="mt-6 grid gap-3 border-t border-line pt-5">
              <h2 className="text-lg">Client page</h2>
              {link ? <CopyField label="Link to the client page" value={link} /> : <p className="text-muted">The link is switched off. Anyone who opens it sees that it is no longer available.</p>}
              <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm text-muted">
                <LinkSwitch id={id} on={d.revokedAt === null} />
                <span>
                  {d.openCount ? `Opened ${d.openCount} ${d.openCount === 1 ? "time" : "times"}` : "Not opened yet"}
                  {d.passcodeHash ? ". A passcode is needed" : ""}
                </span>
              </div>
            </div>
          )}
          <div className="mt-6 flex flex-wrap items-center gap-3 border-t border-line pt-5">
            {n("refused") > 0 && <LinkButton href={`/app/campaigns/${campaign.id}/refusals`}>See refusals</LinkButton>}
            {n("delivered") > 0 && <AcceptWaiting id={id} count={n("delivered")} />}
            {d.channel === "elsewhere" && n("delivered") > 0 && (
              <LinkButton look="plain" href={`/app/campaigns/${campaign.id}/refusals?import=1`}>
                Upload a rejection report
              </LinkButton>
            )}
          </div>
        </Sheet>
        <Sheet as="div" className="h-fit">
          <dl className="grid gap-3 text-sm">
            {events.map(([k, v]) => (
              <div key={k}>
                <dt className="text-muted">{k}</dt>
                <dd className="font-semibold">{v}</dd>
              </div>
            ))}
          </dl>
          <div className="mt-4 border-t border-line pt-4">
            <Replacements id={id} count={d.replacementCount} max={d.leadCount} />
          </div>
        </Sheet>
      </div>

      <section className="sheet">
        <h2 className="border-b border-line px-5 py-4 text-lg">Leads</h2>
        {kept ? (
          <LeadList
            questions={campaign.spec.questions}
            items={leads.filter((l) => l.data).slice(0, 500).map((l) => ({ key: l.id, row: l.rowNo, ...l.data!, findings: [] }))}
            aside={(item) => {
              const l = leads.find((x) => x.id === item.key)!;
              const [tone, label] = STATUS[l.status]!;
              return (
                <div className="lg:w-40 lg:text-right">
                  <Tag tone={tone}>{label}</Tag>
                  {l.refusalReason && <p className="mt-1 text-muted">{REFUSAL_REASONS[l.refusalReason as RefusalReason]?.label}</p>}
                </div>
              );
            }}
          />
        ) : (
          <p className="px-5 py-8 text-muted">The lead details were removed when the retention period ended. The counts stay.</p>
        )}
        {leads.length > 500 && <p className="border-t border-line px-5 py-3 text-sm text-muted">Showing the first 500 of {leads.length.toLocaleString("en-US")}. The file has all of them.</p>}
      </section>
    </>
  );
}
