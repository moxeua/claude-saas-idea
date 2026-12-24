# Workflow: the life of a ballot

- **Trigger:** dates move the phases (`phaseOf` in `src/lib/ballot.ts`); staff take the steps that need a person. The scheduler only writes down what the clock already decided.
- **Code:** `services/ballots.ts`, `count.ts`, `record.ts`, `countpage.ts`

```
draft ─publish─> soon ─> nominate ─> tidy ─staff approve─> vote ─> settle ─staff finish─> counted ─staff publish─> winners
                   └──────────────(no nominations)──────────^
```

| Phase | Staff can | Staff cannot |
|---|---|---|
| draft, soon | change everything | |
| nominate, tidy | approve, merge, move, remove with a listed reason, sell | change dates that have passed |
| vote | move the closing date later, remove an entry (its votes get their own line), correct a spelling, keep or set aside voters | change rules, see who is ahead, close earlier |
| settle | decide on held voters, look at rises, ask for a second look, enter paper votes if the rules said so | sell, see who is ahead |
| counted | read the standings | change any voter, name or number |
| winners | print, export, run it again | take the winners back |

**What locks when.** Rules, places shown, money lines, the paper rule and the advertiser list lock in the transaction that opens voting. A closing date can only move later, and only before it has passed.

**The record.** `addLine` takes a lock on the ballot, reads the last mark, writes the new line with its own mark. A trigger refuses updates and deletes. `brokenAt` recomputes all marks when the count page is built.

| Can fail | What happens |
|---|---|
| The scheduler stops | Phases still move, because they are computed from the dates. Late: the "opened" and "closed" lines, mails, judging. Health of the jobs is on the owner's desk |
| Nobody tidies up | Voting waits. One mail on the day, one when it was due |
| Two editors press "Finish" | A row lock; the second is told that the count is finished |
| Votes arrive in the closing second | Accepted only if confirmed before the closing time by the server's clock |
| Free plan over 1,000 voters | New voters are turned away with a sentence; the publisher gets a mail |
| Over a paid limit | Counting goes on. Winners wait for the next plan (never on County) |

**Tests:** `tests/server/count.test.ts`, `jobs.test.ts`, `more.test.ts`; `tests/e2e/publisher.spec.ts`, `count.spec.ts`.
