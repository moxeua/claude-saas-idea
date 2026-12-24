"use client";
import Link from "next/link";
import { useState, useTransition } from "react";
import { confirmLinkAction, type Shown } from "@/app/(paper)/[publication]/[ballot]/actions";
import { reach } from "@/lib/reach";
import type { Waiting } from "@/server/services/voting";
import { Button, Notice, Spinner } from "../ui";
import { ReceiptCard } from "./receipt";

type Props = { token: string; where: [string, string]; waiting: Waiting | null; problem: string; title: string; paper: string; url: string; daily: boolean; phase: "nominate" | "vote"; closes: string };

/** Mail scanners open every link, so the page asks for one more press. It shows the choices first, because somebody else can have typed this address. */
export function ConfirmLink({ token, where, waiting, problem, ...rest }: Props) {
  const [receipt, setReceipt] = useState<Shown | null>(null);
  const [optIn, setOptIn] = useState(Boolean(waiting?.optIn));
  const [error, setError] = useState(problem);
  const [pending, start] = useTransition();
  if (receipt) return <ReceiptCard receipt={receipt} shared={!receipt.remembered} {...rest} />;
  const back = <Link className="link" href={`/${where.join("/")}`}>Back to the ballot</Link>;
  if (!waiting)
    return (
      <div className="mx-auto grid max-w-lg gap-5 border-t-[3px] border-own pt-6">
        <h1 className="text-3xl">{rest.title}</h1>
        <Notice kind="info" action={back}>{problem}</Notice>
      </div>
    );
  return (
    <div className="mx-auto grid max-w-lg gap-5 border-t-[3px] border-own pt-6">
      <h1 className="text-3xl">{rest.phase === "vote" ? "Is this your ballot?" : "Are these your nominations?"}</h1>
      <dl className="max-h-[45vh] overflow-y-auto border-y border-line" tabIndex={0} aria-label="Your choices">
        {waiting.choices.map((c) => <div key={c.category} className="flex justify-between gap-6 border-b border-line py-2 last:border-b-0"><dt className="text-muted">{c.category}</dt><dd className="text-right font-semibold">{c.name}</dd></div>)}
      </dl>
      {waiting.before && <Notice kind="warning">You have voted here before with this address. In the categories above, these choices take the place of the earlier ones.</Notice>}
      {waiting.optIn && (
        <label className="flex min-h-8 items-start gap-3">
          <input type="checkbox" checked={optIn} onChange={(e) => setOptIn(e.target.checked)} className="mt-1 size-5 shrink-0 accent-own" />
          <span>{waiting.optIn}</span>
        </label>
      )}
      {error && <Notice kind="problem" live action={back}>{error}</Notice>}
      <Button look="own" size="lg" className="w-fit" disabled={pending} onClick={() => start(async () => { setError(""); const r = await reach(() => confirmLinkAction(where, token, optIn)); if (r.ok) setReceipt(r.data); else setError(r.error); })}>
        {pending && <Spinner />}{rest.phase === "vote" ? "Yes, count my ballot" : "Yes, send my names"}
      </Button>
      <p className="text-sm text-muted">Not yours? Close this page. Without your press nothing is counted, and the choices are deleted within a day.</p>
    </div>
  );
}
