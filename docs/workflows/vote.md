# Workflow: one vote

- **Trigger:** a reader presses "Cast my ballot"
- **Code:** `src/server/services/voting.ts`; checks in `src/integrity/judge.ts`

```
picks ─> ticket (code sent) ─right code within 30 min─> voter + picks ─judge─> counted | check | aside ─staff─> final at "finish"
              └─ next day: picks and address are erased, the empty row stays so that codes can be counted
```

1. The server checks phase, categories, names and the smallest number of categories.
2. The mailbox is brought to one spelling (`+tags`, dots at Gmail) and turned into a keyed code. Throwaway domains stop here.
3. Limits: 300 codes per network and hour (900 per block of IPv6 networks), none for the rest of the day after 50 codes of which hardly any was used, 5 per mailbox and day from one connection, 10 per mailbox on a "once" ballot, 12 per mailbox and day over all ballots. Two requests for one mailbox take turns. The mail ceilings are charged last, so a refused request uses nothing up.
4. The ticket stores the picks encrypted. The mail leaves after the answer; codes go before all other mail.
5. The code (five tries) or the link's button confirms it. Voter and picks are written in one transaction, under the mailbox's lock. Same mailbox again: the picks are replaced (once) or added for the new day (daily).
6. The browser gets a cookie for this ballot, unless "This is a shared device" was ticked. Inside another website the cookie is partitioned.
7. The receipt number and the record's latest mark are shown.

**The checks.** Each adds points to a voter; 35 is "held", 60 is "set aside". Some speak for themselves (fifth voter on one device, throwaway mail). Habits such as "from abroad" or "at night" weigh little alone and more when the voters who share them crowd round one name. The whole ballot is judged again every ten minutes, without the choices: a habit counts only as a fact about the vote, and no reason tells which name it was for. At closing it is judged once with them. Staff see reasons, never picks.

**What is kept.** A keyed code of the address, the area, the encrypted trace. The address itself only if the reader ticked the newsletter box. 180 days after the winners (or 270 after closing) everything that could lead back to a person goes.

| Can fail | What happens |
|---|---|
| The mail provider is down | The mail waits in the database and is tried again; the reader can ask for it again |
| A bot asks for codes for other people | 5 per mailbox and day from one connection, 12 over all ballots; a connection that gets 50 codes and uses hardly any is stopped for the day; one publisher's ballots can use 60% of all mail of a day at most; the mail says who asked for it and that nothing counts without the code |
| The reader's browser blocks cookies | A new code each time |
| A whole office votes from one address | Allowed up to 12 without a note; a note alone never holds a vote |
| Somebody buys voters with their own phones and mailboxes and makes no slip | Not caught by the checks. A quick crowd shows as a rise; a slow one only when the voters of the first places are asked (see [ballot.md](ballot.md)). The method page says so |

**Tests:** `tests/server/voting.test.ts`, `tests/unit/checks.test.ts`, `tests/e2e/voter.mobile.spec.ts`, `embed.spec.ts`. Numbers: `scripts/simulate.ts` writes `src/site/measured.json`, which the website shows.
