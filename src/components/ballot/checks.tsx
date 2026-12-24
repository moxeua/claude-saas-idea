"use client";
import { useActionState } from "react";
import { checkMarkAction, checkReceiptAction } from "@/app/(paper)/[publication]/[ballot]/actions";
import { Button, Notice } from "../ui";

const SAYS = {
  unknown: "We do not know this number on this ballot. Check the letters: there is no O, I, 0 or 1 in it.",
  received: "Your vote has arrived. Whether it counts is decided for all voters after voting closes.",
  counted: "Your vote was counted.",
  held: "Your vote was held. The checks had a doubt that nobody could clear up, so it is not in the result.",
  not_counted: "Your vote was not counted. The checks saw signs of the same person voting more than once. If that is wrong, write to the publisher.",
} as const;

export function CheckVote({ where }: { where: [string, string] }) {
  const [state, run, pending] = useActionState(checkReceiptAction.bind(null, where), null);
  return (
    <form action={run} className="border-t-[3px] border-ink pt-4">
      <h2 className="text-xl">What became of my vote?</h2>
      <label htmlFor="receipt" className="mt-1 block text-muted">The number on your receipt, like K7PM-2QXA-9RTD</label>
      <div className="mt-3 flex gap-2"><input id="receipt" name="receipt" className="field min-w-0 flex-1 font-mono uppercase" required maxLength={20} autoComplete="off" /><Button type="submit" look="plain" disabled={pending}>Check</Button></div>
      {state && <Notice live className="mt-3" kind={state.ok ? "info" : "problem"}>{state.ok ? SAYS[state.data] : state.error}</Notice>}
      <p className="mt-3 text-sm text-muted">The answer never says whom you chose.</p>
    </form>
  );
}
export function CheckMark({ where }: { where: [string, string] }) {
  const [state, run, pending] = useActionState(checkMarkAction.bind(null, where), null);
  return (
    <form action={run} className="border-t-[3px] border-ink pt-4">
      <h2 className="text-xl">Was the record rewritten?</h2>
      <label htmlFor="mark" className="mt-1 block text-muted">The mark on an old receipt, 12 letters and digits</label>
      <div className="mt-3 flex gap-2"><input id="mark" name="mark" className="field min-w-0 flex-1 font-mono" required maxLength={64} autoComplete="off" /><Button type="submit" look="plain" disabled={pending}>Test</Button></div>
      {state && <Notice live className="mt-3" kind={state.ok ? (state.data.found ? "info" : "problem") : "problem"}>{!state.ok ? state.error : state.data.found ? `It is still there: line ${state.data.line}, ${state.data.when}. “${state.data.says}” Everything up to that line is as it was when you voted.` : "This mark is not in the record. Either it has a typing mistake, or the record was changed after you voted. Please tell us."}</Notice>}
      <p className="mt-3 text-sm text-muted">Thousands of readers hold a mark, so nobody can quietly change the past.</p>
    </form>
  );
}
