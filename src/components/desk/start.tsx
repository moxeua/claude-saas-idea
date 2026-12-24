"use client";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { createBallotAction, createPublicationAction } from "@/app/app/desk-actions";
import { bringNothing, readBrought, type Brought } from "@/lib/bring";
import { SETS } from "@/lib/ready";
import { many } from "@/lib/words";
import { ActionForm, Submit, useAction } from "../forms";
import { Button, cx, Field, Notice, Spinner } from "../ui";
import { PublicationFields } from "./publication";

type Paper = { id: string; name: string; place: string };
const WAYS = [
  ...Object.entries(SETS).map(([id, s]) => ({ id, name: s.name, text: `Ready list: ${s.text}` })),
  { id: "paste", name: "Last year’s list", text: "Paste it from your website, a document or a spreadsheet" },
  { id: "type", name: "An empty ballot", text: "Type the categories yourself" },
];

/** Two short steps from a new account to a ballot that can be looked at. */
export function Start({ papers, first }: { papers: Paper[]; first: boolean }) {
  const router = useRouter();
  const [paper, setPaper] = useState<Paper | null>(papers[0] ?? null);
  const [place, setPlace] = useState("");
  const [title, setTitle] = useState<string | null>(null);
  const [way, setWay] = useState("town");
  const [brought, setBrought] = useState<Brought | null>(null);
  const { pending, error, run } = useAction();
  useEffect(() => {
    // Only the browser knows what was prepared in a free tool before signing up.
    const b = readBrought();
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (b) { setBrought(b); setWay("tool"); if (b.paper) setTitle(b.paper.title); }
  }, []);
  const ways = brought ? [{ id: "tool", name: `What you prepared: ${brought.from}`, text: many(brought.tree.reduce((n, g) => n + g.categories.length, 0), "category", "categories") }, ...WAYS] : WAYS;
  const year = new Date().getFullYear() + (new Date().getMonth() > 9 ? 1 : 0);
  if (!paper)
    return (
      <div className="mx-auto w-full max-w-xl">
        <p className="text-sm font-semibold text-muted">Step 1 of 2</p>
        <h1 className="mt-1 text-3xl">Who runs the vote?</h1>
        <p className="mt-2 mb-7 text-muted">Readers see this name on the ballot. Votes from far outside your area get a second look.</p>
        <ActionForm action={async (previous, d) => { const r = await createPublicationAction(previous, d); if (r.ok) { setPlace(String(d.get("place"))); setPaper({ ...r.data, place: String(d.get("place")) }); } return r.ok ? { ok: true } : r; }}>
          <PublicationFields key={brought?.paper?.name} start={brought?.paper} />
          <Submit size="lg" className="w-fit" busy="One moment">Next</Submit>
        </ActionForm>
      </div>
    );
  const name = title ?? `Best of ${paper.place || place} ${year}`;
  return (
    <div className="mx-auto w-full max-w-2xl">
      {first && <p className="text-sm font-semibold text-muted">Step 2 of 2</p>}
      <h1 className="mt-1 text-3xl">What do readers vote on?</h1>
      <p className="mt-2 mb-7 text-muted">Nothing is public yet. You can change everything on the next page.</p>
      <form className="grid gap-6" onSubmit={(e) => { e.preventDefault(); run(() => createBallotAction({ publicationId: paper.id, title: name, year, set: way, brought: way === "tool" ? brought?.tree : undefined }), (r) => { if (way === "tool") bringNothing(); router.push(`/app/ballots/${r.data.id}${way === "paste" ? "/categories?paste=1" : way === "type" ? "/categories" : ""}`); }); }}>
        {papers.length > 1 && <Field id="paper" label="Paper"><select id="paper" className="field" value={paper.id} onChange={(e) => setPaper(papers.find((p) => p.id === e.target.value)!)}>{papers.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select></Field>}
        <Field id="title" label="Name of the ballot"><input id="title" className="field" value={name} onChange={(e) => setTitle(e.target.value)} required maxLength={90} /></Field>
        <fieldset>
          <legend className="mb-2 font-semibold">Start with</legend>
          <div className="border-t border-line">
            {ways.map((w) => (
              <label key={w.id} className={cx("flex cursor-pointer items-center gap-4 border-b border-line px-2 py-3", way === w.id ? "bg-blue-wash" : "hover:bg-field")}>
                <input type="radio" name="way" className="sr-only" checked={way === w.id} onChange={() => setWay(w.id)} />
                <span className="oval" aria-hidden="true" />
                <span><b className="block">{w.name}</b><span className="text-sm text-muted">{w.text}</span></span>
              </label>
            ))}
          </div>
        </fieldset>
        {error && <Notice kind="problem" live>{error}</Notice>}
        <Button type="submit" size="lg" className="w-fit" disabled={pending}>{pending && <Spinner />}Create the ballot</Button>
      </form>
    </div>
  );
}
