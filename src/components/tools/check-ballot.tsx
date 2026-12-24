"use client";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import type { Answer, Ask } from "@/import/old-ballot.worker";
import type { Layout, OldReport, Role } from "@/import/old-ballot";
import { REASON_TEXT } from "@/lib/ballot";
import { bring } from "@/lib/bring";
import { list, many, num } from "@/lib/words";
import { seen } from "../seen";
import { Button, cx, Field, Notice, Scroll, Spinner, Tag } from "../ui";

const ROLE_NAMES: Record<Role, string> = { time: "Time of the vote", mail: "Email address", address: "IP address", choice: "A category, with the choice in each cell", category: "The name of the category", nominee: "The name of the choice", skip: "Leave it out" };
const PLACES = ["", "first", "second", "third"];
const day = (iso: string) => new Date(`${iso}T12:00:00Z`).toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" });
type Read = Extract<Answer, { kind: "read" }>["sheets"];

export function CheckBallot() {
  const router = useRouter();
  const worker = useRef<Worker | null>(null);
  const top = useRef<HTMLHeadingElement>(null);
  const [name, setName] = useState("");
  const [sheets, setSheets] = useState<Read | null>(null);
  const [at, setAt] = useState(0);
  const [layout, setLayout] = useState<Layout | null>(null);
  const [daily, setDaily] = useState(false);
  const [report, setReport] = useState<OldReport | null>(null);
  const [problem, setProblem] = useState("");
  const [busy, setBusy] = useState(false);
  const [over, setOver] = useState(false);

  useEffect(() => () => worker.current?.terminate(), []);
  useEffect(() => { if (report) top.current?.focus(); }, [report]);
  const ask = (a: Ask, transfer: Transferable[] = []) => {
    setBusy(true);
    setProblem("");
    if (!worker.current) {
      worker.current = new Worker(new URL("../../import/old-ballot.worker.ts", import.meta.url), { type: "module" });
      worker.current.onerror = () => { setBusy(false); setProblem("The check did not start. Reload the page and try again."); };
    }
    worker.current.onmessage = ({ data }: MessageEvent<Answer>) => {
      setBusy(false);
      if (data.kind === "problem") return setProblem(data.message);
      if (data.kind === "read") { setSheets(data.sheets); setAt(0); setLayout(data.sheets[0]!.layout); setReport(null); return; }
      setReport(data.report);
      seen("tool_used", { tool: "check-a-ballot", ballots: 10 ** Math.floor(Math.log10(Math.max(1, data.report.ballots))) });
    };
    worker.current.postMessage(a, transfer);
  };
  const open = async (file: File | undefined) => {
    if (!file) return;
    if (file.size > 25 * 1024 * 1024) return setProblem("The file is larger than 25 MB. Split it and try again.");
    setName(file.name);
    const bytes = await file.arrayBuffer();
    ask({ kind: "read", name: file.name, bytes }, [bytes]);
  };
  const sample = async () => {
    setBusy(true);
    const r = await fetch("/data/old-ballot-sample.csv").catch(() => null);
    if (!r?.ok) { setBusy(false); return setProblem("The sample did not load. Try again."); }
    setName("Our sample file");
    const bytes = await r.arrayBuffer();
    ask({ kind: "read", name: "sample.csv", bytes }, [bytes]);
  };
  const reset = () => { setSheets(null); setLayout(null); setReport(null); setProblem(""); };

  if (report && layout)
    return (
      <div className="grid grid-cols-[minmax(0,1fr)] gap-14">
        <div>
          <p className="text-sm text-muted">{name}</p>
          <h2 ref={top} tabIndex={-1} className="mt-1 text-2xl outline-none sm:text-3xl">{many(report.ballots, "ballot")}, {report.sums.held + report.sums.aside === 0 ? "nothing stands out" : `${num(report.sums.held + report.sums.aside)} worth a look`}</h2>
          <Sums report={report} />
          <p className="mt-5 flex flex-wrap gap-3 no-print"><Button look="plain" size="sm" onClick={() => setReport(null)}>Change the columns</Button><Button look="plain" size="sm" onClick={reset}>Another file</Button><Button look="plain" size="sm" onClick={() => window.print()}>Print the report</Button></p>
        </div>
        {report.missing.length > 0 && <Notice kind="warning" title={`The file has no ${list(report.missing.map((m) => ({ time: "times", mail: "email addresses", address: "IP addresses" })[m]))}`}>So {list(report.missing.map((m) => ({ time: "sudden rises and votes at even intervals", mail: "repeated and throwaway mailboxes", address: "many votes from one connection" })[m]))} cannot be found in it. A quiet report does not mean much then.</Notice>}
        <section>
          <h3 className="text-xl">Why they stand out</h3>
          {report.reasons.length ? (
            <table className="mt-3 w-full max-w-2xl border-t-[3px] border-ink">
              <thead className="sr-only"><tr><th>Reason</th><th>Ballots</th></tr></thead>
              <tbody>{report.reasons.map((r) => <tr key={r.reason} className="border-b border-line"><th scope="row" className="cell pl-0 text-left font-normal">{REASON_TEXT[r.reason] ?? r.reason}</th><td className="cell pr-0 text-right font-semibold tabular-nums">{num(r.n)}</td></tr>)}</tbody>
            </table>
          ) : <p className="mt-2">No ballot shows enough signs to be held.</p>}
        </section>
        <Rises report={report} />
        <Firsts report={report} />
        <div className="border-t-[3px] border-blue bg-blue-wash px-5 py-6 sm:px-7 no-print">
          <h3 className="text-xl">Start next year with the same {many(report.names.length, "category", "categories")}</h3>
          <p className="mt-1 mb-4 max-w-prose">We take the categories and the names that got the most votes, up to ten each. Votes and addresses stay here in your browser.</p>
          <Button onClick={() => { bring("your old ballot", [{ name: "Categories", categories: report.names.map((c) => ({ name: c.category.slice(0, 100), nominees: c.names.filter(Boolean).map((n) => ({ name: n.slice(0, 100) })) })) }]); router.push("/signup?from=check"); }}>Make the ballot</Button>
        </div>
      </div>
    );

  if (layout && sheets)
    return (
      <form className="grid grid-cols-[minmax(0,1fr)] gap-8" onSubmit={(e) => { e.preventDefault(); ask({ kind: "check", sheet: at, layout, daily }); }}>
        <div><p className="text-sm text-muted">{name}</p><h2 className="mt-1 text-2xl">Did we read the columns right?</h2><p className="mt-2 text-muted">{num(sheets[at]!.rows - layout.head - 1)} lines below the column names.</p></div>
        {sheets.length > 1 && <Field id="sheet" label="Sheet"><select id="sheet" className="field max-w-sm" value={at} onChange={(e) => { const i = Number(e.target.value); setAt(i); setLayout(sheets[i]!.layout); }}>{sheets.map((s, i) => <option key={i} value={i}>{s.name}</option>)}</select></Field>}
        <Scroll label="Columns" className="max-h-[32rem] border-t-[3px] border-ink">
          <table className="w-full min-w-xl text-sm">
            <thead><tr className="border-b border-line text-left"><th className="cell pl-0">Column</th><th className="cell">For example</th><th className="cell pr-0">What it is</th></tr></thead>
            <tbody>
              {layout.columns.map((c, i) => (
                <tr key={i} className="border-b border-line">
                  <th scope="row" className="cell max-w-52 truncate pl-0 text-left font-semibold">{c.name}</th>
                  <td className="cell max-w-52 truncate text-muted">{c.sample}</td>
                  <td className="cell pr-0"><select aria-label={`What ${c.name} is`} className={cx("field min-h-10 py-1", c.role === "skip" && "text-muted")} value={c.role} onChange={(e) => setLayout({ ...layout, columns: layout.columns.map((x, j) => (j === i ? { ...x, role: e.target.value as Role } : x)) })}>{Object.entries(ROLE_NAMES).map(([v, n]) => <option key={v} value={v}>{n}</option>)}</select></td>
                </tr>
              ))}
            </tbody>
          </table>
        </Scroll>
        <label className="flex items-start gap-3.5"><input type="checkbox" className="sr-only" checked={daily} onChange={(e) => setDaily(e.target.checked)} /><span className="oval mt-0.5" aria-hidden="true" /><span>Readers could vote once a day<span className="block text-sm text-muted">Then the same address on another day is allowed.</span></span></label>
        {problem && <Notice kind="error" live>{problem}</Notice>}
        <p className="flex flex-wrap gap-3">
          <Button type="submit" size="lg" disabled={busy || !layout.columns.some((c) => c.role === "choice" || c.role === "nominee")}>{busy && <Spinner />}Check the ballot</Button>
          <Button look="plain" size="lg" onClick={reset}>Another file</Button>
        </p>
      </form>
    );

  return (
    <div>
      <label className={cx("grid cursor-pointer place-items-center gap-2 border-2 border-dashed border-edge px-6 py-14 text-center focus-within:outline-3 focus-within:outline-offset-3 focus-within:outline-blue hover:bg-field", over && "bg-blue-wash")} onDragOver={(e) => { e.preventDefault(); setOver(true); }} onDragLeave={() => setOver(false)} onDrop={(e) => { e.preventDefault(); setOver(false); void open(e.dataTransfer.files[0]); }}>
        <input type="file" accept=".csv,.tsv,.txt,.xlsx" className="sr-only" disabled={busy} onChange={(e) => { void open(e.target.files?.[0]); e.target.value = ""; }} />
        <span className="font-head text-xl font-extrabold">{busy ? "Reading" : "Choose the file, or drop it here"}</span>
        <span className="text-muted">CSV or Excel, up to 25 MB, with one line for each ballot or for each vote</span>
      </label>
      {problem && <Notice kind="error" live className="mt-4">{problem}</Notice>}
      <p className="mt-4 flex flex-wrap items-center justify-between gap-x-6 gap-y-2 text-sm"><span>The file is read on your computer. It is not sent to us.</span><button type="button" className="link min-h-11 font-semibold" disabled={busy} onClick={() => void sample()}>No file at hand? Try our sample</button></p>
    </div>
  );
}

function Sums({ report }: { report: OldReport }) {
  const parts = [["bg-blue", report.sums.counted, "look fine"], ["bg-gold", report.sums.held, "need a person to look"], ["striped", report.sums.aside, "should not count"]] as const;
  return (
    <figure className="mt-5">
      <div className="flex h-6 gap-0.5" aria-hidden="true">{parts.map(([tone, n]) => (n > 0 ? <span key={tone} className={tone} style={{ flex: `${n} 0 3px` }} /> : null))}</div>
      <figcaption><ul className="mt-3 flex flex-wrap gap-x-6 gap-y-1 text-sm">{parts.map(([tone, n, text]) => <li key={tone}><span className={cx("mr-2 inline-block h-3.5 w-5 align-[-2px]", tone)} aria-hidden="true" /><b>{num(n)}</b> {text}</li>)}</ul></figcaption>
    </figure>
  );
}

function Rises({ report }: { report: OldReport }) {
  if (report.missing.includes("time")) return null;
  return (
    <section>
      <h3 className="text-xl">{report.rises.length ? `${many(report.rises.length, "sudden rise")} that decided a place` : "No sudden rise decided a place"}</h3>
      <p className="mt-2 max-w-prose">{report.rises.length ? "A business that mails its customers looks just like a bought order. The curve cannot tell you which it was. The voters could, if you ask them." : "No name got far more votes than usual in a short time, or it made no difference."}</p>
      <div className="mt-6 grid gap-x-12 gap-y-10 md:grid-cols-2">{report.rises.slice(0, 12).map((r) => <RiseChart key={`${r.category}${r.nominee}`} rise={r} />)}</div>
      {report.rises.length > 12 && <p className="mt-4 text-sm text-muted">And {num(report.rises.length - 12)} more.</p>}
    </section>
  );
}

function RiseChart({ rise }: { rise: OldReport["rises"][number] }) {
  const [on, setOn] = useState<number | null>(null);
  const most = Math.max(...rise.days.map((d) => Math.max(d.own, d.rest)));
  const shown = on === null ? null : rise.days[on]!;
  return (
    <figure>
      <figcaption><p className="font-head text-lg font-extrabold">{rise.nominee}</p><p className="text-sm text-muted">{rise.category}. {num(rise.votes)} votes where {num(rise.usual)} {rise.usual === 1 ? "was" : "were"} usual, enough for {PLACES[rise.place]} place.</p></figcaption>
      <div className="mt-3 flex h-32 items-end gap-[3px] border-b border-ink" onMouseLeave={() => setOn(null)} aria-hidden="true">
        {rise.days.map((d, i) => (
          <span key={d.day} className={cx("flex h-full max-w-9 min-w-0 flex-1 items-end gap-px", on === i && "bg-field")} onMouseEnter={() => setOn(i)}>
            <span className="flex-1 rounded-t-[3px] bg-ink" style={{ height: `${(d.own / most) * 100}%` }} /><span className="flex-1 rounded-t-[3px] bg-edge" style={{ height: `${(d.rest / most) * 100}%` }} />
          </span>
        ))}
      </div>
      <p className="mt-1.5 flex justify-between gap-4 text-sm text-muted" aria-hidden="true"><span>{day(rise.days[0]!.day)}</span>{shown && <span className="text-ink">{day(shown.day)}: {num(shown.own)} and {num(shown.rest)}</span>}<span>{day(rise.days.at(-1)!.day)}</span></p>
      <p className="mt-1 flex flex-wrap gap-x-5 text-sm" aria-hidden="true"><span><span className="mr-2 inline-block size-3 bg-ink align-[-1px]" />This name</span><span><span className="mr-2 inline-block size-3 bg-edge align-[-1px]" />All others in the category</span></p>
      <details className="mt-1 text-sm"><summary className="link w-fit">Numbers</summary>
        <table className="mt-2 w-full"><thead><tr className="text-left"><th className="cell pl-0">Day</th><th className="cell text-right">This name</th><th className="cell pr-0 text-right">All others</th></tr></thead><tbody>{rise.days.map((d) => <tr key={d.day} className="border-t border-line"><th scope="row" className="cell pl-0 text-left font-normal">{day(d.day)}</th><td className="cell text-right">{num(d.own)}</td><td className="cell pr-0 text-right">{num(d.rest)}</td></tr>)}</tbody></table>
      </details>
    </figure>
  );
}

function Firsts({ report }: { report: OldReport }) {
  const changed = report.categories.filter((c) => c.changed);
  return (
    <section>
      <h3 className="text-xl">{changed.length ? `${many(changed.length, "first place")} would change` : "No first place would change"}</h3>
      <p className="mt-2 max-w-prose">{report.sums.aside === 1 ? "If the one ballot that should not count is left out." : `If the ${num(report.sums.aside)} ballots that should not count are left out.`} Those that need a person to look are still in.</p>
      <Scroll label="First places" className="mt-4 max-h-[30rem] border-t-[3px] border-ink">
        <table className="w-full min-w-xl text-sm">
          <thead><tr className="border-b border-line text-left"><th className="cell pl-0">Category</th><th className="cell text-right">Votes</th><th className="cell">First as the file says</th><th className="cell pr-0">Without them</th></tr></thead>
          <tbody>{[...changed, ...report.categories.filter((c) => !c.changed)].map((c) => <tr key={c.name} className={cx("border-b border-line", c.changed && "bg-red-wash")}><th scope="row" className={cx("cell text-left font-semibold", !c.changed && "pl-0")}>{c.name}</th><td className="cell text-right tabular-nums">{num(c.votes)}</td><td className="cell">{list(c.first)}</td><td className="cell">{c.changed ? <>{c.after.length ? list(c.after) : "Nobody"} <Tag tone="red">Changed</Tag></> : <span className="text-muted">Same</span>}</td></tr>)}</tbody>
        </table>
      </Scroll>
    </section>
  );
}
