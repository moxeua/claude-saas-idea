"use client";
import { useState } from "react";
import { erasePersonAction } from "@/app/app/actions";
import { ConfirmButton } from "../forms";
import { Check } from "../leads/pickers";
import { Field, Notice } from "../ui";

export function ErasePerson() {
  const [email, setEmail] = useState("");
  const [block, setBlock] = useState(true);
  const [done, setDone] = useState("");
  return (
    <div className="grid gap-4">
      <Field id="erase" label="Email address">
        <input id="erase" type="email" className="field max-w-md" value={email} onChange={(e) => (setEmail(e.target.value), setDone(""))} />
      </Field>
      <Check checked={block} onChange={setBlock} hint="Keeps the address on a do-not-send list, so the person is not delivered again.">
        Never send this person again
      </Check>
      <ConfirmButton
        look="danger"
        className="w-fit"
        disabled={!email.includes("@")}
        title={`Erase ${email}?`}
        text="The details are removed from every file and delivery. Counts stay. This cannot be undone. Files you already downloaded or sent are not changed."
        confirm="Erase"
        action={async () => {
          const r = await erasePersonAction(email, block);
          if (!r.ok) return r;
          setDone(r.data.leads ? `Removed from ${r.data.leads} ${r.data.leads === 1 ? "lead" : "leads"}.` : "No lead with this address was found.");
          return { ok: true };
        }}
        then={() => setEmail("")}
      >
        Erase this person
      </ConfirmButton>
      {done && (
        <Notice kind="done" live>
          {done} {block && "The address is on the do-not-send list."}
        </Notice>
      )}
    </div>
  );
}
