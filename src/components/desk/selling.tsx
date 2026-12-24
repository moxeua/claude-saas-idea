"use client";
import { useRef, useState } from "react";
import { acceptShopAction, cancelOrderAction, markPaidAction, offerOpenAction, saveOfferAction } from "@/app/app/desk-actions";
import { money } from "@/lib/plans";
import { many } from "@/lib/words";
import { ActionButton, ConfirmButton, Dialog, useAction } from "../forms";
import { Button, Field, Notice, Spinner, Tag } from "../ui";

type Kind = "entry" | "category" | "ballot" | "winner";
export interface Offer { id: string; kind: Kind; name: string; about: string; priceCents: number; currency: string; places: number | null; paymentLink: string | null; open: boolean; taken: number }
const START: Record<Kind, { name: string; price: number; places: number | null; about: string }> = {
  entry: { name: "Bigger entry", price: 75, places: null, about: "A picture, a text and a link next to your name on the ballot." },
  category: { name: "Category sponsor", price: 250, places: null, about: "“Presented by” with your logo above one category." },
  ballot: { name: "Ballot sponsor", price: 1500, places: 1, about: "Your logo at the top of the whole ballot, from the first day to the winners." },
  winner: { name: "Winner package", price: 349, places: null, about: "Your picture in the winners’ issue and a framed certificate for the wall." },
};
const CURRENCIES = ["USD", "CAD", "GBP", "EUR", "AUD", "NZD"];

export function Offers({ id, offers, kinds, currency }: { id: string; offers: Offer[]; kinds: Record<Kind, { name: string; does: string }>; currency: string }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [edit, setEdit] = useState<{ kind: Kind; offer: Offer | null } | null>(null);
  const { pending, error, run } = useAction();
  const start = (kind: Kind, offer: Offer | null) => { setEdit({ kind, offer }); dialog.current?.showModal(); };
  const v = edit ? (edit.offer ? { ...edit.offer, price: edit.offer.priceCents / 100 } : { ...START[edit.kind], currency, paymentLink: null }) : null;
  return (
    <>
      {offers.length > 0 && (
        <ul className="mb-6 border-t-[3px] border-ink">
          {offers.map((o) => (
            <li key={o.id} className="flex flex-wrap items-center gap-x-6 gap-y-2 border-b border-line py-3">
              <div className="min-w-0 flex-1 basis-64"><b>{o.name}</b> <span className="ml-1 tabular-nums">{money(o.priceCents, o.currency)}</span>{!o.open && <Tag className="ml-2">Not on sale</Tag>}<p className="text-sm text-muted">{o.places === null ? `${o.taken} sold or reserved` : `${o.taken} of ${o.places} sold or reserved`}{o.paymentLink ? ". Paid by your payment link." : ". You send an invoice."}</p></div>
              <span className="flex gap-1"><Button size="sm" look="quiet" onClick={() => start(o.kind, o)}>Change</Button><ActionButton size="sm" look="quiet" action={() => offerOpenAction(id, o.id, !o.open)}>{o.open ? "Stop selling" : "Sell again"}</ActionButton></span>
            </li>
          ))}
        </ul>
      )}
      <ul className="grid gap-x-8 gap-y-6 sm:grid-cols-2 xl:grid-cols-4">
        {(Object.keys(START) as Kind[]).map((k) => <li key={k} className="grid content-start gap-2 border-t border-ink pt-3"><b>{kinds[k].name}</b><p className="text-sm text-muted">{kinds[k].does}.</p><Button size="sm" look="plain" className="w-fit" onClick={() => start(k, null)}>Offer this</Button></li>)}
      </ul>
      <Dialog ref={dialog} title={edit?.offer ? `Change ${edit.offer.name}` : edit ? kinds[edit.kind].name : "Offer"}>
        {edit && v && (
          <form key={edit.offer?.id ?? edit.kind} className="grid gap-4" onSubmit={(e) => {
            e.preventDefault();
            const d = new FormData(e.currentTarget);
            const t = (k: string) => String(d.get(k) ?? "");
            run(() => saveOfferAction(id, edit.offer?.id ?? null, { kind: edit.kind, name: t("name"), about: t("about"), price: Number(t("price")), currency: t("currency") as "USD", places: t("places") ? Number(t("places")) : null, paymentLink: t("paymentLink") }), () => dialog.current?.close());
          }}>
            <Field id="offer-name" label="Name"><input id="offer-name" name="name" className="field" defaultValue={v.name} required maxLength={60} /></Field>
            <Field id="offer-about" label="What the business gets"><textarea id="offer-about" name="about" rows={2} className="field" defaultValue={v.about} maxLength={300} /></Field>
            <div className="grid grid-cols-3 gap-3">
              <Field id="offer-price" label="Price"><input id="offer-price" name="price" type="number" min={0} step="0.01" className="field" defaultValue={v.price} required /></Field>
              <Field id="offer-currency" label="Currency"><select id="offer-currency" name="currency" className="field" defaultValue={v.currency}>{CURRENCIES.map((c) => <option key={c}>{c}</option>)}</select></Field>
              <Field id="offer-places" label="How many" optional><input id="offer-places" name="places" type="number" min={1} max={1000} className="field" defaultValue={v.places ?? ""} /></Field>
            </div>
            <Field id="offer-link" label="Your payment link" optional hint="A Stripe payment link with the same price, for example. The money goes to you, we take nothing. Without a link the business sees that you will send an invoice."><input id="offer-link" name="paymentLink" className="field" defaultValue={v.paymentLink ?? ""} placeholder="https://buy.stripe.com/…" aria-describedby="offer-link-hint" /></Field>
            {error && <Notice kind="problem" live>{error}</Notice>}
            <div className="flex gap-3"><Button type="submit" disabled={pending}>{pending && <Spinner />}{edit.offer ? "Save" : "Put it on sale"}</Button><Button look="quiet" onClick={() => dialog.current?.close()}>Close</Button></div>
          </form>
        )}
      </Dialog>
    </>
  );
}

export interface OrderLine { id: string; offer: string; shop: string; email: string; category: string | null; entry: string | null; ballot: string; status: "reserved" | "paid" | "cancelled" | "late"; ranOut: boolean; price: string; when: string; until: string; paidBy: string | null }
export function Orders({ rows, several }: { rows: OrderLine[]; several?: boolean }) {
  if (!rows.length) return <p className="border-t border-line py-4 text-muted">No orders yet.</p>;
  return (
    <ul className="border-t-[3px] border-ink">
      {rows.map((o) => {
        const [tone, state] = o.ranOut ? (["grey", "Reservation ran out"] as const) : ({ reserved: ["gold", `Reserved until ${o.until}`], paid: ["blue", o.paidBy === "stripe" ? "Paid through Stripe" : "Paid"], cancelled: ["grey", "Cancelled"], late: ["red", "Paid late"] } as const)[o.status];
        return (
          <li key={o.id} className="flex flex-wrap items-center gap-x-6 gap-y-2 border-b border-line py-3">
            <div className="min-w-0 flex-1 basis-72">
              <p><b>{o.shop}</b>, {o.offer}{(o.category || o.entry) && <span className="text-muted">{o.entry && o.entry !== o.shop && ` for ${o.entry}`}{o.category ? `${o.entry ? " in" : " for"} ${o.category}` : ""}</span>}</p>
              <p className="mt-0.5 flex flex-wrap items-center gap-x-3 text-sm text-muted"><Tag tone={tone}>{state}</Tag><span className="min-w-0 break-words">{o.price}, ordered {o.when}{several && `, ${o.ballot}`}, <a className="link" href={`mailto:${o.email}`}>{o.email}</a></span></p>
              {o.status === "late" && <p className="mt-1 text-sm">The payment came after the reservation ran out and somebody else took the place. Give the business another place or pay it back.</p>}
            </div>
            {(o.status === "reserved" || o.status === "paid") && (
              <span className="flex gap-1">
                {o.status === "reserved" && <ActionButton size="sm" look="plain" action={async () => { const r = await markPaidAction(o.id); return r.ok ? { ok: true } : r; }}>Mark as paid</ActionButton>}
                <ConfirmButton size="sm" look="quiet" title="Cancel this order?" text={o.status === "paid" ? "The entry goes back to normal. Paying the money back is up to you. The count page no longer names it as bought." : "The place is free again."} confirm="Cancel the order" action={() => cancelOrderAction(o.id)}>Cancel</ConfirmButton>
              </span>
            )}
          </li>
        );
      })}
    </ul>
  );
}

export interface ShopLine { id: string; name: string; contact: string; email: string; state: "unconfirmed" | "waiting" | "accepted" | "refused"; ballot: string; categories: string[]; views: number; clicks: number; bought: string | null; when: string }
const STATE = { unconfirmed: ["grey", "Address not confirmed yet"], waiting: ["gold", "Waiting for you"], accepted: ["blue", "Has a page"], refused: ["red", "Refused"] } as const;
export function Shops({ rows, several }: { rows: ShopLine[]; several?: boolean }) {
  if (!rows.length) return <p className="border-t border-line py-4 text-muted">No business has asked for its page yet. Each name on the ballot has a link &ldquo;Is this your business?&rdquo;.</p>;
  return (
    <ul className="border-t-[3px] border-ink">
      {rows.map((s) => (
        <li key={s.id} className="flex flex-wrap items-center gap-x-6 gap-y-2 border-b border-line py-3">
          <div className="min-w-0 flex-1 basis-72">
            <p><b>{s.name}</b>{s.categories.length > 0 && <span className="text-muted">, {s.categories.join(", ")}</span>}</p>
            <p className="mt-0.5 flex flex-wrap items-center gap-x-3 text-sm text-muted"><Tag tone={STATE[s.state][0]}>{STATE[s.state][1]}</Tag><span className="min-w-0 break-words">{s.contact}, <a className="link" href={`mailto:${s.email}`}>{s.email}</a>{several && `, ${s.ballot}`}</span></p>
          </div>
          <p className="text-sm tabular-nums sm:text-right">{s.state === "accepted" && <>{many(s.views, "view")}, {many(s.clicks, "click")}{s.bought && <span className="block font-semibold">Bought {s.bought}</span>}</>}</p>
          {s.state === "waiting" && <span className="flex gap-2"><ActionButton size="sm" action={() => acceptShopAction(s.id, true)} busy="One moment">This is their business</ActionButton><ConfirmButton size="sm" look="quiet" title={`Refuse ${s.contact}?`} text={`${s.email} will not be able to edit the entry or order anything. Somebody else can still ask for this name.`} confirm="Refuse" action={() => acceptShopAction(s.id, false)}>It is not</ConfirmButton></span>}
          {s.state === "refused" && <ActionButton size="sm" look="quiet" action={() => acceptShopAction(s.id, true)}>Accept after all</ActionButton>}
        </li>
      ))}
    </ul>
  );
}
