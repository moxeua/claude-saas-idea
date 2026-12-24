"use client";
import { useState } from "react";
import { askFirstsAction, askRestAction, decideHeldAction, finishAction, lookAction, publishWinnersAction, savePaperAction, settleRiseAction } from "@/app/app/desk-actions";
import { KEEP_REASONS } from "@/lib/ballot";
import { many, num } from "@/lib/words";
import { ActionButton, ConfirmButton, CopyField, useAction } from "../forms";
import { Button, Notice, Scroll, Spinner, Tag } from "../ui";

/** In whole percent, once the time to answer is over and enough people answered. */
export interface Answers { yes: number | null; othersYes: number | null; says: "same" | "fewer" | "too_early"; waiting: boolean }
export interface RiseLine { id: string; category: string; asked: boolean; /** When the votes can be set aside, if that is still ahead. */ from: string | null; outcome: "left" | "aside" | null; look: Answers | null; /** Only once the count is finished. */ detail: { place: number; when: string; votes: number; usual: number } | null }
const PLACE = ["", "first", "second", "third"];
const SAYS = {
  too_early: "Too few people answered to say anything.",
  same: "They answered as often as everybody else. That is what real readers do.",
  fewer: "They answered far less often than everybody else. That is what bought mailboxes do.",
} as const;

export function Rises({ id, rows, open, practice }: { id: string; rows: RiseLine[]; open: boolean; practice: boolean }) {
  return (
    <ul className="border-t border-line">
      {rows.map((r) => {
        const d = r.detail;
        const most = Math.max(d?.votes ?? 0, d?.usual ?? 0, 1);
        return (
          <li key={r.id} className="grid gap-x-10 gap-y-4 border-b border-line py-5 md:grid-cols-2">
            <div>
              <h3 className="text-lg">{r.category}</h3>
              {d ? <p className="text-sm text-muted">Decided the {PLACE[d.place]} place. {d.when}</p> : <p className="text-sm text-muted">Votes for one name came in a short time, and they decide a place. How many and when, you see after the count is finished: the hour could tell you whose they are.</p>}
              {d && <dl className="mt-3 grid grid-cols-[auto_minmax(0,1fr)] items-center gap-x-3 gap-y-1.5 text-sm">
                <dt>In this rise</dt><dd className="flex items-center gap-2"><span className="h-3.5 rounded-r-[4px] bg-blue" style={{ width: `${(d.votes / most) * 70}%` }} aria-hidden="true" /><b className="tabular-nums">{d.votes}</b></dd>
                <dt>Usual for that time</dt><dd className="flex items-center gap-2"><span className="h-3.5 rounded-r-[4px] bg-edge" style={{ width: `${Math.max(1, (d.usual / most) * 70)}%` }} aria-hidden="true" /><b className="tabular-nums">{Math.round(d.usual)}</b></dd>
              </dl>}
            </div>
            <div className="grid content-start gap-3">
              {r.look?.waiting ? <p>Everybody who voted in this category was asked. <b>The answers appear here on {r.from}.</b> Until then nobody sees them, because they could give away who is ahead.</p> : r.look ? (
                <>
                  <p><b>{SAYS[r.look.says]}</b></p>
                  <p className="text-sm text-muted">{r.look.yes !== null && <>{r.look.yes}% of those in the rise said &ldquo;Yes, that was me&rdquo;, and {r.look.othersYes}% of the other voters in the category.</>}{practice && " In a practice run these answers are invented too, with rates we guessed."}</p>
                </>
              ) : <p className="text-sm">A mail from a business to its customers looks the same as bought votes. {open && <>Ask before you decide: everybody who voted in this category gets one mail with the question &ldquo;Did you vote?&rdquo;.</>}</p>}
              {r.outcome ? <p className="font-semibold">{r.outcome === "left" ? "You kept these votes." : "You set aside those who did not confirm."}</p> : open && (
                <div className="flex flex-wrap gap-2">
                  {!r.asked && <ActionButton size="sm" action={() => lookAction(id, r.id)} busy="Sending">Ask for a second look</ActionButton>}
                  {r.look?.says === "fewer" && !r.from && <ConfirmButton size="sm" look="plain" title="Set aside those who did not confirm?" text="Everybody in this rise who did not answer “Yes, that was me” is set aside. Real readers who missed the mail are among them. The public record says how many." confirm="Set them aside" action={() => settleRiseAction(id, r.id, "aside")}>Set aside who did not confirm</ConfirmButton>}
                  <ActionButton size="sm" look={r.asked ? "plain" : "quiet"} action={() => settleRiseAction(id, r.id, "left")}>Keep these votes</ActionButton>
                  {r.from && <p className="basis-full text-sm text-muted">If far fewer of them have answered by then, you can set aside those who did not confirm.</p>}
                </div>
              )}
            </div>
          </li>
        );
      })}
    </ul>
  );
}

export interface FirstLine { id: string; category: string; from: string | null; outcome: "left" | "aside" | null; /** So far only a sample of the category was asked. */ more: boolean; look: Answers }
const ANSWERED = { too_early: ["grey", "Too few answers"], same: ["blue", "As often"], fewer: ["red", "Far less often"] } as const;

/** Votes that were bought slowly make no rise. But bought mailboxes do not answer, so the voters of every first place are asked. */
export function FirstPlaces({ id, rows, when, open, practice, paper }: { id: string; rows: FirstLine[]; when: string | null; open: boolean; practice: boolean; /** Paper votes count on this ballot. */ paper: boolean }) {
  if (!rows.length)
    return (
      <ConfirmButton size="sm" title="Ask the voters of every first place?" confirm="Send the mails" action={() => askFirstsAction(id)} text={<><p>In every category, readers are drawn by lot until 150 voters of the first place are among them. All of these readers get one mail with the question &ldquo;Did you vote?&rdquo;. Nobody gets two. The answers appear after two days, and you still do not see who is first.</p><p className="mt-2">You can do this once, so look at the held voters and the rises before.{paper && " Type in the paper votes before too: they help to decide who comes first, so they cannot change afterwards."}{practice && " In a practice run nobody gets a mail, and the answers are invented."}</p></>}>
        Ask the voters of every first place
      </ConfirmButton>
    );
  const waiting = rows.filter((r) => r.look.waiting && !r.outcome);
  const here = rows.filter((r) => !r.look.waiting);
  const odd = rows.filter((r) => r.outcome === "aside" || (!r.look.waiting && r.look.says === "fewer"));
  const found = ([["same", "their voters answered as often as everybody else"], ["fewer", "far less often"], ["too_early", "there are too few answers to tell"]] as const).map(([says, text]) => [here.filter((r) => r.look.says === says).length, text] as const).filter(([n]) => n);
  return (
    <div className="grid gap-5">
      {waiting.length > 0 && <p>Asked{when && ` on ${when}`} about {many(waiting.length, "first place")}. <b>The answers appear here on {waiting[0]!.from}.</b> Until then nobody sees them, because they could give away who is ahead.</p>}
      {found.length > 0 && <p>{many(here.length, "first place")}{when && `, asked on ${when}`}: {found.map(([n, text]) => `in ${n === 1 ? "one category" : `${num(n)} categories`} ${text}`).join(", ")}.{practice && " These answers are invented too, with rates we guessed."}</p>}
      {odd.length > 0 && (
        <ul className="border-t border-line">
          {odd.map((r) => (
            <li key={r.id} className="grid gap-3 border-b border-line py-5">
              <h3 className="text-lg">{r.category}</h3>
              <p>{r.look.yes !== null && <>{r.look.yes}% of the voters of the first place said &ldquo;Yes, that was me&rdquo;, and {r.look.othersYes}% of the others. </>}That is what bought mailboxes do.</p>
              {r.outcome ? <p className="font-semibold">{r.outcome === "left" ? "You kept these votes." : "You set aside those who did not confirm. Whoever comes first now was asked about as well."}</p> : open && (
                <div className="flex flex-wrap items-center gap-2">
                  {!r.from && (r.more
                    ? <ActionButton size="sm" busy="Sending" action={() => askRestAction(id, r.id)}>Ask everybody else in this category</ActionButton>
                    : <ConfirmButton size="sm" look="plain" title="Set aside those who did not confirm?" text="Everybody who voted for this name and did not answer “Yes, that was me” is set aside. Real readers who missed the mail are among them. The public record says how many." confirm="Set them aside" action={() => settleRiseAction(id, r.id, "aside")}>Set aside who did not confirm</ConfirmButton>)}
                  <ActionButton size="sm" look="plain" action={() => settleRiseAction(id, r.id, "left")}>Keep these votes</ActionButton>
                  {r.from && <p className="basis-full text-sm text-muted">If it still looks like this on {r.from}, you can {r.more ? "ask everybody else in this category" : "set aside those who did not confirm"}.</p>}
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
      {here.length > 0 && <details>
        <summary className="cursor-pointer font-semibold">All {num(here.length)}, category by category</summary>
        <Scroll label="Answers per category" className="mt-3">
          <table className="w-full min-w-lg text-sm">
            <thead><tr className="border-b border-ink text-left"><th className="cell pl-0">Category</th><th className="cell text-right">First place: yes</th><th className="cell text-right">Others: yes</th><th className="cell pr-0">They answered</th></tr></thead>
            <tbody>{here.map((r) => <tr key={r.id} className="border-b border-line"><th scope="row" className="cell pl-0 text-left font-normal">{r.category}</th>{[r.look.yes, r.look.othersYes].map((x, i) => <td key={i} className="cell text-right tabular-nums">{x === null ? "" : `${x}%`}</td>)}<td className="cell pr-0"><Tag tone={ANSWERED[r.look.says][0]}>{ANSWERED[r.look.says][1]}</Tag></td></tr>)}</tbody>
          </table>
        </Scroll>
      </details>}
    </div>
  );
}

export function KeepHeld({ id, n }: { id: string; n: number }) {
  const [reason, setReason] = useState("");
  const { pending, error, run } = useAction();
  return (
    <div className="flex flex-wrap items-center gap-2">
      <select className="field min-h-9 w-auto py-1 text-sm" aria-label="Reason to count the held voters" value={reason} onChange={(e) => setReason(e.target.value)}><option value="">Count all {n} because</option>{Object.entries(KEEP_REASONS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
      <Button size="sm" look="plain" disabled={pending || !reason} onClick={() => run(() => decideHeldAction(id, "keep", reason))}>{pending && <Spinner />}Count them</Button>
      {error && <span role="alert" className="text-sm font-semibold text-red-ink">{error}</span>}
    </div>
  );
}

const total = (typed: string) => (/^\d{1,7}$/.test(typed.trim()) && Number(typed) <= 1_000_000 ? Number(typed) : typed.trim() ? null : 0);
export function Paper({ id, groups, open }: { id: string; groups: { name: string; names: { id: string; name: string; votes: number }[] }[]; open: boolean }) {
  const [votes, setVotes] = useState<Record<string, string>>(() => Object.fromEntries(groups.flatMap((g) => g.names.map((n) => [n.id, n.votes ? String(n.votes) : ""]))));
  const [saved, setSaved] = useState(false);
  const [wrong, setWrong] = useState("");
  const { pending, error, run } = useAction();
  const save = () => {
    const bad = groups.flatMap((g) => g.names.map((n) => ({ ...n, category: g.name }))).find((n) => total(votes[n.id]!) === null);
    setWrong(bad ? `${bad.category}, ${bad.name}: “${votes[bad.id]}” is not a number of votes. Write a whole number up to 1,000,000. Nothing was saved.` : "");
    if (!bad) run(() => savePaperAction(id, Object.fromEntries(Object.entries(votes).map(([k, v]) => [k, total(v)!]))), () => setSaved(true));
  };
  return (
    <form className="grid gap-4" noValidate onSubmit={(e) => { e.preventDefault(); save(); }}>
      <div className="gap-x-10 md:columns-2">
        {groups.map((g, i) => (
          <details key={i} className="break-inside-avoid border-b border-line py-2">
            <summary className="flex cursor-pointer justify-between gap-4 font-semibold"><span>{g.name}</span><span className="tabular-nums">{g.names.reduce((s, n) => s + (total(votes[n.id]!) ?? 0), 0) || ""}</span></summary>
            <ul className="mt-2">{g.names.map((n) => <li key={n.id} className="flex items-center justify-between gap-4 py-1"><label htmlFor={n.id}>{n.name}</label><input id={n.id} inputMode="numeric" autoComplete="off" className="field min-h-9 w-28 py-1 text-right" value={votes[n.id]} disabled={!open} aria-invalid={total(votes[n.id]!) === null || undefined} onChange={(e) => { setVotes({ ...votes, [n.id]: e.target.value }); setSaved(false); setWrong(""); }} /></li>)}</ul>
          </details>
        ))}
      </div>
      {(wrong || error) && <Notice kind="problem" live>{wrong || error}</Notice>}
      {open && <div className="flex items-center gap-4"><Button type="submit" look="plain" disabled={pending}>{pending && <Spinner />}Save paper votes</Button>{saved && <span role="status" className="font-semibold">Saved.</span>}</div>}
    </form>
  );
}

export function FinishButton({ id, held, rises, firsts, waiting }: { id: string; held: number; rises: number; /** First places whose voters answered far less often, still open. */ firsts: number; /** Voters were asked and can still answer until then. */ waiting: string | null }) {
  return (
    <ConfirmButton size="lg" look="primary" title="Finish the count?" confirm="Finish the count" action={() => finishAction(id)} text={<>{waiting && <p className="mb-3 border-l-4 border-red pl-3"><b>You asked voters whether they voted, and they have until {waiting} to answer.</b> If you finish now, their answers are lost, and the count page tells readers that you did not wait.</p>}<p>From then on no voter, name, spelling or number can change, and the standings appear for you.</p>{(held > 0 || rises > 0 || firsts > 0) && <p className="mt-2 font-semibold">{[held > 0 && `${many(held, "held voter")} will not be counted`, rises > 0 && (rises === 1 ? "1 rise stays undecided" : `${rises} rises stay undecided`), firsts > 0 && (firsts === 1 ? "1 first place with too few confirmations stays undecided" : `${firsts} first places with too few confirmations stay undecided`)].filter(Boolean).join(", ")}. The count page says so.</p>}</>}>
      Finish the count
    </ConfirmButton>
  );
}
export function PublishWinners({ id, practice }: { id: string; practice: boolean }) {
  return <ConfirmButton size="lg" look="primary" title="Publish the winners?" text={practice ? "Only you and your colleagues see it. No mail goes out." : "Everybody can see them, and every winner with a page gets a mail with a badge and a poster. This cannot be taken back."} confirm="Publish the winners" action={() => publishWinnersAction(id)}>Publish the winners</ConfirmButton>;
}
export const ShareWinners = ({ url }: { url: string }) => <CopyField label="Link to the winners" value={url} />;
