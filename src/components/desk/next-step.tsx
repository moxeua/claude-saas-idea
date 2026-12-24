"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { extendAction, finalistsAction, namesReadyAction, publishAction, runAgainAction } from "@/app/app/desk-actions";
import { zoneName } from "@/lib/dates";
import { ConfirmButton, useAction } from "../forms";
import { Button, Field, Notice, Spinner } from "../ui";

export function PublishButton({ id, first }: { id: string; first: string }) {
  return (
    <ConfirmButton look="primary" size="lg" title="Make this ballot public?" text={<>Everybody with the link can open it. {first} The address and the opening line of the public record stay from now on.</>} confirm="Make it public" action={() => publishAction(id)}>
      Make it public
    </ConfirmButton>
  );
}
export function NamesReadyButton({ id, empty, late }: { id: string; empty: number; late: boolean }) {
  return (
    <ConfirmButton look="primary" title="Is the list of names final?" text={<>{empty > 0 && <>{empty === 1 ? "One category has" : `${empty} categories have`} no name and will leave the ballot. </>}{late ? "Voting opens at once." : "Voting opens on the planned day."} After that names can only be taken off, with a reason that is published.</>} confirm={late ? "Open voting" : "The list is final"} action={() => namesReadyAction(id)}>
      {late ? "The list is final, open voting" : "The list is final"}
    </ConfirmButton>
  );
}
export function FinalistsButton({ id, n }: { id: string; n: number }) {
  const { pending, error, run } = useAction();
  const [did, setDid] = useState("");
  return (
    <span className="inline-flex flex-wrap items-center gap-3">
      <Button look="plain" disabled={pending} onClick={() => run(() => finalistsAction(id), (r) => setDid(`${r.data.on} names go on, ${r.data.off} do not.`))}>{pending && <Spinner />}Take the top {n} of every category</Button>
      {error && <span role="alert" className="text-sm font-semibold text-red-ink">{error}</span>}
      {did && <span role="status" className="text-sm">{did}</span>}
    </span>
  );
}
export function ExtendVoting({ id, until, zone }: { id: string; until: string; zone: string }) {
  const [at, setAt] = useState(until);
  const [ok, setOk] = useState(false);
  const { pending, error, run } = useAction();
  return (
    <details>
      <summary className="link w-fit">Keep voting open longer</summary>
      <form className="mt-4 grid max-w-md gap-4" onSubmit={(e) => { e.preventDefault(); run(() => extendAction(id, at), () => setOk(true)); }}>
        <Field id="until" label="Voting closes" hint={`Only later is possible. Old and new date go on the public record. ${zoneName(zone)} time.`}><input id="until" type="datetime-local" className="field" min={until} value={at} onChange={(e) => { setAt(e.target.value); setOk(false); }} required aria-describedby="until-hint" /></Field>
        {error && <Notice kind="problem" live>{error}</Notice>}
        {ok && <Notice kind="done" live>Voting stays open until the new date.</Notice>}
        <Button type="submit" look="plain" className="w-fit" disabled={pending || at === until}>{pending && <Spinner />}Move the closing date</Button>
      </form>
    </details>
  );
}
export function RunAgain({ id, year }: { id: string; year: number }) {
  const router = useRouter();
  const { pending, error, run } = useAction();
  return (
    <div>
      <Button look="plain" disabled={pending} onClick={() => run(() => runAgainAction(id), (r) => router.push(`/app/ballots/${r.data.id}`))}>{pending && <Spinner />}Prepare {year}</Button>
      {error && <p role="alert" className="mt-2 text-sm font-semibold text-red-ink">{error}</p>}
    </div>
  );
}
