"use client";
import { useState } from "react";
import { confirmShopAction, orderAction, posterMadeAction, saveEntryAction, saveSponsorAction } from "@/app/(paper)/shop/actions";
import { ActionButton, ActionForm, Submit } from "../forms";
import { PictureField } from "../picture-field";
import { Button, Field, Notice } from "../ui";

export const ConfirmShop = ({ token }: { token: string }) => <ActionButton look="own" size="lg" action={() => confirmShopAction(token)} busy="Confirming">This is my address</ActionButton>;

export function EntryForm({ token, entry, paper }: { token: string; entry: { id: string; about: string; link: string | null; imageId: string | null; paid: boolean }; paper: string }) {
  return (
    <ActionForm action={saveEntryAction.bind(null, token, entry.id)} done="Saved.">
      <div>
        <h3 className="text-lg">Your text, link and picture</h3>
        <p className="mt-1 text-sm text-muted">{entry.paid ? "Readers see these on the ballot, with the word “Paid”." : `Readers see these once you have a bigger entry from ${paper}. Your name is on the ballot either way.`}</p>
      </div>
      <Field id={`about-${entry.id}`} label="Text" hint="Up to 280 characters."><textarea id={`about-${entry.id}`} name="about" rows={3} maxLength={280} className="field" defaultValue={entry.about} aria-describedby={`about-${entry.id}-hint`} /></Field>
      <Field id={`link-${entry.id}`} label="Website"><input id={`link-${entry.id}`} name="link" className="field" defaultValue={entry.link ?? ""} placeholder="https://" maxLength={300} /></Field>
      <PictureField label="Picture" current={entry.imageId} />
      <Submit look="plain" className="w-fit">Save</Submit>
    </ActionForm>
  );
}
export function SponsorForm({ token, order }: { token: string; order: { id: string; sponsorName: string; sponsorLink: string | null; imageId: string | null } }) {
  return (
    <ActionForm action={saveSponsorAction.bind(null, token, order.id)} done="Saved." className="grid max-w-md gap-4">
      <Field id={`s-${order.id}`} label="Name to show"><input id={`s-${order.id}`} name="name" className="field" defaultValue={order.sponsorName} required maxLength={60} /></Field>
      <Field id={`sl-${order.id}`} label="Website"><input id={`sl-${order.id}`} name="link" className="field" defaultValue={order.sponsorLink ?? ""} placeholder="https://" maxLength={300} /></Field>
      <PictureField label="Logo" current={order.imageId} most={600} />
      <Submit look="plain" className="w-fit">Save</Submit>
    </ActionForm>
  );
}
export function OrderForm({ token, offer, entries, categories }: { token: string; offer: { id: string; kind: "entry" | "category" | "ballot" | "winner"; soldOut: boolean }; entries: { id: string; name: string }[]; categories: { id: string; name: string; taken: boolean }[] }) {
  const [pay, setPay] = useState<string | null | undefined>();
  if (offer.soldOut) return <p className="self-center font-semibold text-muted">Taken</p>;
  const each = offer.kind === "entry" || offer.kind === "winner";
  if (each && !entries.length) return <p className="self-center text-muted">You have it for every entry.</p>;
  if (pay !== undefined) return <Notice kind="done" live title="The place is yours for 48 hours" action={pay ? <a className="link font-semibold" href={pay}>Pay now</a> : undefined}>We also sent you a mail{pay ? " with the payment link" : ". The paper will write to you about payment"}.</Notice>;
  return (
    <ActionForm className="grid gap-3" action={async (previous, d) => { const r = await orderAction(token, previous, d); if (r.ok) setPay(r.data.pay); return r.ok ? { ok: true } : r; }}>
      <input type="hidden" name="offer" value={offer.id} />
      {each && <Field id={`n-${offer.id}`} label={offer.kind === "winner" ? "For which place?" : "For which entry?"}><select id={`n-${offer.id}`} name="nominee" className="field">{entries.map((e) => <option key={e.id} value={e.id}>{e.name}</option>)}</select></Field>}
      {offer.kind === "category" && <Field id={`c-${offer.id}`} label="Which category?"><select id={`c-${offer.id}`} name="category" className="field" required defaultValue=""><option value="" disabled>Choose one</option>{categories.map((c) => <option key={c.id} value={c.id} disabled={c.taken}>{c.name}{c.taken ? " (taken)" : ""}</option>)}</select></Field>}
      <Submit look="own" className="w-fit" busy="Reserving">Reserve it</Submit>
    </ActionForm>
  );
}
export const PrintButton = ({ token }: { token: string }) => <Button look="own" onClick={() => { void posterMadeAction(token); window.print(); }}>Print</Button>;
