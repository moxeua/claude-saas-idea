# Fairest

**The best-of ballot that comes with the proof.** Local papers and magazines run a yearly "best of our town" vote with it. Readers nominate and vote, shops spread the word, the publisher sells bigger entries. When somebody says "only advertisers win", the publisher sends them the count page: how many votes counted, how many did not and why, what staff changed, and how many winners bought something.

## Run it

```bash
npm ci
npm run seed:demo   # an invented paper with four ballots; prints how to sign in
npm run dev         # http://localhost:3000
```

No account or key is needed. The database is a folder (`.data/pg`) and mail is written to `.data/mail`.

## Check it

| Command | What it does |
|---|---|
| `npm run check` | types, lint, unit and server tests |
| `npm run build && npm run e2e` | whole journeys in a browser, desktop and phone, with accessibility and speed |
| `npm run criteria` | every acceptance criterion of the product file has a test |
| `npm run load -- 20 300` | twenty readers a second for five minutes, on a real Postgres |
| `npm run canary` | looks at a live site like a visitor |

## Find your way

- [docs/README.md](docs/README.md): how it works, how to deploy, what can go wrong
- [factory/02-product.md](factory/02-product.md): what it does, criterion by criterion
- [factory/01-discovery.md](factory/01-discovery.md): why this product, with sources and their limits
- [factory/STATE.md](factory/STATE.md): where the work stands

```
src/app          pages: (site) website, (paper) readers, app publisher's desk, admin owner's desk, embed, api
src/server       everything that touches data; services/ holds one file per job
src/integrity    the checks and the rises, without a database
src/import       reads last year's winners from pasted text
src/lib          rules, plans, dates, colours: shared by both sides
migrations       the database, with row level security
scripts          demo data, simulation, load test, canary
```

Next.js 16, React 19, TypeScript, Tailwind 4, Postgres (Drizzle), Paddle, Resend. All data on the sample pages is invented and says so.
