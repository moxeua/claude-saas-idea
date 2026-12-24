"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { createPollAction } from "@/app/app/desk-actions";
import { zoneName } from "@/lib/dates";
import { useAction } from "../forms";
import { Button, Field, Notice, Spinner } from "../ui";

export function PollForm({ papers, until }: { papers: { id: string; name: string; zone: string }[]; until: string }) {
  const router = useRouter();
  const [paper, setPaper] = useState(papers[0]!.id);
  const [question, setQuestion] = useState("");
  const [answers, setAnswers] = useState(["", "", ""]);
  const [end, setEnd] = useState(until);
  const { pending, error, run } = useAction();
  return (
    <form className="grid max-w-2xl gap-6" onSubmit={(e) => { e.preventDefault(); run(() => createPollAction({ publicationId: paper, question, answers, until: end }), (r) => router.push(`/app/ballots/${r.data.id}/share`)); }}>
      {papers.length > 1 && <Field id="paper" label="Paper"><select id="paper" className="field" value={paper} onChange={(e) => setPaper(e.target.value)}>{papers.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select></Field>}
      <Field id="question" label="Question"><input id="question" className="field" value={question} onChange={(e) => setQuestion(e.target.value)} required maxLength={90} placeholder="Which band should open the summer festival?" /></Field>
      <fieldset>
        <legend className="mb-1.5 font-semibold">Answers</legend>
        <div className="grid gap-2">{answers.map((a, i) => <input key={i} className="field" aria-label={`Answer ${i + 1}`} value={a} maxLength={80} required={i < 2} onChange={(e) => setAnswers(answers.map((x, j) => (j === i ? e.target.value : x)))} />)}</div>
        {answers.length < 12 && <Button size="sm" look="quiet" className="mt-2" onClick={() => setAnswers([...answers, ""])}>One more answer</Button>}
      </fieldset>
      <Field id="until" label="Closes" hint={`${zoneName(papers.find((p) => p.id === paper)!.zone)} time. The result goes up by itself then.`}><input id="until" type="datetime-local" className="field max-w-72" value={end} onChange={(e) => setEnd(e.target.value)} required aria-describedby="until-hint" /></Field>
      {error && <Notice kind="problem" live>{error}</Notice>}
      <Button type="submit" size="lg" className="w-fit" disabled={pending}>{pending && <Spinner />}Open the poll</Button>
    </form>
  );
}
