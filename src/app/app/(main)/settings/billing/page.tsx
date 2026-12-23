import type { Metadata } from "next";
import { headers } from "next/headers";
import Link from "next/link";
import { ManageSubscription, PlanChooser } from "@/components/app/billing";
import { Notice, PageTitle, Sheet } from "@/components/ui";
import { longDate, nextPeriodStart } from "@/lib/dates";
import { money, PLANS } from "@/lib/plans";
import { billingConnected } from "@/server/services/billing";
import { getUsage } from "@/server/services/usage";
import { requireContext } from "@/server/session";

export const metadata: Metadata = { title: "Plan and usage" };

export default async function BillingPage({ searchParams }: { searchParams: Promise<{ paid?: string }> }) {
  const { workspace: w, plan: now, role } = await requireContext();
  const paid = (await searchParams).paid === "1";
  const used = await getUsage(w.id);
  const share = Math.min(1, used / now.leads);
  const subscribed = Boolean(w.paddleSubscriptionId) && w.billingStatus !== "canceled";
  const connected = billingConnected();
  const price = w.billingInterval === "year" ? `${money(PLANS[w.plan].yearly * 100)} a year` : `${money(PLANS[w.plan].monthly * 100)} a month`;
  const status =
    now.reason === "trial"
      ? `Trial until ${longDate(w.trialEndsAt!)}. Then the Free plan.`
      : now.reason === "granted"
        ? w.grantedUntil
          ? `Included until ${longDate(w.grantedUntil)}.`
          : "Included."
        : now.reason === "paid"
          ? w.cancelsAt || w.billingStatus === "canceled"
            ? `Cancelled. Works until ${longDate((w.cancelsAt ?? w.periodEndsAt)!)}, then the Free plan.`
            : `${price} plus tax.${w.periodEndsAt ? ` Renews on ${longDate(w.periodEndsAt)}.` : ""}`
          : "No charge, no end date.";
  return (
    <>
      <PageTitle>Plan and usage</PageTitle>
      {paid && (
        <Notice kind="done" title={now.reason === "paid" ? `You are on the ${now.plan.name} plan` : "Thank you, the payment is on its way"}>
          {now.reason === "paid" ? "The receipt is in your email." : "The plan changes as soon as our payment partner confirms it. This usually takes under a minute. Reload the page to see it."}
        </Notice>
      )}
      {w.billingStatus === "paused" && <Notice kind="warning">Your subscription is paused, so the workspace is on the Free plan.</Notice>}
      <Sheet className="grid gap-6 md:grid-cols-2">
        <div>
          <h2 className="text-xl">{now.plan.name} plan</h2>
          <p className="mt-1 text-muted">{status}</p>
          {subscribed && role === "owner" && (
            <div className="mt-4">
              <ManageSubscription cancelling={Boolean(w.cancelsAt)} />
            </div>
          )}
        </div>
        <div>
          <p>
            <b className="font-head text-2xl tabular-nums">{used.toLocaleString("en-US")}</b> <span className="text-muted">of {now.leads.toLocaleString("en-US")} leads checked this month</span>
          </p>
          <div className="mt-2 h-3 bg-desk-deep" role="img" aria-label={`${Math.round(share * 100)}% used`}>
            <div className={share >= 1 ? "h-full bg-pink-ink" : "h-full bg-action"} style={{ width: `${share * 100}%` }} />
          </div>
          <p className="mt-2 text-sm text-muted">
            Starts again on {longDate(nextPeriodStart())}. A person counts once per campaign, however often you check them.
            {w.bonusUntil && w.bonusUntil > new Date() && ` Includes ${w.bonusLeads} extra leads from referrals.`}
          </p>
        </div>
      </Sheet>

      {!connected && (
        <Notice title="Paid plans are not on sale yet">
          The prices below are the planned ones. You cannot be charged. If you need more leads now, <Link className="link" href="/support">write to us</Link>.
        </Notice>
      )}
      {role !== "owner" && connected && <Notice>Only owners can change the plan.</Notice>}
      <PlanChooser
        nonce={(await headers()).get("x-nonce") ?? undefined}
        canBuy={connected && role === "owner"}
        subscribed={subscribed}
        locked={w.billingStatus === "past_due" ? "Update your payment details first. Then you can change the plan." : w.cancelsAt ? "The subscription is ending. You can choose a plan again after it ends, or withdraw the cancellation under payment details." : null}
        current={now.reason === "paid" ? { plan: w.plan, interval: w.billingInterval ?? "month" } : { plan: "free", interval: "month" }}
      />
      <p className="max-w-prose text-sm text-muted">
        Payments are handled by Paddle, which is the seller on your invoice and adds the tax that applies to you. If you go back to the Free plan, nothing is deleted.
      </p>
    </>
  );
}
