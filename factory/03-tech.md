# S4 Tech

The living version is in [`docs/`](../docs/README.md): [architecture](../docs/architecture/overview.md), [workflows](../docs/workflows/), [threat model](../docs/security/threat-model.md), [decisions](../docs/adr/), [deployment](../docs/deploy.md). This page holds what the stage asks for and is not there.

## Outside services

| Service | Used for | Can a new commercial app get it? | Price as read on 2026-12-23 | If it fails |
|---|---|---|---|---|
| Postgres (Supabase, Neon or any) | all data | yes | [Supabase](https://supabase.com/pricing): $25 with the first project, $10 for each further one | the app says so; nothing is lost |
| Resend | mail | yes, after the domain is confirmed | $0 up to 3,000 a month (100 a day), $20 for 50,000, $90 for 100,000 | mail waits in the database |
| Paddle | our plans | after a check of the site | 5% + $0.50 a sale | existing plans go on; plans can be given by hand |
| The publisher's Stripe | their own sales | nothing needed from us | none to us | staff mark orders as paid |
| Address lists of AWS, Google, Oracle, DigitalOcean | the "data center" check | public files | $0 | last week's list is used |
| PostHog | optional | yes | free at our size | events are kept in our own database anyway |

No call to an AI service anywhere: no price per use and nothing to leak.

## Settings

Names only, in [`.env.example`](../.env.example).

## Cost per customer

Two mails per voter at $0.90 per 1,000: $18 a year for a full Town plan ($468), $108 for City ($1,188), $360 for County ($2,988). Hosting and database are fixed, about $10 to $30 a month in total for the first 100 customers (estimate). Paddle takes 5% + $0.50.

| Customers (all on Town, yearly) | Income a month | Mail at full use | Paddle | Fixed | Left |
|---|---|---|---|---|---|
| 10 | $390 | $15 | $20 | $30 | $325 |
| 100 | $3,900 | $150 | $199 | $50 | $3,501 |
| 1,000 | $39,000 | $1,500 | $1,992 | $300 | $35,208 |

Fixed costs are estimates. The number of customers is arithmetic, not a forecast.

## Risks

| Risk | Answer |
|---|---|
| Codes land in spam on the first big day | domain warmed up with small ballots; code in the subject; a warning after one minute on the owner's desk |
| One very large ballot | judged in memory: 95,000 voters need 600 MB. Above that, judge in parts |
| Safari blocks cookies in an embed | a new code each time; to be looked at on a real iPhone |
| The checks are public while the repository is public | make it private before the first real ballot |
