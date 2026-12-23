"use client";
import { useState } from "react";
import { deliverAction } from "@/app/app/actions";
import { ActionForm, Submit } from "../forms";
import { Row } from "../leads/spec-editor";
import { cx, Notice, Sheet } from "../ui";

interface Props {
  batchId: string;
  ready: number;
  toDeliver: number;
  booked: number;
  owed: number;
  contacts: string[];
  clientName: string;
  due: string;
  autoAccept: boolean;
  verified: boolean;
  replyTo: string;
}

export function DeliverForm(p: Props) {
  const [channel, setChannel] = useState<"link" | "elsewhere">(p.verified ? "link" : "elsewhere");
  const [to, setTo] = useState(p.contacts.join(", "));
  const over = p.booked > 0 && p.ready > p.toDeliver;
  const choice = (value: "link" | "elsewhere", title: string, text: string, disabled?: boolean) => (
    <label className={cx("flex items-start gap-3 border p-4", channel === value ? "border-ink bg-white" : "border-line bg-wash", disabled ? "opacity-60" : "cursor-pointer hover:border-edge")}>
      <input type="radio" name="channel" value={value} checked={channel === value} disabled={disabled} onChange={() => setChannel(value)} className="mt-1 size-5 shrink-0 accent-action" />
      <span>
        <span className="block font-semibold">{title}</span>
        <span className="block text-sm text-muted">{text}</span>
      </span>
    </label>
  );
  return (
    <ActionForm action={deliverAction}>
      <input type="hidden" name="batchId" value={p.batchId} />
      <Sheet className="grid gap-6">
        <fieldset className="grid gap-3 md:grid-cols-2">
          <legend className="mb-3 font-head text-xl font-bold">How does {p.clientName} get the leads?</legend>
          {choice("link", "On a page by Passmuster", "The client opens a link, downloads the file and refuses leads there. No account needed.", !p.verified)}
          {choice("elsewhere", "Another way", "You download the file and send or upload it yourself. Later you upload the client's rejection report.")}
        </fieldset>
        {!p.verified && <Notice kind="warning">Confirm your email address to send client pages. The link is in your inbox.</Notice>}

        {channel === "link" && (
          <>
            <Row label="Send the link to" hint="Up to 5 addresses, separated by commas. Leave empty to copy the link yourself." htmlFor="recipients">
              <input id="recipients" name="recipients" className="field" value={to} onChange={(e) => setTo(e.target.value)} placeholder="name@client.com" />
              <p className="mt-1.5 text-sm text-muted">Answers go to {p.replyTo}.</p>
            </Row>
            <Row label="Message" hint="Optional." htmlFor="message">
              <textarea id="message" name="message" className="field" rows={3} maxLength={1000} />
            </Row>
            <Row label="Passcode" hint="Optional. The client has to enter it. The email does not contain it, so tell them another way." htmlFor="passcode">
              <input id="passcode" name="passcode" className="field max-w-64" autoComplete="off" minLength={6} maxLength={60} />
            </Row>
          </>
        )}
        <Row label="How many" hint={p.booked ? `${p.toDeliver.toLocaleString("en-US")} of ${p.booked.toLocaleString("en-US")} ordered leads are still open.` : undefined} htmlFor="max">
          <input id="max" name="max" inputMode="numeric" pattern="[0-9]*" className="field max-w-40" defaultValue={over && p.toDeliver > 0 ? p.toDeliver : p.ready} />
          {over && <p className="mt-1.5 text-sm text-muted">{p.toDeliver > 0 ? "More leads pass than the order needs. The rest stay in the file." : "The order is already full. You can still deliver more."}</p>}
        </Row>
        {p.owed > 0 ? (
          <Row label="Of these, replacements" hint={`You owe ${p.owed.toLocaleString("en-US")} for refusals you agreed to.`} htmlFor="replacements">
            <input id="replacements" name="replacements" inputMode="numeric" pattern="[0-9]*" className="field max-w-40" defaultValue={Math.min(p.owed, p.ready)} />
          </Row>
        ) : (
          <input type="hidden" name="replacements" value="0" />
        )}
        <p className="border-t border-line pt-5 text-muted">
          The client can refuse leads until <b className="text-ink">{p.due}</b>. {p.autoAccept ? "Leads not refused by then count as accepted." : "Leads stay open after that until you mark them as accepted."}
        </p>
      </Sheet>
      <Submit size="lg" className="w-fit" busy="Delivering">
        {channel === "link" ? (to.trim() ? "Send to the client" : "Create the client page") : "Record the delivery"}
      </Submit>
    </ActionForm>
  );
}
