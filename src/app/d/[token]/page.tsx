import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ClientReview, NoteVisit } from "@/components/client/review";
import { ActionForm, Submit } from "@/components/forms";
import { buttonClass, Field, Logo, Notice } from "@/components/ui";
import { longDate } from "@/lib/dates";
import { defaultLayout, layoutValue } from "@/lib/layout";
import { specSummary } from "@/lib/spec-summary";
import { visit } from "@/server/client-page";
import { clientLeads, closeDue } from "@/server/services/deliveries";
import { passcodeAction } from "./actions";

export const metadata: Metadata = { title: "Lead delivery", robots: { index: false, follow: false } };

/** Shown on every row, so they are left out of the "More" part. */
const SHOWN = new Set(["first_name", "last_name", "full_name", "job_title", "company", "country", "state", "email"]);

export default async function ClientPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const first = await visit(token);
  if (!first) notFound();
  const { view, locked, sender } = first;
  if (locked) {
    return (
      <Frame unbranded={view.unbranded} seller={view.sellerName}>
        <div className="mx-auto w-full max-w-lg">
          <div className="sheet p-6 sm:p-8">
            <h1 className="text-2xl">Enter the passcode</h1>
            <p className="mt-2 mb-5 text-muted">{view.sellerName} protected this delivery. Ask them for the passcode if you do not have it.</p>
            <ActionForm action={passcodeAction.bind(null, token)}>
              <Field id="passcode" label="Passcode">
                <input id="passcode" name="passcode" type="password" className="field" required maxLength={60} autoComplete="off" />
              </Field>
              <Submit busy="Checking">Open the delivery</Submit>
            </ActionForm>
          </div>
        </div>
      </Frame>
    );
  }

  await closeDue(view.actor.workspaceId);
  const d = view.delivery;
  const rows = await clientLeads(view);
  const kept = rows.filter((r) => r.data);
  const questions = view.campaign.spec.questions;
  const layout = view.layout.length ? view.layout : defaultLayout(kept.map((r) => r.data!.lead), questions);
  const closed = d.closedAt !== null || d.reviewDueAt < new Date();
  const summary = specSummary(view.campaign.spec);
  return (
    <Frame unbranded={view.unbranded} seller={view.sellerName}>
      {!sender && <NoteVisit token={token} />}
      {sender && <Notice title="This is the page your client sees">Opening it as the sender is not counted, and you cannot decide for the client here.</Notice>}
      <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-5">
        <div className="min-w-0 max-w-prose">
          <h1 className="text-2xl sm:text-3xl">
            {d.leadCount.toLocaleString("en-US")} {d.leadCount === 1 ? "lead" : "leads"} for {view.campaign.name}
          </h1>
          <p className="mt-2 text-muted">
            Delivery {d.number} to {view.clientName}, sent on {longDate(d.deliveredAt)}.
          </p>
        </div>
        {kept.length > 0 && (
          <div className="flex flex-wrap gap-2">
            <a className={buttonClass()} href={`/d/${token}/download`} download>
              Download Excel file
            </a>
            <a className={buttonClass({ look: "plain" })} href={`/d/${token}/download?format=csv`} download>
              CSV
            </a>
          </div>
        )}
      </div>
      {d.message && (
        <blockquote className="border-l-4 border-canary bg-sheet px-5 py-4 whitespace-pre-line">
          <p className="text-sm text-muted">Message from {view.sellerName}</p>
          {d.message}
        </blockquote>
      )}
      {summary.length > 0 && (
        <p className="max-w-prose text-sm text-muted">
          Every lead was compared with your campaign spec before it was sent: {summary.join(", ")}.
        </p>
      )}
      {kept.length === 0 ? (
        <Notice>The lead details were removed when the retention period ended. Your decisions are kept.</Notice>
      ) : (
        <ClientReview
          token={token}
          seller={view.sellerName}
          closed={closed}
          canDecide={!closed && !sender}
          due={longDate(d.reviewDueAt)}
          autoAccept={view.campaign.autoAccept}
          reviewed={d.reviewedAt ? `${longDate(d.reviewedAt)}${d.reviewerName ? ` by ${d.reviewerName}` : ""}` : null}
          reviewer={d.reviewerName ?? ""}
          rows={kept.map((r) => {
            const f = r.data!.lead.fields;
            return {
              id: r.id,
              name: f.full_name || [f.first_name, f.last_name].filter(Boolean).join(" ") || "No name",
              title: f.job_title ?? "",
              company: f.company ?? f.domain ?? "",
              place: [f.state, f.country].filter(Boolean).join(", "),
              email: f.email ?? "",
              more: layout.filter((c) => !SHOWN.has(c.source)).flatMap((c) => (layoutValue(r.data!.lead, c.source) ? [[c.header, layoutValue(r.data!.lead, c.source)] as [string, string]] : [])),
              status: r.status as "delivered" | "accepted" | "refused",
              reason: r.refusalReason,
              note: r.data!.refusalNote ?? "",
            };
          })}
        />
      )}
    </Frame>
  );
}

function Frame({ children, seller, unbranded }: { children: React.ReactNode; seller: string; unbranded: boolean }) {
  return (
    <>
      <header className="border-b border-line bg-sheet">
        <div className="mx-auto flex min-h-15 max-w-6xl items-center px-4 font-head text-lg font-bold sm:px-6">{seller}</div>
      </header>
      <main id="main" className="mx-auto grid max-w-6xl gap-6 px-4 pt-8 pb-24 sm:px-6">
        {children}
      </main>
      <footer className="border-t border-line bg-sheet no-print">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-x-8 gap-y-3 px-4 py-5 text-sm text-muted sm:px-6">
          {unbranded ? (
            <p>Sent by {seller}.</p>
          ) : (
            <Link href="/" className="flex flex-wrap items-center gap-x-4 gap-y-1 hover:text-ink">
              <Logo className="text-ink" />
              <span>checks leads against your spec before you get them</span>
            </Link>
          )}
          <Link className="link" href="/support?topic=abuse">
            Report abuse
          </Link>
        </div>
      </footer>
    </>
  );
}
