"use client";
import { useState, useTransition } from "react";
import { answerLookAction } from "@/app/(paper)/look/actions";
import { Button, Notice } from "../ui";

export function SecondLook({ v, s, title, paper, late, answered }: { v: string; s: string; title: string; paper: string; late: boolean; answered: boolean }) {
  const [said, setSaid] = useState<"yes" | "no" | null>(null);
  const [error, setError] = useState("");
  const [pending, start] = useTransition();
  const say = (yes: boolean) => start(async () => { const r = await answerLookAction(v, s, yes); if (r.ok) setSaid(yes ? "yes" : "no"); else setError(r.error); });
  if (late) return <><h1 className="text-3xl">The count is finished</h1><p className="mt-3 text-muted">Thank you for coming back. Answers came in until the count of {title} was locked.</p></>;
  if (said) return <><h1 className="text-3xl">Thank you</h1><p className="mt-3 text-muted">{said === "yes" ? "Nothing else to do. Your vote stays as it is." : "We passed that on. Somebody else may have used your address to vote."}</p></>;
  return (
    <>
      <h1 className="text-3xl">Did you vote in {title}?</h1>
      <p className="mt-3 text-lg">{paper} asks many voters this after voting closes, whomever they voted for. Your answer helps to tell real readers from bought votes. It does not show whom you chose, and you get no more mail about this ballot.</p>
      {answered && <Notice className="mt-5">You answered already. You can change your answer.</Notice>}
      {error && <Notice className="mt-5" kind="problem" live>{error}</Notice>}
      <div className="mt-6 flex flex-wrap gap-3">
        <Button size="lg" disabled={pending} onClick={() => say(true)}>Yes, that was me</Button>
        <Button size="lg" look="plain" disabled={pending} onClick={() => say(false)}>No, I did not</Button>
      </div>
    </>
  );
}
