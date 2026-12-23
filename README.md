# Passmuster (stopped)

A web app for companies that are paid per B2B lead. It checks a lead file against the client's campaign spec before delivery, and keeps count of refusals, replacements and the amount to bill.

**Status, 23 December 2026: stopped by the owner before launch. Never deployed, no customers.** Read [factory/STATE.md](factory/STATE.md) first. It lists known faults in the money figures that have to be fixed before anyone uses this.

## Run it

```bash
npm ci
npm run seed:demo   # optional: invented demo data, prints a sign-in
npm run dev         # http://localhost:3000, with a built-in Postgres in .data/
```

| Command | What it does |
|---|---|
| `npm run check` | Types, lint, unit and server tests |
| `TEST_DATABASE_URL=postgres://... npx vitest run --project server` | The server tests on a real Postgres. The user needs `createdb` and `createrole` |
| `npm run build && npm run e2e` | Customer journeys in a browser |
| `npm run db:migrate` | Updates the database in `DATABASE_URL` |
| `docker build -t passmuster .` | Container. It applies migrations when it starts |

Settings are described in [.env.example](.env.example).

## Where things are

- `src/engine` the checks, without network or database, also used in the browser by the free tools
- `src/server` database, encryption, accounts, billing, emails, jobs
- `src/app` pages: `(site)` public, `app` for customers, `d` for the client's review page, `admin`, `api`
- `migrations` SQL, applied in order
- `factory`, `docs/research` research with sources, product definition, decisions
- `docs/audit` the two independent audits
