"use client";
import { acceptWaitingAction, linkAction, replacementsAction } from "@/app/app/actions";
import { ActionButton, ActionForm, ConfirmButton, Submit } from "../forms";

export function LinkSwitch({ id, on }: { id: string; on: boolean }) {
  return on ? (
    <ConfirmButton look="quiet" size="sm" title="Switch off the client's link?" text="The client can no longer open the page or refuse leads there. You can switch the same link on again." confirm="Switch off" action={() => linkAction(id, false)}>
      Switch off
    </ConfirmButton>
  ) : (
    <ActionButton look="plain" size="sm" action={() => linkAction(id, true)}>
      Switch on again
    </ActionButton>
  );
}
export function AcceptWaiting({ id, count }: { id: string; count: number }) {
  return (
    <ConfirmButton look="plain" title={`Mark ${count} ${count === 1 ? "lead" : "leads"} as accepted?`} text="Do this when the client told you, for example by email, that the rest is fine." confirm="Mark as accepted" action={() => acceptWaitingAction(id)}>
      Mark the rest as accepted
    </ConfirmButton>
  );
}
export function Replacements({ id, count, max }: { id: string; count: number; max: number }) {
  return (
    <ActionForm action={replacementsAction} className="grid gap-2 text-sm" done="Saved">
      <input type="hidden" name="id" value={id} />
      <label htmlFor="rep">Replacements in this delivery</label>
      <div className="flex gap-2">
        <input id="rep" name="count" type="number" min={0} max={max} defaultValue={count} className="field max-w-24" />
        <Submit look="plain">Save</Submit>
      </div>
    </ActionForm>
  );
}
