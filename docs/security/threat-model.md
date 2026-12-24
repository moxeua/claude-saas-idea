# Threat model

**What is worth stealing or bending:** the result of a vote; readers' addresses; a publisher's account; the claim that the count is honest.

**Who might try:** a shop that wants to win; somebody it hires; a publisher under pressure from an advertiser; a curious employee; a stranger with a scanner; us.

New entry point → new row, with the test that proves its answer.

## Entry points

| Entry | Could go wrong | Answer | Proof |
|---|---|---|---|
| Ballot actions (send code, confirm, again) | Votes without a mailbox | Nothing counts before the code; picks and voter in one transaction | voting: AC2 |
| | Guessing codes | Five tries per code, five codes a day per mailbox, 30 minutes | voting: AC9 |
| | One person, many spellings of a mailbox | One spelling per provider's rules; keyed code; lock per mailbox | voting: AC3, more: same second |
| | Flooding strangers with our mail | 5 per mailbox and day, 300 per network and hour; the mail names the vote | voting: AC9 |
| | Voting after closing with an old page | Phase is read by the server at confirm | voting: AC8 |
| | Learning what somebody picked | Picks go only to the browser with the cookie; a receipt answers with one word | voting, count: AC22, AC62 |
| Confirm link | A mail scanner opens it and votes | The page has a button; GET changes nothing | voting |
| Embed `/embed/…` | Clickjacking on our other pages | Only `/embed/` may be framed; everything else says `frame-ancestors 'none'` | e2e embed |
| Shop page `/shop/<token>` | Guessing, leaking by referrer | 256-bit token, stored as hash, `no-referrer`, `no-store`, `noindex` | selling, e2e reading (headers) |
| | Script in the shop's text, link or picture | Text only; `http(s)` links with `nofollow`; pictures are checked by their first bytes, size-limited, and served with `default-src 'none'` | selling, files |
| Second look `/look?v=&s=` | Answering for others | Signed per voter; a button, not a GET | count: AC33 |
| Badge, pictures, `/api/og` | A badge for a shop that did not win; heavy requests | Only first places after publishing; text comes from the database, not from the address | more: AC16 |
| `/api/seen` | Junk in the numbers, secrets in paths | List of names, strict path shape, 120 per 10 minutes, bots ignored | more: AC54 |
| Sign in, sign up, reset, invite, verify | Guessing passwords, finding out who has an account | scrypt; limits per address and per network; the same answer and time for unknown addresses; links work once | accounts |
| Desk actions `/app` | Reading another publisher | Role in Postgres that sees one workspace; role check in each action | accounts: AC49, AC48 |
| | An editor learns who is ahead | No service returns it before "finish"; asked with every phase and role | count: AC62 |
| | Bending the count and hiding it | Append-only record, trigger, chained marks, marks on readers' receipts | count: AC23, AC67 |
| Paste and file import | Zip bombs, huge files, script in pasted pages | Sizes checked before and during unpacking; HTML is read as text, never shown | files |
| Exports | Formulas in cells | Cells that start like a formula get a quote in front | more: AC44 |
| `/admin` | Anyone but the owner | "Not found" unless the confirmed address is in `ADMIN_EMAILS` | accounts: AC54 |
| `/api/cron` | Strangers start jobs | Bearer secret, compared in constant time | jobs |
| `/api/paddle` | Forged or repeated events | HMAC, five minutes, id handled once, order by time, signed reference | billing |
| `/api/stripe/<publication>` | Same, and another amount | HMAC with the publisher's own secret, amount and currency must match | selling |
| Support form, reports | Spam | Limits per network; a human reads them | selling: AC59 |

There is no place where the server fetches an address that a user typed.

## Across the app

- Content security policy with a nonce per request, no inline script, no third-party script except Paddle on the billing page.
- Server actions check the origin (Next.js does this) and cookies are `HttpOnly`, `Secure`, `SameSite=Lax`; the embed's cookie is partitioned.
- Secrets of publishers and voters' traces are encrypted with a key per workspace, itself encrypted with `DATA_KEY`.
- Errors go to the log and the owner's webhook without personal data; the reader sees one plain sentence.
- CI looks for keys in every version of every file and runs `npm audit` for high and critical.

## Known and accepted

| Risk | Why accepted | What would change it |
|---|---|---|
| **A patient seller with real phones and mailboxes is not caught** (0% in our simulation) | No tool can; the rise and the second look make it visible, and the page says so | |
| **The repository is public**, and with it the points of every check | It was public when the work started. Whoever sells votes can read them | Make it private before the first real ballot (owner) |
| We could invent voters ourselves | Said on the method page | An outside auditor |
| Addresses of voters pass through Resend | Needed to send the code; listed in the privacy notice | |
| No second factor for publishers' accounts | A stolen password shows readers who joined the newsletter and can publish winners, not change counted votes unseen | First request from a customer |
| Limits by network can hit a big office or a school | High (300 an hour), with a clear sentence and the hint to use mobile data | Numbers from real ballots |
