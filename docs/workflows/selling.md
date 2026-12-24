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
- A shop has two open orders at most. Only accepted shops can order. Selling stops when voting closes, except packages for winners: they start when the winners are public, only for a name with a place.
- The shop's page opens with a secret link; only its hash is stored.
- **Stripe event** (`/api/stripe/<publication>`): the signature is checked with the secret the publisher pasted (stored encrypted), at most five minutes old. The amount and currency must match the order. A second delivery changes nothing.
- A paid entry says "Paid" on the ballot, its page, the embed and the winners page. It never moves up: the order of names is random per reader.
- The count page counts winners that bought something here, and winners on the publisher's own list of advertisers, unless the publisher switched the line off before voting.

## The call list and the price list

- **Code:** `services/calls.ts`, `/app/ballots/<id>/calls`, `/app/price-list/<id>`
- One line per business, however many categories it stands in. A seller writes phone, state (`not called`, `thinks about it`, …) and a note. Places are shown only when winners are public, so a seller learns nothing early.
- The key of a line is the plain spelling of the name. Correcting a spelling moves the line; "Run it again" copies phone and note into the new ballot, not the state.

## Advertisers with similar names

- **Code:** `services/advertisers.ts`, `nearest()` in `src/lib/names.ts`
- The list is stored encrypted and is never shown again. When it is saved, and again when names are approved, names that look alike become questions: "Is this the same business?" The answers lock with the list when voting opens.
- A question left open is counted as "not an advertiser", and the count page says how many were left open.

| Can fail | What happens |
|---|---|
| Unsigned, old or changed event | 400, nothing changes |
| Another amount than the order's | Reported to us, not switched on; staff see the order still open |
| The publisher has no Stripe | Staff press "Mark as paid" |
| A shop is not who it says | Staff accept each claim by hand and see the address |

**Tests:** `tests/server/selling.test.ts`, `sales.test.ts`; `tests/e2e/count.spec.ts`, `sales.spec.ts`.
