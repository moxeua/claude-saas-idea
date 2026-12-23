"use client";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { changePlanAction, checkoutAction, portalAction, previewPlanAction } from "@/app/app/actions";
import { money, PLANS, type Interval, type PlanId } from "@/lib/plans";
import { Dialog, useAction } from "../forms";
import { PlanTable } from "../site/plan-table";
import { Button, cx, Notice, Spinner } from "../ui";

interface PaddleSdk {
  Environment: { set(name: "sandbox"): void };
  Initialize(o: { token: string; eventCallback?: (e: { name?: string }) => void }): void;
  Checkout: { open(o: object): void; close(): void };
}
declare global {
  interface Window {
    Paddle?: PaddleSdk;
  }
}

let loading: Promise<PaddleSdk> | undefined;
/** Loaded only when someone buys. Paddle asks that the script always comes from its own address. */
function loadPaddle(nonce?: string): Promise<PaddleSdk> {
  loading ??= new Promise<PaddleSdk>((resolve, reject) => {
    const s = document.createElement("script");
    s.src = "https://cdn.paddle.com/paddle/v2/paddle.js";
    if (nonce) s.nonce = nonce;
    s.onload = () => (window.Paddle ? resolve(window.Paddle) : reject(new Error("Paddle did not start")));
    s.onerror = () => reject(new Error("Paddle did not load"));
    document.head.append(s);
  }).catch((e: unknown) => {
    loading = undefined;
    throw e;
  });
  return loading;
}
let started = false;

export function ManageSubscription({ cancelling }: { cancelling: boolean }) {
  const { pending, error, run } = useAction();
  const open = (pick: "overview" | "cancel" | "card") => run(portalAction, (r) => window.location.assign(r.data[pick] ?? r.data.overview));
  return (
    <div className="grid gap-3">
      <div className="flex flex-wrap gap-2">
        <Button size="sm" look="plain" disabled={pending} onClick={() => open("card")}>
          {pending && <Spinner />}
          Payment details
        </Button>
        <Button size="sm" look="plain" disabled={pending} onClick={() => open("overview")}>
          Invoices
        </Button>
        <Button size="sm" look="quiet" disabled={pending} onClick={() => open(cancelling ? "overview" : "cancel")}>
          {cancelling ? "Withdraw the cancellation" : "Cancel subscription"}
        </Button>
      </div>
      {error && <Notice kind="problem" live>{error}</Notice>}
    </div>
  );
}

type Preview = { plan: PlanId; interval: Interval; action: "charge" | "credit" | "none"; cents: number; currency: string; when: "now" | "next" };

export function PlanChooser({ canBuy, subscribed, current, locked, nonce }: { canBuy: boolean; subscribed: boolean; current: { plan: PlanId; interval: Interval }; locked: string | null; nonce?: string }) {
  const [interval, setInterval] = useState<Interval>(current.interval);
  const [preview, setPreview] = useState<Preview | null>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const router = useRouter();
  const { pending, error, setError, run } = useAction();

  const buy = (plan: PlanId) =>
    run(() => checkoutAction(plan, interval), async (r) => {
      const c = r.data;
      try {
        const paddle = await loadPaddle(nonce);
        if (c.sandbox) paddle.Environment.set("sandbox");
        if (!started) {
          paddle.Initialize({ token: c.token, eventCallback: (e) => e.name === "checkout.completed" && setTimeout(() => router.refresh(), 3000) });
          started = true;
        }
        paddle.Checkout.open({ items: [{ priceId: c.priceId, quantity: 1 }], customer: { email: c.email }, customData: { reference: c.reference }, settings: { successUrl: c.successUrl, allowLogout: false, variant: "one-page" } });
      } catch {
        setError("The payment form did not load. Check that no blocker stops paddle.com, then try again.");
      }
    });
  const look = (plan: PlanId) =>
    run(() => previewPlanAction(plan, interval), (r) => {
      setPreview({ plan, interval, ...r.data });
      dialog.current?.showModal();
    });

  return (
    <div className="grid gap-4">
      <fieldset className="flex w-fit rounded border border-edge bg-white p-1">
        <legend className="sr-only">Pay by</legend>
        {(["month", "year"] as const).map((i) => (
          <label key={i} className={cx("inline-flex min-h-10 cursor-pointer items-center rounded px-4 text-sm font-semibold has-focus-visible:outline-3 has-focus-visible:outline-action", interval === i ? "bg-ink text-white" : "")}>
            <input type="radio" name="interval" className="sr-only" checked={interval === i} onChange={() => setInterval(i)} />
            {i === "month" ? "Monthly" : "Yearly, 2 months free"}
          </label>
        ))}
      </fieldset>
      {locked && canBuy && subscribed && <Notice kind="warning">{locked}</Notice>}
      {error && <Notice kind="problem" live>{error}</Notice>}
      <PlanTable
        yearly={interval === "year"}
        action={(p) => {
          const mine = p.id === current.plan && (p.id === "free" || interval === current.interval);
          if (mine) return <p className="flex min-h-11 items-center text-sm font-semibold">{subscribed || p.id !== "free" ? "Your plan" : "No subscription"}</p>;
          if (p.id === "free") return subscribed ? <p className="text-sm text-muted">Cancel the subscription to go back to Free.</p> : null;
          if (!canBuy) return null;
          return (
            <Button look={p.id === "team" ? "primary" : "plain"} className="w-full" disabled={pending || (subscribed && locked !== null)} onClick={() => (subscribed ? look(p.id) : buy(p.id))}>
              {pending && <Spinner />}
              {subscribed ? `Change to ${p.name}` : `Buy ${p.name}`}
            </Button>
          );
        }}
      />
      <Dialog ref={dialog} title={preview ? `Change to ${PLANS[preview.plan].name}, paid ${preview.interval === "year" ? "yearly" : "monthly"}?` : "Change plan"}>
        {preview && (
          <p>
            {preview.when === "next"
              ? "The new plan and its limits start now. The difference is credited on your next invoice."
              : preview.action === "charge"
                ? `You pay ${money(preview.cents, preview.currency)} now, for the rest of the current period. The plan changes at once.`
                : preview.action === "credit"
                  ? `The plan changes at once, and ${money(preview.cents, preview.currency)} is credited to you.`
                  : "The plan changes at once. Nothing is charged now."}
          </p>
        )}
        {error && <Notice kind="problem" live>{error}</Notice>}
        <div className="flex flex-wrap gap-3">
          <Button disabled={pending} onClick={() => preview && run(() => changePlanAction(preview.plan, preview.interval), () => dialog.current?.close())}>
            {pending && <Spinner />}
            Change plan
          </Button>
          <Button look="quiet" onClick={() => dialog.current?.close()}>
            Keep the current plan
          </Button>
        </div>
      </Dialog>
    </div>
  );
}
