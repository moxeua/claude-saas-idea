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
| settle | decide on held voters, look at rises, ask for a second look, ask the voters of every first place (once), enter paper votes if the rules said so | sell, see who is ahead |
| counted | read the standings | change any voter, name or number |
| winners | print, export, sell packages to winners, run it again | take the winners back |

**What locks when.** Rules, places shown, money lines, the paper rule and the advertiser list lock in the transaction that opens voting. A closing date can only move later, and only before it has passed.

**Asking the first places** (`askFirsts`, `askRest` in `services/looks.ts`). A seller who sends votes slowly passes every check, because each vote looks like a reader. What they cannot do cheaply is answer mail for weeks. So, once after closing:

```
press ─> up to 150 voters of every first place + as many of other names get "Did you vote?"
      ─far fewer answer for a name─> everybody else of that name is asked ─2 days─> those who did not say yes are set aside
      └─about the same─> nothing happens
```

Staff see "asked, answered" for the ballot as a whole. A name is shown only once it was called bought.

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
