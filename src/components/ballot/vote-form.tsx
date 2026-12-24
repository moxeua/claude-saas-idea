"use client";
import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import { confirmCodeAction, notMeAction, sendCodeAction, startedAction, voteAgainAction, type Shown } from "@/app/(paper)/[publication]/[ballot]/actions";
import { nameKey, similar } from "@/lib/names";
import { reach } from "@/lib/reach";
import { many } from "@/lib/words";
import { Rosette } from "../rosette";
import { Button, cx, Notice, Spinner } from "../ui";
import { dropSecondClick, keepCode, keptCode, startClock, useKept, visit } from "./kept";
import { ReceiptCard } from "./receipt";

export interface FormNominee { id: string; name: string; about: string; link: string | null; imageId: string | null; paid: boolean }
export interface FormGroup { id: string; name: string; categories: { id: string; name: string; sponsor: { name: string; link: string | null; imageId: string | null } | null; nominees: FormNominee[] }[] }
interface Props {
  where: [string, string];
  ballotId: string;
  title: string;
  paper: string;
  phase: "nominate" | "vote";
  groups: FormGroup[];
  min: number;
  daily: boolean;
  known: { who: string; receipt: string; picks: Record<string, string>; votedToday: boolean } | null;
  optIn: string;
  url: string;
  closes: string;
  embedded?: boolean;
  /** A preview shows everything and sends nothing. */
  preview?: boolean;
  poll?: boolean;
  /** The sample on our website: the whole way of a voter, without sending or storing anything. */
  demo?: { code: string; mark: string };
}
type Step = { at: "pick" } | { at: "address" } | { at: "code"; ticket: string; to: string } | { at: "done"; receipt: Shown };

export function VoteForm(p: Props) {
  const [kept, save, clear] = useKept(`fr:${p.phase}:${p.ballotId}`);
  const [known, setKnown] = useState(p.known);
  const [step, setStep] = useState<Step>({ at: "pick" });
  const [error, setError] = useState("");
  const [pending, start] = useTransition();
  const [form, setForm] = useState({ email: "", optIn: false, shared: false });
  const top = useRef<HTMLDivElement>(null);
  const started = useRef(false);
  const categories = useMemo(() => p.groups.flatMap((g) => g.categories), [p.groups]);
  const valid = useMemo(() => new Map(categories.map((c) => [c.id, new Set(c.nominees.map((n) => n.id))])), [categories]);
  const voting = p.phase === "vote";
  // Whoever comes back sees the earlier choice. A new choice on this device wins over it.
  const base = voting && known && !(p.daily && !known.votedToday) ? known.picks : {};
  const chosen = Object.fromEntries(Object.entries({ ...base, ...kept }).filter(([c, v]) => v.trim() && valid.has(c) && (!voting || valid.get(c)!.has(v))));
  const n = Object.keys(chosen).length;
  const need = voting ? Math.min(p.min, categories.length) : 1;
  const missing = Math.max(0, need - n);

  useEffect(startClock, []);
  useEffect(() => {
    // Only the browser knows that a code was on its way when the page was loaded again.
    const code = keptCode(p.ballotId);
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (code && !p.demo) setStep({ at: "code", ...code });
  }, [p.ballotId, p.demo]);
  const go = (next: Step) => { dropSecondClick(); setError(""); setStep(next); if (!p.demo) keepCode(p.ballotId, next.at === "code" ? next : null); requestAnimationFrame(() => { top.current?.scrollIntoView({ block: "start" }); (top.current?.querySelector<HTMLElement>("#email, #code") ?? top.current)?.focus({ preventScroll: true }); if (p.embedded) parent.postMessage({ fairest: "top" }, "*"); }); };
  const pick = (category: string, value: string) => {
    if (!started.current && !p.preview && !p.demo) { started.current = true; void startedAction(p.where); }
    const next = { ...kept };
    if (value) next[category] = value; else delete next[category];
    save(next);
  };
  const cast = () => {
    if (missing) return setError(voting ? `Vote in at least ${need} categories. ${missing} more to go.` : "Write at least one name first.");
    if (p.preview) return setError("This is a preview. Votes are taken once the ballot is public.");
    if (!known) return go({ at: "address" });
    start(async () => {
      const r = await reach(() => voteAgainAction(p.where, { ...payload(), visit: visit() }));
      if (!r.ok) return r.code === "forbidden" ? (setKnown(null), go({ at: "address" })) : setError(r.error);
      clear();
      setKnown({ ...known, picks: chosen, votedToday: true });
      go({ at: "done", receipt: r.data });
    });
  };
  const payload = () => (voting ? { picks: chosen, names: {} } : { picks: {}, names: chosen });
  const send = () => start(async () => {
    setError("");
    if (p.demo) return go({ at: "code", ticket: "", to: form.email.replace(/^(.)[^@]*/, "$1…") });
    const r = await reach(() => sendCodeAction(p.where, { ...payload(), visit: visit(), ...form }));
    if (!r.ok) return setError(r.error);
    go({ at: "code", ...r.data });
  });
  const confirm = (ticket: string, code: string) => start(async () => {
    setError("");
    if (p.demo) return code.replace(/\D/g, "") === p.demo.code ? go({ at: "done", receipt: { receipt: "SAMPLE-7K3M-Q9", mark: p.demo.mark, categories: n, total: n, remembered: true } as Shown }) : setError(`In this sample the code is always ${p.demo.code}.`);
    const r = await reach(() => confirmCodeAction(p.where, ticket, code, Boolean(p.embedded)));
    if (!r.ok) return setError(r.error);
    clear();
    go({ at: "done", receipt: r.data });
  });
  const problem = error && <Notice kind="problem" live>{error}</Notice>;

  return (
    <div ref={top} tabIndex={-1} className="scroll-mt-4 outline-none">
      {step.at === "done" && <ReceiptCard receipt={step.receipt} paper={p.paper} title={p.title} url={p.url} daily={p.daily && voting} phase={p.phase} shared={!step.receipt.remembered} closes={p.closes} onMore={() => (step.receipt.remembered ? window.location.reload() : go({ at: "pick" }))} />}
      {step.at === "address" && (
        <form className="slide-in mx-auto grid max-w-lg gap-5 border-t-[3px] border-own pt-6" onSubmit={(e) => { e.preventDefault(); send(); }}>
          <div>
            <h2 className="text-2xl">Where should the code go?</h2>
            <p className="mt-2 text-muted">{voting ? `Your ${many(n, "vote")} count once you type the code from our mail. One mailbox, one ballot.` : `Your ${many(n, "nomination")} count once you type the code from our mail.`}</p>
          </div>
          <div className="grid gap-1.5">
            <label htmlFor="email" className="font-semibold">Your email address</label>
            <input id="email" type="email" className="field" autoComplete="email" inputMode="email" required maxLength={254} value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} aria-describedby="email-why" />
            <p id="email-why" className="text-sm text-muted">We use it to count each person once. {p.paper} gets it only if you tick the first box.</p>
          </div>
          <Tick checked={form.optIn} onChange={(optIn) => setForm({ ...form, optIn })}>{p.optIn}</Tick>
          <Tick checked={form.shared} onChange={(shared) => setForm({ ...form, shared })}>This is a shared device. Do not remember me here.</Tick>
          {problem}
          <div className="flex flex-wrap gap-3">
            <Button look="own" type="submit" disabled={pending}>{pending && <Spinner />}{pending ? "Sending" : "Send my code"}</Button>
            <Button look="quiet" onClick={() => go({ at: "pick" })}>Back to the ballot</Button>
          </div>
        </form>
      )}
      {step.at === "code" && <CodeStep to={step.to} demo={p.demo?.code} pending={pending} problem={problem} onCode={(c) => confirm(step.ticket, c)} onAgain={() => go({ at: "address" })} />}
      {step.at === "pick" && (
        <>
          {known && (
            <p className="mb-6 flex flex-wrap items-center gap-x-4 gap-y-1 border-y border-line py-3 text-sm">
              <span>{voting ? "Voting" : "Nominating"} as <b>{known.who}</b>. {known.votedToday ? (p.daily && voting ? "You voted today. You can still change it, and vote again tomorrow." : "Your choices are in. You can change them until closing.") : "You can vote again today."}</span>
              <button type="button" className="link min-h-9" onClick={() => start(async () => { await notMeAction(p.where, Boolean(p.embedded)); clear(); setKnown(null); })}>Not you?</button>
            </p>
          )}
          <GroupNav groups={p.groups} chosen={chosen} />
          {p.groups.map((g) => (
            <section key={g.id} id={`g-${g.id}`} aria-labelledby={`h-${g.id}`} className="mt-10 first:mt-0">
              {(p.groups.length > 1 || !p.poll) && <h2 id={`h-${g.id}`} className="mb-5 border-b-[3px] border-ink pb-1.5 text-2xl">{g.name}</h2>}
              <div className={cx("grid gap-x-10 gap-y-9", !p.poll && "md:grid-cols-2")}>
                {g.categories.map((c) => voting
                  ? <Race key={c.id} c={c} value={chosen[c.id] ?? ""} onPick={(v) => pick(c.id, v)} base={p.demo ? null : `/${p.where.join("/")}`} hideName={p.poll} />
                  : <Nominate key={c.id} c={c} value={kept[c.id] ?? ""} onType={(v) => pick(c.id, v)} />)}
              </div>
            </section>
          ))}
          <div data-bar={p.embedded ? undefined : ""} className={cx("z-20 mt-12 -mx-4 border-t-[3px] border-ink bg-paper px-4 py-3 sm:mx-0 sm:px-0", !p.embedded && "sticky bottom-0")}>
            {problem && <div className="mb-3">{problem}</div>}
            <div className="flex items-center gap-4">
              <Rosette className="size-14 shrink-0" pleats={Math.min(48, Math.max(12, categories.length))} parts={[{ tone: "own", n }, { tone: "blank", n: Math.max(0, categories.length - n) }]} />
              <p className="min-w-0 flex-1 text-sm leading-snug sm:text-base" aria-live="polite">
                <b>{p.poll ? (n ? "Your answer is chosen" : "Choose one answer") : `${n} of ${many(categories.length, "category", "categories")}`}</b>
                {!p.poll && <span className="block text-muted">{missing && voting ? `${missing} more to go` : voting ? "Skip any you do not know" : "Fill in as many as you like"}</span>}
              </p>
              <Button look="own" onClick={cast} disabled={pending} className="shrink-0">{pending && <Spinner />}{known ? (voting ? "Save my ballot" : "Send my names") : voting ? "Cast my ballot" : "Send my names"}</Button>
            </div>
          </div>
        </>
      )}
    </div>
  );
}

function Tick({ checked, onChange, children }: { checked: boolean; onChange: (v: boolean) => void; children: React.ReactNode }) {
  return (
    <label className="flex min-h-8 items-start gap-3">
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} className="mt-1 size-5 shrink-0 accent-own" />
      <span>{children}</span>
    </label>
  );
}

function GroupNav({ groups, chosen }: { groups: FormGroup[]; chosen: Record<string, string> }) {
  if (groups.length < 2) return null;
  return (
    <nav aria-label="Groups" className="mb-10 flex flex-wrap gap-2">
      {groups.map((g) => {
        const done = g.categories.filter((c) => chosen[c.id]).length;
        return <a key={g.id} href={`#g-${g.id}`} className="tail inline-flex min-h-10 items-center gap-2 bg-own-wash pr-6 pl-3 text-sm font-semibold hover:bg-field-deep">{g.name}<span className="font-normal text-muted tabular-nums">{done}/{g.categories.length}</span></a>;
      })}
    </nav>
  );
}

/** One race on the ballot: a name, ovals to fill in, and a way to change your mind. */
export function Race({ c, value, onPick, base, hideName }: { c: FormGroup["categories"][number]; value: string; onPick: (v: string) => void; base: string | null; hideName?: boolean }) {
  return (
    <fieldset id={`c-${c.id}`} className="scroll-mt-6">
      <legend className={cx("w-full font-head text-lg font-extrabold", hideName && "sr-only")}>{c.name}</legend>
      {c.sponsor && <p className="mt-0.5 flex items-center gap-2 text-sm text-muted">Paid. Presented by {c.sponsor.link ? <a className="font-semibold text-ink underline underline-offset-4" href={c.sponsor.link} rel="sponsored nofollow noopener" target="_blank">{c.sponsor.name}</a> : <b className="text-ink">{c.sponsor.name}</b>}</p>}
      <ul className={cx("border-t border-line", !hideName && "mt-2")}>
        {c.nominees.map((n) => (
          <li key={n.id} className={cx("border-b border-line", value === n.id && "bg-own-wash")}>
            <div className="flex items-start">
              <label className="flex min-h-12 min-w-0 flex-1 items-start gap-3 px-1 py-3 hover:bg-own-wash">
                <input type="radio" name={`c-${c.id}`} value={n.id} checked={value === n.id} onChange={() => onPick(n.id)} className="sr-only" />
                <span className="oval mt-1" aria-hidden="true" />
                <span className="min-w-0">
                  <span className="font-semibold">{n.name}</span>
                  {n.paid && <span className="ml-2 rounded bg-gold-wash px-1.5 py-0.5 text-xs font-semibold text-gold-ink">Paid</span>}
                  {n.about && <span className="mt-0.5 block text-sm text-muted">{n.about}</span>}
                </span>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                {n.imageId && <img src={`/api/image/${n.imageId}`} alt="" loading="lazy" className="ml-auto h-16 w-20 shrink-0 object-cover" />}
              </label>
              {base && <a href={`${base}/n/${n.id}`} className="inline-flex min-h-12 items-center px-2 text-sm text-muted underline underline-offset-4 hover:text-ink" aria-label={`About ${n.name}`}>About</a>}
            </div>
          </li>
        ))}
      </ul>
      {value && <button type="button" className="link mt-1 min-h-9 text-sm" onClick={() => onPick("")}>Skip this one</button>}
    </fieldset>
  );
}

function Nominate({ c, value, onType }: { c: FormGroup["categories"][number]; value: string; onType: (v: string) => void }) {
  const near = value.trim().length > 1 ? similar(value, c.nominees.map((n) => ({ ...n, key: nameKey(n.name) }))).filter((n) => n.name !== value).slice(0, 3) : [];
  return (
    <div id={`c-${c.id}`} className="scroll-mt-6">
      <label htmlFor={`i-${c.id}`} className="font-head text-lg font-extrabold">{c.name}</label>
      <input id={`i-${c.id}`} className="field mt-2" maxLength={80} autoComplete="off" placeholder="Write one name" value={value} onChange={(e) => onType(e.target.value)} />
      {near.length > 0 && (
        <p className="mt-2 flex flex-wrap items-center gap-2 text-sm">
          <span className="text-muted">Already on the list:</span>
          {near.map((n) => <button key={n.id} type="button" onClick={() => onType(n.name)} className="min-h-9 rounded bg-own-wash px-3 font-semibold hover:bg-field-deep">{n.name}</button>)}
        </p>
      )}
    </div>
  );
}

function CodeStep({ to, demo, pending, problem, onCode, onAgain }: { to: string; demo?: string; pending: boolean; problem: React.ReactNode; onCode: (code: string) => void; onAgain: () => void }) {
  const [code, setCode] = useState("");
  return (
    <form className="slide-in mx-auto grid max-w-lg gap-5 border-t-[3px] border-own pt-6" onSubmit={(e) => { e.preventDefault(); onCode(code); }}>
      <div>
        <h2 className="text-2xl">Type the six digits</h2>
        {demo ? <p className="mt-2">On a real ballot they are in a mail to {to} now. This is the sample, so nothing was sent. <b>Type {demo.slice(0, 3)} {demo.slice(3)}.</b></p> : <p className="mt-2 text-muted">We sent them to <b className="text-ink">{to}</b>. They work for 30 minutes. Look in the spam folder too.</p>}
      </div>
      <div className="grid gap-1.5">
        <label htmlFor="code" className="font-semibold">Code from the mail</label>
        <input id="code" className="field max-w-56 text-center font-head text-2xl tracking-[0.2em]" style={{ fontVariantNumeric: "tabular-nums" }} inputMode="numeric" autoComplete="one-time-code" pattern="[0-9 ]{6,7}" maxLength={7} required value={code} onChange={(e) => { const v = e.target.value.replace(/[^\d ]/g, ""); setCode(v); if (v.replace(/\D/g, "").length === 6 && code.replace(/\D/g, "").length === 5 && !pending) onCode(v); }} />
      </div>
      {problem}
      <div className="flex flex-wrap gap-3">
        <Button look="own" type="submit" disabled={pending}>{pending && <Spinner />}{pending ? "Checking" : "Confirm my ballot"}</Button>
        <Button look="quiet" onClick={onAgain}>Send a new code</Button>
      </div>
    </form>
  );
}
