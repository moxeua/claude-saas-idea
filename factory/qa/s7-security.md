# S7 security reviews, three rounds

Each round: a fresh reviewer with a running copy, the code and the task "make the wrong name win, or find out how somebody voted". They proved findings by carrying them out. This file says what was wrong in one line each, what stops it now, and the test that tries it again. The threat model is [docs/security/threat-model.md](../../docs/security/threat-model.md).

| Round | Critical | High | Medium and low | Open now |
|---|---|---|---|---|
| 1, outsiders | 1 | 5 | 23 | 1 accepted (row 18) |
| 2, the publisher's own staff | 0 | 6 | the rest small | 3 accepted then; one of them (mailboxes of one's own and a second look) was closed in round 3 |
| 3, what round 2 had added | 0 | 3 | 13 | none |

Tests: `A` = `tests/server/attacks.test.ts`, `S` = `attacks-staff.test.ts`, `Z` = `attacks-sealed.test.ts`. All three files passed on 2026-12-24 with the built-in database and with Postgres 16.

## Round 1

| # | What was wrong | What stops it now | Proof |
|---|---|---|---|
| 1 | Critical: small spelling changes could swap two names after the count | Compared with the name at opening and with its rivals; closed after the count; both spellings on the record | A: walk a name over |
| 2 | High: taking a name off told how many votes it had | No number before the count is finished | A: does not learn who is ahead |
| 3 | High: two downloads side by side led from a reader to a choice | The export of votes has sums only; dates without the hour | A: no line, code or minute |
| 4 | High: the mail queue kept addresses after erasing | Text, subject and address go once the mail has left; the rest after two days, and at erasing | A: copy of the database |
| 5 | High: a name could leave a running ballot without a line | Ids from the browser are not trusted | A: through a new draft |
| 6 | High: an unconfirmed account could mail its own words to strangers | Address confirmed first, no web addresses, two daily ceilings | A and S: mail |
| 7 | Codes were limited per ballot, not per mailbox | 12 a day over all ballots | A: twelve codes |
| 8 | One press confirmed choices the reader had not seen | The page shows them, with the newsletter consent | A: in somebody else's name |
| 9 | Changes were accepted in the moment of the lock | The phase is read under a lock in the same transaction | A: a page that was opened before |
| 10 | The record did not cover who won | A mark of the whole result is in it | A: swapped in the database itself |
| 11 | Who signed up first with the owner's address became admin | Confirming works in the browser that signed up, or with the password | A: does not become admin |
| 12 | One mailbox, several spellings, several votes | Rules for more providers | A: all spellings |
| 13 | A sale paid after the count stayed off the record | It gets a line, and the money line counts it | A: a sale that is paid |
| 14 | One reader could propose hundreds of names | One new name per category | A: at most one new name |
| 15 | Network addresses could be guessed back | Keyed codes | A: network addresses |
| 16 | Addresses in the error log | Cause and place only | A: error log |
| 17 | Wrong passwords locked the owner out | Counted per connection; a known browser has its own count | A and S: lock out |
| 18 | Sign-up says that an account exists | **Accepted.** People who forgot that they have one need to read it; limited per connection | |
| 19 | Limits by single IPv6 address; IPv4 written as IPv6 was one address for all | Limits by home; such addresses are read as IPv4 | A: a whole home |
| 20 | A name taken off by us could be put back | Refused in every way in | S and Z: bring back |
| 21 | The free plan's end could be passed with old codes | Checked again when the vote is stored | A: free plan |
| 22 | Two late payments for one place | One lock per place | A: two late payments |
| 23 | Two owners could remove each other | One lock per account | A: two owners |
| 24 | Prefetched pages came without protective headers | Every answer has them | read in `src/proxy.ts`; no test of its own |
| 25 | Share pictures without a limit | One address per picture, 300 an hour per connection | read in `api/picture`; no test of its own |
| 26 | Forged network address without a proxy | Nothing is trusted unless told so | read in `src/server/env.ts` |
| 27 | Large files slowed the reader's browser | Rows, columns and size are capped | `tests/unit/files.test.ts` |
| 28 | Replaced pictures stayed | Deleted when replaced | A: one picture |
| 29 | A vote in the second after closing | In the count, or refused | A: the end of voting |

## Round 2

| What was wrong | What stops it now | Proof |
|---|---|---|
| Answers to our question could be watched while they moved the count | Hidden for two days, then fixed | S: no answers |
| Who got the mail told who was ahead | The same chance for everybody | S: every name has the same share |
| Reasons on held votes told which names had crowds | While people vote, checks do not use the name; the comparison runs once at closing | S: from the checks |
| Staff could bring back what the question had set aside, shield votes before it, or erase them | Final; asked again; kept as a count | S: want another result |
| Moving the paper to another country for a minute made foreign votes local | Locked with the first vote | S: another country |
| A paper could use up the mail of others | 60% of the ceiling per account | S: use or stop our mail |

## Round 3

| What was wrong | What stops it now | Proof |
|---|---|---|
| Paper votes entered around the question measured any name | Fixed once the question is out | Z: moving paper votes |
| A rise showed size and hour before the count was finished | Category and percentages only until then | Z: no size, place or hour |
| Setting everybody else aside left one reader's ballot | A quarter at most by hand | Z: by setting everybody else aside; in a poll |
| Only voters of the first name were asked further | Everybody in the category is | Z: who gets the question |
| Later askers had less than two days | Two days from the own mail | Z: two days |
| Asked, but the mail was never stored | One transaction | Z: whose mail was not stored |
| "Did not confirm" could be given by hand | Only voters can | Z: hidden behind |
| Small categories had numbers for staff | Nobody sees them | Z: a small category |
| Refused requests used up the mail ceiling | Charged last; a note to us at half | Z: refused use up nothing |
| Our own links were broken up like typed ones | Only typed text is | Z: links whole |
| Group and category names could hold a web address | Refused | Z: no web address |
| A name we took off came back through a new category | Refused | Z: keep a name off |
| The sponsor line followed the text the business typed | It follows the page that ordered | Z: by its page |
| A late payment made the record look broken for a moment | Ballot and record are read together | Z: look whole |
| Two servers could close a poll twice | Once | Z: close a poll once |
| Erasing somebody who only nominated wrote a line about a vote | No line | Z: who never voted |

Beyond the findings, every table now has row level security, and other database roles get nothing (Z: the tables).

## What no review can say

The reviewers were software agents, not a security company. Nobody has attacked a copy on the internet, because there is none yet. Paddle, Stripe and the mail provider were stand-ins.
