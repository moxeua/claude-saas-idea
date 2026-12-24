# Workflow: shops and orders

- **Trigger:** a shop claims its page; staff put offers on sale; a shop orders
- **Code:** `src/server/services/selling.ts`
- **Money:** goes from the shop to the publisher, through the publisher's own payment link or invoice. Fairest never holds it and takes no cut.

```
claim:  sent ─button in the mail─> confirmed ─staff─> accepted | refused        (unconfirmed: deleted after 14 days)
order:  reserved (48 h) ─paid by staff or by a signed Stripe event─> paid
             └─ time runs out ─> the place is free again ─ money arrives anyway ─> "paid late" for staff
```

- An offer with a number of places is guarded by a lock on the ballot, so two shops cannot both get the last one.
- A shop has two open orders at most. Only accepted shops can order. Selling stops when voting closes.
- The shop's page opens with a secret link; only its hash is stored.
- **Stripe event** (`/api/stripe/<publication>`): the signature is checked with the secret the publisher pasted (stored encrypted), at most five minutes old. The amount and currency must match the order. A second delivery changes nothing.
- A paid entry says "Paid" on the ballot, its page, the embed and the winners page. It never moves up: the order of names is random per reader.
- The count page counts winners that bought something here, and winners on the publisher's own list of advertisers, unless the publisher switched the line off before voting.

| Can fail | What happens |
|---|---|
| Unsigned, old or changed event | 400, nothing changes |
| Another amount than the order's | Reported to us, not switched on; staff see the order still open |
| The publisher has no Stripe | Staff press "Mark as paid" |
| A shop is not who it says | Staff accept each claim by hand and see the address |

**Tests:** `tests/server/selling.test.ts`, `tests/e2e/count.spec.ts`.
