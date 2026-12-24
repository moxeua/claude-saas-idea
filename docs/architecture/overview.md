# Architecture

One Next.js app, one Postgres. No queue, no cache server, no second service.

```
reader's phone ─┐                        ┌─ Paddle  (our plans; webhook in, API out)
publisher ──────┼─> Next.js ──> Postgres ├─ Resend  (mail out, in batches of 100)
shop ───────────┤      ▲                 ├─ PostHog (optional, no personal data)
paper's website ┘      │                 └─ the publisher's own Stripe (webhook in only)
   (embed)         scheduler, every ten minutes: /api/cron
```

## Layers

| Folder | Rule |
|---|---|
| `src/app` | Screens and actions. An action checks the form, calls one service and turns errors into a sentence. No queries |
| `src/server/services` | One file per job: `voting`, `count`, `record`, `result`, `names`, `selling`, `billing`, `jobs`… All queries live here |
| `src/integrity` | The checks (`judge`), the rises, the second look. Plain functions without a database, so the simulation and the free tool run the same code |
| `src/import` | Reads winners lists and old ballot files. Runs in the browser and on the server |
| `src/lib` | Rules both sides need: phases, plans, dates, colours, mailbox spelling |

## Data

`migrations/0001_init.sql` is the truth; `src/server/db/schema.ts` mirrors it.

- **Workspace** owns everything of a customer. Every table with customer data has `workspace_id` and a policy. `withWorkspace(id, …)` switches to a role that sees only that workspace, so a forgotten "where" returns nothing.
- **Ballot** → groups → categories → nominees. A practice run is a ballot with `practice_of`, never public.
- **Ticket**: one code that was sent. Holds the picks until it is confirmed, then they are erased.
- **Voter**: one confirmed mailbox on one ballot and phase. Holds a keyed code of the address, the encrypted trace for the checks, verdict and staff decision.
- **Pick**: one choice in one category on one day.
- **Record**: append-only. A trigger refuses changes; each line's mark is the hash of the line and the mark before it.
- **Call**: phone, state and note of a business on one ballot, typed by the seller.
- **Ready ballot**: a list the owner prepared for a paper. Belongs to no workspace, is opened by the hash of its link, and goes after 60 days.
- **Voter key**: what stays when somebody is erased, so the same mailbox cannot vote twice.

## Rules that must hold

1. Nothing is added to a total before a code is confirmed.
2. Nobody can learn who is ahead before the count is finished: not from a screen, an export or by changing one voter and looking again. `tests/server/count.test.ts` asks with every phase and role.
3. Voters = counted + held + set aside. Votes = the same three + removed entries.
4. The rules lock in the same transaction that opens voting.
5. A finished count is final. Later changes are refused by the server, not hidden on the screen.

## Speed and size, measured

| What | Result | How |
|---|---|---|
| Judging one ballot | 9,521 voters 0.2 s, 47,639 voters 1.0 s, 95,228 voters 2.1 s and 600 MB of memory | `judge` in memory |
| Reader's first page on a slow phone | 0.8 to 1.5 s to the main content | `tests/e2e/speed.mobile.spec.ts` |
| Twenty readers a second | see [testing.md](../testing.md) | `npm run load` |

A ballot of more than about 100,000 voters needs a server with 2 GB, or judging in parts. No plan sells that many on one ballot except County.

## What it costs us

$0.90 per 1,000 mails (Resend's price list, read on 2026-12-23), about two mails per voter, one more for those who are asked "Did you vote?". The hosting plan and the database are fixed costs. Caps: 5 codes per address and day, 12 over all ballots, 300 codes per network and hour, a hard stop at 1,000 voters on Free, a line on the owner's desk at twice a paid limit.
