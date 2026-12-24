# Put it online

Written for one person. Nothing here has been done yet: there is no hosting project, no domain and no key for this product.

## 1. Accounts (the owner's part)

| What | Why | Cost when read on 2026-12-23 |
|---|---|---|
| Domain, for example fairestof.com | Mail and trust | about $12 a year (estimate) |
| Vercel (or any host that runs a container) | Runs the app; the schedule of every ten minutes needs the Pro plan | Pro is needed: the free plan runs a schedule [once a day at most](https://vercel.com/docs/cron-jobs/usage-and-pricing) |
| Postgres 15 or newer: Supabase, Neon | Data | [Supabase](https://supabase.com/pricing): $25 a month with the first project, $10 for each further one. Neon has a free plan |
| Resend, with the domain confirmed | Codes and mails | [free](https://resend.com/pricing) up to 3,000 a month and 100 a day, then $20 a month for 50,000 |
| Paddle | Our plans | a share of each sale. Needs a check of the site first |

Never put a key in a chat, a commit or a file in the repository.

## 2. Vercel

1. New project from this repository. Framework and build command come from `vercel.json`; the build applies the migrations.
2. Settings from `.env.example`. Needed: `APP_URL`, `DATABASE_URL`, `DATA_KEY`, `CRON_SECRET`, `ADMIN_EMAILS`, `RESEND_API_KEY`, `EMAIL_FROM`, `SUPPORT_EMAIL`, `LEGAL_NAME`, `LEGAL_ADDRESS`, `LEGAL_HOSTING`. Without `DATABASE_URL`, `DATA_KEY` or `CRON_SECRET` the app refuses to start and says which is missing.
3. Choose the region next to the database. `vercel.json` says Washington, because the first customers are American papers.
4. Preview deployments: give them their own database, or none. Never the real one, because each build applies migrations.

**Any other host:** `docker build -t fairest .`, run it with the same settings plus `RUN_JOBS=1` and `TRUSTED_PROXIES`, the number of proxies in front that write `x-forwarded-for`. The app does not start there without that number, because the limits need the real address of a reader. Set `TRUST_PLACE_HEADERS=1` only if your host writes the `x-vercel-ip-*` headers itself; otherwise a visitor could write them. CI starts this container on every push.

The database user must be allowed to create a role (`fairest_app`), which Supabase and Neon allow. Take the pooled address; the app does not need prepared statements.

On Supabase, switch the Data API off (Project Settings, Data API). The app does not use it. The migration closes every table to it as well, so this is the second lock on the same door.

## 3. Mail

1. Add the domain in Resend, copy its DNS records (SPF, DKIM), add DMARC: `_dmarc TXT "v=DMARC1; p=quarantine; rua=mailto:…"`.
2. `EMAIL_FROM="Fairest <vote@your-domain>"`.
3. Send a code to Gmail, Outlook, Yahoo and iCloud and look where it lands. New domains start slowly: do not open with a ballot of 50,000 readers.
4. `MAILS_PER_DAY` (30,000 unless you change it) is the most codes that leave in a day for all publishers together, and one account gets at most 60% of it. A City or County paper can need more on its first day. You are told when half is used. Raise it before a big ballot, and set a limit at Resend as well.

## 4. Payments

1. In Paddle's sandbox: one product with six prices (see `src/lib/plans.ts`), their ids into the `PADDLE_PRICE_…` settings.
2. Notification destination: `https://…/api/paddle`, all `subscription.*` events; its secret into `PADDLE_WEBHOOK_SECRET`.
3. Buy each plan once with Paddle's test card, change it, cancel it. Look at the owner's desk: each event is listed with what it did.
4. Then the same settings from the live account, `PADDLE_ENV=production`, one real purchase, one real refund.

## 5. After every deployment

- `CANARY_URL=https://… npm run canary`
- `/api/health` answers `{"ok":true}`: point an uptime check at it.
- Owner's desk: last run of the jobs, mail that waits.

## 6. When something is wrong

| You see | Look | Do |
|---|---|---|
| Codes do not arrive | Owner’s desk → Money and mail: "queued" or "failed" with the provider's words | Provider down: wait, they are sent later. Key wrong: change it, the next run sends all |
| "Many people are voting from this connection" for everyone | `TRUSTED_PROXIES` is wrong, so all readers share one address | Set it to the number of proxies |
| Phases move but no mails and no judging | The scheduler does not call `/api/cron`, or `CRON_SECRET` differs | Call it by hand with curl; the answer lists what it did |
| "The record is broken" on a count page | Somebody changed the database by hand | Restore the lines from a backup. Never delete the message |
| A bad deployment | | Roll back in the host. Migrations only add, so the old version runs on the new database |

## 7. Backups

Turn on daily backups in the database's plan. `DATA_KEY` is not in them: keep a copy where you keep your passwords. Without it the traces, stored Stripe secrets and waiting votes cannot be read. The totals can.

Try a restore once before the first real ballot: restore into a new database, start the app against it, open one count page and check that the record is whole.
