# Workflow: our plans

- **Trigger:** a publisher's owner opens the checkout; Paddle sends events
- **Code:** `src/server/services/billing.ts`, limits in `usage.ts`, prices in `src/lib/plans.ts`
- Paddle is the seller of record: it adds tax and sends the invoice.

```
none ─checkout─> active ⇄ past_due ─> canceled ─period ends─> Free limits
```

1. The checkout gets a reference signed with our key, so an event can only reach the workspace that started it.
2. `/api/paddle` checks the signature, then the event's id (handled once) and its time (an older one never overwrites a newer one).
3. A plan change shows the price first (Paddle's preview), then changes with "prevent change if the payment fails".
4. Cancel and card: Paddle's own portal.
5. Refund within 30 days of the first payment, unless winners were published or an entry was sold: the request comes to the owner, who pays it back in Paddle by hand.

| Can fail | What happens |
|---|---|
| Unknown price, forged reference, second subscription | Nothing changes, we are told |
| Card refused later | "Payment failed" mail; the plan stays while Paddle tries again |
| Paddle is down | Checkout does not open and says so. Existing plans go on |
| Before Paddle is connected | Paid buttons lead to a message to us; a plan can be given by hand on the owner's desk |

**Limits.** Set-aside voters are not counted. 80% and 100% get one mail each per year. Every limit is refused by the server, with a test per limit.

**Not tested for real:** there is no Paddle account yet. The events in the tests follow Paddle's documentation; run one sandbox purchase before launch (see [deploy.md](../deploy.md)).

**Tests:** `tests/server/billing.test.ts`.
