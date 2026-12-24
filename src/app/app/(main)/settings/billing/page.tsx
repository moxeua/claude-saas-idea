import type { Metadata } from "next";
import { headers } from "next/headers";
import Link from "next/link";
import { ManageSubscription, PlanChooser } from "@/components/app/billing";
import { ActionForm, Submit } from "@/components/forms";
import { Field, Notice } from "@/components/ui";
import { longDate } from "@/lib/dates";
import { planFor, PLANS, REFUND_DAYS, usd } from "@/lib/plans";
import { num } from "@/lib/words";
import { billingConnected } from "@/server/paddle";
import { refundState } from "@/server/services/billing";
import { usedVoters } from "@/server/services/usage";
import { requireContext } from "@/server/session";
import { refundAction } from "../../../actions";

export const metadata: Metadata = { title: "Plan and payment" };

export default async function BillingPage({ searchParams }: { searchParams: Promise<{ paid?: string }> }) {
  const { workspace: w, plan: now, role } = await requireContext();
  const paid = (await searchParams).paid === "1";
  const [used, refund] = [await usedVoters(w.id), await refundState(w.id)];
  const share = Math.min(1, used / now.plan.voters);
  const subscribed = Boolean(w.paddleSubscriptionId) && w.billingStatus !== "canceled";
  const connected = billingConnected();
  const fits = planFor(used)?.id ?? "county";
  const status = now.reason === "granted" ? (w.grantedUntil ? `Given to you by Fairest until ${longDate(w.grantedUntil)}. Nothing to pay.` : "Given to you by Fairest. Nothing to pay.")
    : now.reason === "paid" ? (w.cancelsAt || w.billingStatus === "canceled" ? `Cancelled. Works until ${longDate((w.cancelsAt ?? w.periodEndsAt)!)}, then the Free plan.` : `${w.billingInterval === "year" ? `${usd(PLANS[w.plan].yearly)} a year` : `${usd(PLANS[w.plan].monthly)} a month`} plus tax.${w.periodEndsAt ? ` Renews on ${longDate(w.periodEndsAt)}.` : ""}`)
    : "No charge, no end date.";
  return (
    <>
      {paid && <Notice kind="done" title={now.reason === "paid" ? `You are on the ${now.plan.name} plan` : "Thank you, the payment is on its way"}>{now.reason === "paid" ? "The receipt is in your email." : "The plan changes as soon as our payment partner confirms it, usually in under a minute. Reload the page to see it."}</Notice>}
      {w.billingStatus === "paused" && <Notice kind="warning">Your subscription is paused, so the account is on the Free plan.</Notice>}
      <section className="grid gap-x-12 gap-y-6 border-t-[3px] border-ink pt-5 md:grid-cols-2">
        <div>
          <h2 className="text-2xl">{now.plan.name} plan</h2>
          <p className="mt-1 text-muted">{status}</p>
          {subscribed && role === "owner" && <div className="mt-4"><ManageSubscription cancelling={Boolean(w.cancelsAt)} /></div>}
        </div>
        <div>
          <p><b className="font-head text-2xl tabular-nums">{num(used)}</b> <span className="text-muted">of {num(now.plan.voters)} voters this year</span></p>
          <div className="mt-2 h-3 bg-field-deep" role="img" aria-label={`${Math.round(share * 100)}% used`}><div className={share >= 1 ? "h-full bg-gold" : "h-full bg-blue"} style={{ width: `${share * 100}%` }} /></div>
          <p className="mt-2 text-sm text-muted">Counted from January 1. Voters who were set aside do not use up your plan. {now.plan.stop ? `New voters are turned away at ${num(now.plan.stop)}.` : "Nobody is turned away when it is full. Winners wait until the plan fits."}</p>
        </div>
      </section>
      {!connected && <Notice title="Paid plans are not on sale yet">The prices below are the planned ones. You cannot be charged. If you need more now, <Link className="link" href="/support">write to us</Link>.</Notice>}
      {role !== "owner" && connected && <Notice>Only owners can change the plan.</Notice>}
      <PlanChooser
        nonce={(await headers()).get("x-nonce") ?? undefined}
        suggested={now.plan.id === "free" && fits === "free" ? "town" : fits}
        canBuy={connected && role === "owner"}
        subscribed={subscribed}
        locked={w.billingStatus === "past_due" ? "Update your payment details first. Then you can change the plan." : w.cancelsAt ? "The subscription is ending. You can choose a plan again after it ends, or withdraw the cancellation under payment details." : null}
        current={now.reason === "paid" ? { plan: w.plan, interval: w.billingInterval ?? "month" } : { plan: "free", interval: "year" }}
      />
      <p className="max-w-prose text-sm text-muted">Payments are handled by Paddle, which is the seller on your invoice and adds the tax that applies to you. If you go back to the Free plan, nothing is deleted, and winners and count pages stay online.</p>
      {refund.until && (
        <section className="border-t-[3px] border-ink pt-5">
          <h2 className="text-xl">Money back</h2>
          {refund.open && role === "owner" ? (
            <>
              <p className="mt-1 mb-4 max-w-prose text-muted">Until {longDate(refund.until)} you get your first payment back in full, as long as no winners were published and no entry was sold on the plan.</p>
              <ActionForm action={refundAction} done="We got it. You hear from us by email." className="grid max-w-lg gap-4"><Field id="reason" label="What was missing?" optional><textarea id="reason" name="reason" rows={3} className="field" maxLength={1000} /></Field><Submit look="plain" className="w-fit" busy="Sending">Ask for the money back</Submit></ActionForm>
            </>
          ) : <p className="mt-1 text-muted">{refund.why ?? `Within ${REFUND_DAYS} days of the first payment. Ask an owner of the account.`}</p>}
        </section>
      )}
    </>
  );
}
