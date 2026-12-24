import type { Metadata } from "next";
import { PublicationFields } from "@/components/desk/publication";
import { ActionForm, CopyField, Submit } from "@/components/forms";
import { Field, LinkButton, Notice } from "@/components/ui";
import { env } from "@/server/env";
import { listPublications } from "@/server/services/ballots";
import { requireContext } from "@/server/session";
import { saveWorkspaceAction } from "../../actions";
import { createPublicationAction, savePublicationAction, stripeSecretAction } from "../../desk-actions";

export const metadata: Metadata = { title: "Papers" };

export default async function PapersPage() {
  const { workspace: w, role, plan } = await requireContext();
  if (role === "seller") return <Notice>Only owners and editors can change these settings.</Notice>;
  const papers = await listPublications(w.id);
  return (
    <>
      {papers.map((p) => (
        <section key={p.id} className="border-t-[3px] border-ink pt-5">
          <h2 className="mb-5 text-xl">{p.name}</h2>
          <ActionForm action={savePublicationAction.bind(null, p.id)} done="Saved.">
            <PublicationFields more value={{ name: p.name, place: p.place, country: p.country, region: p.region ?? "", timezone: p.timezone, color: p.color, website: p.website ?? "", replyTo: p.replyTo ?? "", logoId: p.logoId }} />
            <Submit className="w-fit">Save</Submit>
          </ActionForm>
          {role === "owner" && plan.plan.selling && (
            <details className="mt-8 border-t border-line pt-4">
              <summary className="link w-fit font-semibold">Stripe: mark orders as paid by themselves{p.stripeSecret ? " (connected)" : ""}</summary>
              <ol className="mt-4 mb-5 max-w-prose list-decimal space-y-3 pl-5">
                <li>In Stripe, open Developers, Webhooks, and add an endpoint with this address:<div className="mt-2"><CopyField label="Address for Stripe" value={`${env().APP_URL}/api/stripe/${p.id}`} /></div></li>
                <li>Choose the events <b>checkout.session.completed</b> and <b>checkout.session.async_payment_succeeded</b>.</li>
                <li>Stripe shows a signing secret that starts with whsec_. Paste it here. We store it encrypted and can only read payments with it, never move money.</li>
              </ol>
              <ActionForm action={stripeSecretAction.bind(null, p.id)} done="Stored." clear className="grid max-w-lg gap-4">
                <Field id={`secret-${p.id}`} label="Signing secret" hint={p.stripeSecret ? "One is stored. Leave it empty and save to remove it." : undefined}><input id={`secret-${p.id}`} name="secret" className="field font-mono text-sm" autoComplete="off" placeholder="whsec_…" /></Field>
                <Submit look="plain" className="w-fit">Save</Submit>
              </ActionForm>
            </details>
          )}
        </section>
      ))}
      <section className="border-t-[3px] border-ink pt-5">
        <h2 className="text-xl">Add a paper</h2>
        {papers.length < plan.plan.publications ? (
          <details className="mt-2"><summary className="link w-fit">Another title with its own ballots and colours</summary><ActionForm className="mt-5 grid gap-5" action={async (previous, d) => { "use server"; const r = await createPublicationAction(previous, d); return r.ok ? { ok: true } : r; }} done="Added." clear><PublicationFields /><Submit className="w-fit">Add it</Submit></ActionForm></details>
        ) : <Notice className="mt-3" action={<LinkButton size="sm" look="plain" href="/app/settings/billing">See plans</LinkButton>}>The {plan.plan.name} plan covers {plan.plan.publications} {plan.plan.publications === 1 ? "paper" : "papers"}.</Notice>}
      </section>
      {role === "owner" && (
        <section className="border-t-[3px] border-ink pt-5">
          <h2 className="mb-4 text-xl">Account name</h2>
          <ActionForm action={saveWorkspaceAction} done="Saved." className="grid max-w-lg gap-4"><Field id="account" label="Name" hint="Only you and your colleagues see it."><input id="account" name="name" className="field" defaultValue={w.name} required maxLength={80} /></Field><Submit look="plain" className="w-fit">Save</Submit></ActionForm>
        </section>
      )}
    </>
  );
}
