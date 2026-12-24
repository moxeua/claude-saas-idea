# Workflow: mail

- **Code:** `src/server/email/` (`templates.ts` words, `layout.ts` looks, `send.ts` queue)

```
queued ─taken by one server─> sent | failed (after six tries) | held (no provider connected)
```

1. The mail is stored in the same request that causes it. The reader's answer does not wait for the provider.
2. After the answer, one sender per server takes up to 100, codes first, and hands them to Resend with an idempotency key.
3. A row that was taken but not finished within two minutes is free again. The regular job sends what is left.
4. Refused by the provider for one bad address: the batch is halved until only that one fails. 429: wait a second, no try is used up.
5. Once sent, the text, the subject and a voter's address are erased, because they can hold codes, links and names. Everything else is erased after two days.

- **Once only:** most mails have a key such as `closed:<ballot>:<person>`; a second one is not stored.
- **"Did you vote?"** goes to a voter once per ballot, whether it comes from a second look or from the question to the first places.
- **Mails to many readers** are stored in the same transaction as the line that says they were asked. If one fails, neither is there.
- **Ceilings:** `MAILS_PER_DAY` for everybody together, 60% of it for one account. A request counts only after every other reason to refuse it was checked, so refused requests use nothing up. We get a note at half and at the full of either ceiling.
- **Tips** (three of them) carry a one-click way out. The rest is needed for the service.
- **Sender:** the paper's name with our address; replies go to the paper.

**Tests:** one per row of the mail table in the product file: `tests/server/jobs.test.ts`, `accounts`, `selling`, `billing`, `voting`. In the server tests any error the app reports by itself fails the test: that is how a queue that never sends would be noticed (it once would not have been: lesson of 2026-12-24).
