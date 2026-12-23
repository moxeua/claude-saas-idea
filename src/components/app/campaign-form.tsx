"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { createCampaignAction, updateCampaignAction } from "@/app/app/actions";
import { emptySpec, type Spec } from "@/engine/types";
import type { CampaignInput } from "@/server/services/campaigns";
import { useAction } from "../forms";
import { dropSpec, takeSpec, useHasKeptSpec } from "../leads/kept-spec";
import { Check, NumberInput } from "../leads/pickers";
import { cleanSpec, Row, SpecEditor } from "../leads/spec-editor";
import { Button, Notice, Sheet, Spinner } from "../ui";

export interface CampaignDraft extends Omit<CampaignInput, "spec" | "price" | "cost" | "booked" | "reviewDays"> {
  spec: Spec;
  price: string;
  cost: string;
  booked: number | null;
  reviewDays: number | null;
}
const EMPTY: CampaignDraft = { name: "", booked: null, price: "", cost: "", billingBasis: "accepted", startsOn: "", endsOn: "", reviewDays: 5, reviewDayKind: "business", autoAccept: true, spec: emptySpec() };

export function CampaignForm({ id, start, clients, clientId, currency, lists }: { id?: string; start?: CampaignDraft; clients: { id: string; name: string }[]; clientId?: string; currency: string; lists?: React.ReactNode }) {
  const router = useRouter();
  const [draft, setDraft] = useState<CampaignDraft>(start ?? EMPTY);
  const [client, setClient] = useState(clientId ?? (clients.length ? clients[0]!.id : "new"));
  const [newClient, setNewClient] = useState("");
  const [version, setVersion] = useState(0);
  const [kept, setKept] = useState<"offer" | "used" | "none">("offer");
  const [saved, setSaved] = useState(false);
  const { pending, error, run } = useAction();
  const set = (part: Partial<CampaignDraft>) => {
    setSaved(false);
    setDraft((d) => ({ ...d, ...part }));
  };
  const hasSpec = useHasKeptSpec();

  function save() {
    const input: CampaignInput = { ...draft, booked: draft.booked ?? 0, price: draft.price.replace(",", "."), cost: draft.cost.replace(",", "."), reviewDays: draft.reviewDays ?? 0, spec: cleanSpec(draft.spec) };
    if (id) run(() => updateCampaignAction(id, input), () => setSaved(true));
    else
      run(
        () => createCampaignAction(client === "new" ? { name: newClient } : { id: client }, input),
        (r) => {
          if (kept === "used") dropSpec();
          router.push(`/app/campaigns/${r.data}`);
        },
      );
  }
  return (
    <form
      className="grid gap-6"
      onSubmit={(e) => {
        e.preventDefault();
        save();
      }}
    >
      {!id && (
        <SpecOffer
          onUse={() => {
            const s = takeSpec();
            if (!s) return;
            set({ spec: s });
            setVersion((v) => v + 1);
            setKept("used");
          }}
          onDrop={() => (dropSpec(), setKept("none"))}
          show={hasSpec && kept === "offer"}
        />
      )}
      <Sheet className="grid gap-6">
        <h2 className="text-xl">The order</h2>
        {!id && (
          <Row label="Client" htmlFor="client">
            <div className="grid gap-3">
              {clients.length > 0 && (
                <select id="client" className="field max-w-md" value={client} onChange={(e) => setClient(e.target.value)}>
                  {clients.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                  <option value="new">A new client</option>
                </select>
              )}
              {client === "new" && <input id={clients.length ? undefined : "client"} aria-label="Name of the new client" className="field max-w-md" value={newClient} maxLength={120} required placeholder="Client's name" onChange={(e) => setNewClient(e.target.value)} />}
            </div>
          </Row>
        )}
        <Row label="Campaign name" htmlFor="name">
          <input id="name" className="field max-w-md" value={draft.name} maxLength={120} required placeholder="Cloud security report, Q1" onChange={(e) => set({ name: e.target.value })} />
        </Row>
        <Row label="Leads ordered" htmlFor="booked">
          <NumberInput id="booked" value={draft.booked} onChange={(booked) => set({ booked })} className="max-w-40" placeholder="200" />
        </Row>
        <Row label="Price per lead" hint="What the client pays you. Used to work out the amount to bill." htmlFor="price">
          <Money id="price" currency={currency} value={draft.price} onChange={(price) => set({ price })} />
        </Row>
        <Row label="Cost per lead" hint="Optional. What a replacement costs you." htmlFor="cost">
          <Money id="cost" currency={currency} value={draft.cost} onChange={(cost) => set({ cost })} />
        </Row>
        <Row label="Dates" hint="Optional. Shows if the campaign is behind.">
          <div className="flex flex-wrap items-center gap-3">
            <input type="date" aria-label="First day" className="field max-w-44" value={draft.startsOn ?? ""} onChange={(e) => set({ startsOn: e.target.value })} />
            <span className="text-muted">to</span>
            <input type="date" aria-label="Last day" className="field max-w-44" value={draft.endsOn ?? ""} onChange={(e) => set({ endsOn: e.target.value })} />
          </div>
        </Row>
      </Sheet>

      <Sheet>
        <h2 className="text-xl">The spec</h2>
        <p className="mt-1 mb-4 max-w-prose text-muted">Fill in what the client asked for and leave the rest. An empty rule is not checked.{id ? " Files that were not delivered yet can be checked again after a change." : ""}</p>
        <SpecEditor key={version} inCampaign value={draft.spec} onChange={(s) => set({ spec: s })} lists={lists} />
        {!id && <p className="mt-4 text-sm text-muted">Target account and do-not-send lists are added after the campaign is saved.</p>}
      </Sheet>

      <Sheet className="grid gap-6">
        <h2 className="text-xl">The review terms</h2>
        <Row label="Review period" hint="How long the client can refuse leads, from the day after delivery. Use the number in your agreement." htmlFor="review-days">
          <div className="flex flex-wrap items-center gap-3">
            <NumberInput id="review-days" value={draft.reviewDays} onChange={(reviewDays) => set({ reviewDays })} className="max-w-24" />
            <select aria-label="Kind of days" className="field max-w-44" value={draft.reviewDayKind} onChange={(e) => set({ reviewDayKind: e.target.value as "business" })}>
              <option value="business">business days</option>
              <option value="calendar">calendar days</option>
            </select>
          </div>
        </Row>
        <Row label="After that">
          <Check checked={draft.autoAccept} onChange={(autoAccept) => set({ autoAccept })} hint="Only switch this on if your agreement says so.">
            Leads that were not refused count as accepted
          </Check>
        </Row>
        <Row label="You bill" htmlFor="basis">
          <select id="basis" className="field max-w-80" value={draft.billingBasis} onChange={(e) => set({ billingBasis: e.target.value as "accepted" })}>
            <option value="accepted">Accepted leads</option>
            <option value="delivered">Delivered leads, with free replacements</option>
          </select>
        </Row>
      </Sheet>

      <div className="sticky bottom-0 z-10 -mx-4 flex flex-wrap items-center gap-4 border-t border-line bg-desk px-4 py-4 sm:mx-0 sm:px-0">
        <Button type="submit" size="lg" disabled={pending}>
          {pending && <Spinner />}
          {id ? "Save changes" : "Create campaign"}
        </Button>
        <Button look="quiet" onClick={() => router.push(id ? `/app/campaigns/${id}` : "/app")}>
          {saved ? "Back to the campaign" : "Cancel"}
        </Button>
        {error && (
          <p role="alert" className="font-semibold text-pink-ink">
            {error}
          </p>
        )}
        {saved && (
          <p role="status" className="font-semibold text-green-ink">
            Saved
          </p>
        )}
      </div>
    </form>
  );
}

function SpecOffer({ show, onUse, onDrop }: { show: boolean; onUse: () => void; onDrop: () => void }) {
  if (!show) return null;
  return (
    <Notice
      title="Use the spec from the free check?"
      action={
        <span className="flex gap-2">
          <Button size="sm" onClick={onUse}>
            Use it
          </Button>
          <Button size="sm" look="quiet" onClick={onDrop}>
            Start empty
          </Button>
        </span>
      }
    >
      You filled in a spec before you signed up. It is still in this browser.
    </Notice>
  );
}

function Money({ id, currency, value, onChange }: { id: string; currency: string; value: string; onChange: (v: string) => void }) {
  return (
    <div className="flex items-center gap-3">
      <input id={id} inputMode="decimal" className="field max-w-40" value={value} placeholder="0.00" onChange={(e) => onChange(e.target.value.replace(/[^\d.,]/g, ""))} />
      <span className="text-muted">{currency}</span>
    </div>
  );
}
