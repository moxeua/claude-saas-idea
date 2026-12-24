# Workflow: what happens by itself

- **Trigger:** the host's scheduler calls `/api/cron` every ten minutes with `Authorization: Bearer CRON_SECRET`. On a server that runs all the time, `RUN_JOBS=1` does the same from inside.
- **Code:** `src/server/services/jobs.ts`. Each step may run twice, late, or at the same time on two servers.

| Step | Does |
|---|---|
| Mail that waits | sends it, codes first |
| Move | writes "opened" and "closed" into the record; closes polls |
| Look | judges ballots with new voters again |
| Tell | tidy up, three days left, voting closed, 80% and 100% |
| Tips | no ballot after two days, no practice run, next year's ballot after ten months; claims and orders that wait, once a day |
| Money | "your plan renews" 14 days before |
| Purge | see below |
| Cloud addresses | fetches the public lists of four hosting companies once a week, for the "data center" check |

**Deleted when**

| What | When |
|---|---|
| Sessions | when they run out |
| Text of mails | when sent, or after 2 days |
| Picks and address of a vote nobody confirmed | the next day |
| A voter's traces, area, address (unless they joined the newsletter) | 180 days after the winners, or 270 after closing |
| Claims nobody confirmed | 14 days |
| Ballots prepared for a paper, taken over or not | 60 days |
| Counters for limits | 2 days |
| Events for the owner's numbers, mail log | 400 days |

One step that fails is reported and does not stop the others; the answer is then 500, so the host shows it.

**Tests:** `tests/server/jobs.test.ts`, `more.test.ts`.
