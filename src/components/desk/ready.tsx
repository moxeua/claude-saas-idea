"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { prepareReadyAction } from "@/app/admin/actions";
import { deleteReadyAction, takeReadyAction } from "@/app/ready/actions";
import { bring, type BroughtGroup } from "@/lib/bring";
import { many } from "@/lib/words";
import { ConfirmButton, useAction } from "../forms";
import { CopyButton } from "../tools/copy";
import { Button, Field, Notice, Spinner } from "../ui";
import { Paste } from "./paste";

/** For the paper: takes the prepared list along into their own account. */
export function TakeOver({ token }: { token: string }) {
  const router = useRouter();
  const { pending, error, run } = useAction();
  return (
    <div>
      <Button size="lg" disabled={pending} onClick={() => run(() => takeReadyAction(token), ({ data }) => { bring("your own winners", data.tree, { name: data.paper, place: data.place, title: data.title }); router.push("/signup?from=ready"); })}>{pending && <Spinner />}Take it over</Button>
      {error && <Notice className="mt-3" kind="problem" live>{error}</Notice>}
    </div>
  );
}
export function DropLink({ token }: { token: string }) {
  const router = useRouter();
  return <ConfirmButton look="quiet" size="sm" title="Delete this page?" text="The list and this link go for good. A ballot you have already made from it stays yours." confirm="Delete it" action={() => deleteReadyAction(token)} then={() => router.push("/")}>Delete this page now</ConfirmButton>;
}

/** For the owner: a list from a paper's own page, and a link to send. */
export function Prepare({ year }: { year: number }) {
  const [tree, setTree] = useState<BroughtGroup[] | null>(null);
  const [d, setD] = useState({ paper: "", place: "", title: "", sourceUrl: "" });
  const [link, setLink] = useState("");
  const { pending, error, run } = useAction();
  const title = d.title || (d.place ? `Best of ${d.place} ${year}` : "");
  const input = (k: keyof typeof d, label: string, more: { hint?: string; value?: string; type?: string } = {}) => <Field id={k} label={label} hint={more.hint}><input id={k} type={more.type} className="field" value={more.value ?? d[k]} onChange={(e) => setD({ ...d, [k]: e.target.value })} required aria-describedby={more.hint && `${k}-hint`} /></Field>;
  if (link)
    return (
      <Notice kind="done" live title="The link is ready">
        <p className="break-all select-all">{link}</p>
        <p className="mt-2">Copy it now. Only a fingerprint of it is kept, so it cannot be shown again.</p>
        <div className="mt-3 flex flex-wrap gap-3"><CopyButton text={() => link}>Copy the link</CopyButton><Button look="quiet" onClick={() => { setLink(""); setTree(null); setD({ paper: "", place: "", title: "", sourceUrl: "" }); }}>Prepare another one</Button></div>
      </Notice>
    );
  if (!tree) return <Paste has={false} use={setTree} />;
  return (
    <form className="grid max-w-xl gap-5" onSubmit={(e) => { e.preventDefault(); run(() => prepareReadyAction({ ...d, title, tree }), (r) => setLink(r.data.link)); }}>
      <p><b>{many(tree.reduce((n, g) => n + g.categories.length, 0), "category", "categories")}.</b> <button type="button" className="link" onClick={() => setTree(null)}>Paste another list</button></p>
      {input("paper", "Paper")}
      {input("place", "Town or area")}
      {input("title", "Name of the ballot", { value: title })}
      {input("sourceUrl", "Where the paper published these winners", { type: "url", hint: "The page names it, so that they see where the list comes from." })}
      {error && <Notice kind="problem" live>{error}</Notice>}
      <Button type="submit" className="w-fit" disabled={pending}>{pending && <Spinner />}Make the link</Button>
    </form>
  );
}
