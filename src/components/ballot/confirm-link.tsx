"use client";
import Link from "next/link";
import { useState, useTransition } from "react";
import { confirmLinkAction, type Shown } from "@/app/(paper)/[publication]/[ballot]/actions";
import { Button, Notice, Spinner } from "../ui";
import { ReceiptCard } from "./receipt";

/** Mail scanners open every link, so the page asks for one more press before it counts. */
export function ConfirmLink({ token, where, ...rest }: { token: string; where: [string, string]; title: string; paper: string; url: string; daily: boolean; phase: "nominate" | "vote"; closes: string }) {
  const [receipt, setReceipt] = useState<Shown | null>(null);
  const [error, setError] = useState("");
  const [pending, start] = useTransition();
  if (receipt) return <ReceiptCard receipt={receipt} shared={!receipt.remembered} {...rest} />;
  return (
    <div className="mx-auto grid max-w-lg gap-5 border-t-[3px] border-own pt-6">
      <h1 className="text-3xl">Confirm your {rest.phase === "vote" ? "ballot" : "nominations"}</h1>
      <p className="text-muted">One press, and your choices for {rest.title} are in.</p>
      {error && <Notice kind="problem" live action={<Link className="link" href={`/${where.join("/")}`}>Back to the ballot</Link>}>{error}</Notice>}
      <Button look="own" size="lg" className="w-fit" disabled={pending || !token} onClick={() => start(async () => { setError(""); const r = await confirmLinkAction(where, token); if (r.ok) setReceipt(r.data); else setError(r.error); })}>
        {pending && <Spinner />}Confirm
      </Button>
    </div>
  );
}
