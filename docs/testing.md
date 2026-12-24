# Testing

| Layer | Where | What it proves |
|---|---|---|
| Unit | `tests/unit` | checks, rises, colours, names, reading files, dates |
| Server | `tests/server` | every rule of the product file against a database, with real migrations and policies |
| Server on real Postgres | the same, `TEST_DATABASE_URL=postgres://… npx vitest run --project server` | the same rules as a hosted database sees them |
| Browser | `tests/e2e` | whole journeys on the production build, desktop and phone; axe (WCAG 2.2 AA) and sideways scrolling on every page; speed with a slow phone profile |
| Load | `scripts/load.ts` | see below |
| Simulation | `scripts/simulate.ts` | how much the checks catch and how many honest votes they hurt |
| Canary | `scripts/canary.mjs` | a live site answers like it should |

`npm run criteria` fails when a criterion of `factory/02-product.md` has no test that names it. The table is in [04-tasks.md](../factory/04-tasks.md).

**Browser tests** start their own server with fresh demo data (`tests/e2e/server.mjs`): plain on 3210, and behind a throwaway certificate on 3211 because partitioned cookies need https. If your browser is installed elsewhere, set `CHROMIUM_PATH`.

**Errors the app reports.** In server tests every reported error fails the test, unless the test says it caused it: `reported("part of the message")`.

## Load

```bash
createdb fairest_load
export DATABASE_URL=postgres://…@localhost/fairest_load DATA_KEY=$(openssl rand -base64 32)
# TRUSTED_PROXIES=1: each invented reader comes from an address of its own
npm run build && FAIREST_LOCAL=1 TRUSTED_PROXIES=1 CRON_SECRET=x LOCAL_MAIL_DIR=/tmp/mail npm start &
APP_URL=http://localhost:3000 npm run load -- 20 300
```

Each invented reader opens the ballot, asks for a code, types it, and gets a receipt, all over HTTP. At the end the number of receipts is compared with the number of voters in the database. It refuses to run on a database that is not on this computer.

**Result on 2026-12-24** (AC66), app, database and readers together on one small machine, Postgres 16: 6,000 readers in 300 seconds, 6,000 receipts, 6,000 voters in the database, no error.

| | Half under | 95% under | Slowest |
|---|---|---|---|
| Open the ballot | 20 ms | 57 ms | 429 ms |
| Ask for a code | 19 ms | 77 ms | 582 ms |
| Confirm | 46 ms | 141 ms | 914 ms |

Run again the same day, after the last changes to the checks: 2,000 readers in 100 seconds, 2,000 receipts, 2,000 voters, no error.

The time of the network and of the mail provider is not in these numbers. On a hosted database each query travels, so measure once more there.

## Not tested, and why

| What | Why | Before launch |
|---|---|---|
| Real mail reaching Gmail, Outlook, Yahoo | no mail provider connected | send to four mailboxes, see [deploy.md](deploy.md) |
| Paddle's real checkout and events | no account | one purchase of each plan in the sandbox |
| Safari on an iPhone, Firefox | only Chromium is installed where this was built | open the ballot and the embed on a real iPhone: Safari treats cookies inside other sites differently, and then each vote in an embed asks for a code |
| A screen reader used by a person | axe finds only some of the problems | one hour with VoiceOver |
| Real cheats | the seller, the farm and the tablet are invented by us | compare with the first three real ballots |
