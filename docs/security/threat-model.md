# Threat model

**What is worth stealing or bending:** the result of a vote; readers' addresses; a publisher's account; the claim that the count is honest.

**Who might try:** a shop that wants to win; somebody it hires; a publisher under pressure from an advertiser; a curious employee; a stranger with a scanner; us.

New entry point → new row, with the test that proves its answer.

## Entry points

| Entry | Could go wrong | Answer | Proof |
|---|---|---|---|
| Ballot actions (send code, confirm, again) | Votes without a mailbox | Nothing counts before the code; picks and voter in one transaction | voting: AC2 |
| | Guessing codes | Five tries per code, five codes a day per mailbox and connection, twelve per mailbox, 30 minutes | voting: AC9 |
| | One person, many spellings of a mailbox | One spelling per provider's rules; keyed code; lock per mailbox | voting: AC3, more: same second |
| | Flooding strangers with our mail | 5 per mailbox and day from one connection, 12 in all, 300 per network and hour, 900 per IPv6 block; a connection with 50 unused codes is stopped for the day; the mail names the vote | voting: AC9, attacks-staff: mail |
| | Using up the mail of the day so that other papers cannot vote | One account gets at most 60% of the ceiling; mails to businesses count too; a request that is refused uses up nothing; we are told at half of either ceiling | attacks-staff: mail, attacks-sealed: mails |
| | Our mail as a carrier for a stranger's link | No web address in titles, questions, names, categories, groups and account names; what is typed, also in lists, is written into mails so that no program makes a link of it | attacks-staff: mail, attacks-sealed: mails |
| | Voting after closing with an old page | Phase is read by the server at confirm | voting: AC8 |
| | Learning what somebody picked | Picks go only to the browser with the cookie; a receipt answers with one word | voting, count: AC22, AC62 |
| Confirm link | A mail scanner opens it and votes | The page has a button; GET changes nothing | voting |
| Question to the first places, second look | A publisher uses it to learn who is ahead | Everybody in a category has the same chance to be asked, and all of them when a rise or a first place is looked at closer; no answers for two days, then fixed percentages without sizes; one press per ballot; paper votes that count are locked with it; hour, size and place of a rise only after the count | count: AC69, attacks-staff: who is ahead, attacks-sealed: sealed standings |
| | A publisher protects bought votes: keeps them before, brings them back after, erases them first | What a second look set aside is final and overrides "keep"; erased voters count as asked and silent, and leave a line in the record | attacks-staff: another result |
| Embed `/embed/…` | Clickjacking on our other pages | Only `/embed/` may be framed; everything else says `frame-ancestors 'none'` | e2e embed |
| Shop page `/shop/<token>` | Guessing, leaking by referrer | 256-bit token, stored as hash, `no-referrer`, `no-store`, `noindex` | selling, e2e reading (headers) |
| | Script in the shop's text, link or picture | Text only; `http(s)` links with `nofollow`; pictures are checked by their first bytes, size-limited, and served with `default-src 'none'` | selling, files |
| Second look `/look?v=&s=` | Answering for others | Signed per voter; a button, not a GET | count: AC33 |
| Prepared ballot `/ready/<token>` | Guessing; showing a list in a paper's name to the public | 192-bit token, stored as hash, `noindex`, `no-store`, limit per network; says it was not ordered by the paper; anyone with the link can delete it; gone after 60 days | sales: AC73 |
| Badge, pictures, `/api/og` | A badge for a shop that did not win; heavy requests | Only first places after publishing; text comes from the database, not from the address | more: AC16 |
| `/api/seen` | Junk in the numbers, secrets in paths | List of names, strict path shape, 120 per 10 minutes, bots ignored | more: AC54 |
| Sign in, sign up, reset, invite, verify | Guessing passwords, finding out who has an account | scrypt; limits per address and per network; a browser that has signed in before is not shut out by failures from elsewhere; sign-in and “forgot password” give the same answer for unknown addresses; links work once. Sign-up does say that an account exists: hiding it would leave honest people without an answer, and an address on its own opens nothing | accounts |
| Desk actions `/app` | Reading another publisher | Role in Postgres that sees one workspace; role check in each action | accounts: AC49, AC48 |
| | An editor learns who is ahead | No service returns it before "finish"; asked with every phase and role. While people vote the checks do not use the choices, so their reasons say nothing about names | count: AC62, attacks-staff: who is ahead |
| | Making foreign votes local by moving the paper | Country, state and time zone are locked from the first vote until the count is finished | attacks-staff: another result |
| | A name Fairest took off comes back in another way | Checked when names are added, renamed, moved and saved as a list; its category cannot be deleted | attacks-staff: another result, attacks-sealed: the ballot |
| | Setting aside so many voters that the result is one reader's ballot | By hand at most a quarter of those the checks counted; “did not confirm” only comes from the voters; a category under 20 votes has no numbers, also not for staff | attacks-sealed: one reader |
| | A sponsor hides behind the name of a rival | Winners who paid are found by the page that ordered, not by the name typed in the order | attacks-sealed: the ballot |
| | Bending the count and hiding it | Append-only record, trigger, chained marks, marks on readers' receipts | count: AC23, AC67 |
| Call list `/app/ballots/<id>/calls`, price list `/app/price-list/<id>` | A seller reads places before the winners are public; phone numbers reach another publisher | Places come only with public winners; row rules in Postgres; role check | sales: AC70, reads: AC62 |
| | Names of advertisers leak | Stored encrypted; the desk shows only names that look like one on the ballot | sales: AC72 |
| Export of all votes | Somebody who knows when a neighbor voted finds the vote | Sums only. By name only what counted; what did not count only for the whole ballot. No line per voter | more: AC19, attacks-staff: one reader |
| Newsletter list during nominations | New names and new readers side by side show who proposed what | The list opens when nominations have closed | attacks-staff: one reader |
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
- Every table has row level security, and `anon` and `authenticated`, the roles of Supabase's web interface, get nothing. Tables without a policy (accounts, sessions, mails, limits) answer only to our own server (attacks-sealed: the tables).
- Secrets of publishers and voters' traces are encrypted with a key per workspace, itself encrypted with `DATA_KEY`.
- Errors go to the log and the owner's webhook without personal data; the reader sees one plain sentence.
- CI looks for keys in every version of every file and runs `npm audit` for high and critical.

## Known and accepted

| Risk | Why accepted | What would change it |
|---|---|---|
| **A patient seller with real phones and mailboxes passes every check** (0 of 28 in our simulation) | Asking the first places found 27 of 28 (ADR 0008), if the seller does not answer the mails. The page says so | Real answer rates from the first ballots |
| **The repository is public**, and with it the points of every check | It was public when the work started. Whoever sells votes can read them | Make it private before the first real ballot (owner) |
| A look at a rise or a closer look at a first place mails the whole category, up to 5,000 others | Anything less shows staff whose turn it is. One mail per voter and ballot stays the limit | Complaints from readers |
| We could invent voters ourselves | Said on the method page | An outside auditor |
| Addresses of voters pass through Resend | Needed to send the code; listed in the privacy notice | |
| No second factor for publishers' accounts | A stolen password shows readers who joined the newsletter and can publish winners, not change counted votes unseen | First request from a customer |
| Limits by network can hit a big office or a school | High (300 an hour), with a clear sentence and the hint to use mobile data | Numbers from real ballots |
