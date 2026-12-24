# Fairest customer-journey audit, round 3

Build: frozen copy /tmp/round3 on http://localhost:3410 (embed: https://elkcreek.localhost:3411). Playwright, headless Chromium, 1440 and 390 px. Scripts: /tmp/qa3/*.mjs. Screenshots: /tmp/qa3/shots/. Exports: /tmp/qa3/csv/.

Counts: **critical 0, high 2, medium 4, low 9.**

## Journeys

| Journey row | Result | Evidence |
|---|---|---|
| Arrives (home, pricing) | PASS | h1.mjs: no serious/critical axe, no overflow, desktop and phone. Other site pages NOT RUN |
| Tries a tool: check a ballot | PASS | t1/t2.mjs: sample gives 2,400 ballots, 188 to look at; empty, .png, 1-line files get a plain message; no file content sent; tool-check.png |
| Tries a tool: rules writer | PASS | text fills from the fields (t1.mjs, tool-rules.png). Copy, Save, Print output NOT RUN |
| Tries a tool: poster maker | PASS | bad link refused; tool-poster.png. See L5. Printed PDF not inspected |
| Tries a tool: category list | NOT RUN | only the Copy button, for the visitor count |
| Signs up / confirms | PASS | empty form stopped; mail link confirms |
| Prepared link (/ready) | NOT RUN | |
| Makes a ballot (ready set) | PASS | 6 clicks, about 6 s of machine time from home to the practice count (h1.mjs, aha-desk.png, aha-phone.png) |
| Makes a ballot (paste) | **FAIL** | H1, H2, M1, M2 |
| Fix, join, delete in the preview; saved = seen | PASS | p4.mjs: join, delete, edit, save, reload matched; 150 categories saved. An edit left open is applied by "Use this list" |
| Practice run | PASS | reached the desk count on both sizes; back and refresh fine |
| Sets dates and rules | PASS | once, daily, paper counted, nominations |
| Goes public, share | PASS | |
| Tidies names: merge, spelling, move | PASS with M3 | n4/n5.mjs: merge added 1+1 nominations |
| Watches without seeing who is ahead | PASS | overview, voters: no standing. voters_25 NOT RUN |
| Says who advertises | NOT RUN | |
| Sells: winner package, order, mark paid | PASS | s2-s4.mjs: offer, winner claims, accepted, reserves (double click made one order), mails claimConfirm/claimAccepted/orderPlaced/orderPaid, orders CSV shows paid |
| Count evening: second look, first places | PASS | c1.mjs: 225+225 asked once despite double click; answers hidden until date |
| Finishing too early (warning + public text) | PASS | finish-dialog.png names the date and says answers are lost; count-public.png says the publisher did not wait |
| Finish, publish, winners | PASS | count-finished.png, winners-public.png |
| Downloads add up | PASS | sum.py: 7,701 counted + 11 held + 106 set aside = 7,818, same as the count page; all 72 winner rows match the votes file and are in order; 1,383+11+106 = 1,500 voters. Paper ballot: 10 online + 12 paper match |
| Paper votes | PASS with M4 | 3+10 and 2+2 shown apart on winners |
| Pays / cancel / win-back | NOT RUN | billing not connected (known) |
| Runs it again | NOT RUN | |
| Leaves: export and delete account | PASS | fairest-account.json downloaded; wrong name refused; ballot link then says "Removed by the publisher" with the date |
| Erase a voter | PASS | e1.mjs: address shows "erased" |
| Password reset with a good link | PASS | short password refused, old device signed out, link cannot be reused, notice mail sent |
| Unsubscribe with a good link | NOT RUN | tip mails need an account 2 to 8 days old, none could be produced |
| Invite a seller | PASS | v1.mjs: joins; votes, readers, winners, names and account downloads 403; count and voters pages show only selling |
| Poll with a vote | PASS | duplicate answers refused; vote, receipt, desk count. Automatic result at closing NOT RUN |
| Reader: daily ballot | PASS | first day: vote, remembered, change saved. Voting again next day NOT RUN |
| Reader: report something wrong | PASS | message on the publisher's overview, script text shown as text |
| Reader: receipt look-up after winners | PASS | real number (also lower case, no dashes) "Your vote was counted"; unknown number refused. Record mark test NOT RUN |
| Reader: keyboard only | PASS | k1.mjs: whole vote; each step's dialog needs one Tab to reach its field; 124 Tabs to the Cast button on 24 categories |
| Reader: in the embed | PASS | em.mjs, 1280 and 390 px: vote, frame resizes, remembered after reload |
| Reader: refresh, offline, double click | PASS | code step survives reload; offline says "We could not reach Fairest. Your entries are still here"; double click sent one code |
| Reader: "Did you vote?" | NOT RUN | |
| Shop: finds, confirms, accepted | PASS | s3.mjs. Poster and badge files NOT RUN |
| Owner desk | PASS | funnel and visitor/tool counts appear (headless browsers are not counted, by design). See L8 |
| Desk on a 390 px phone (data, count, names, selling, paste, voters, rules, calls, people, account) | PASS | m1.mjs: no overflow, no serious/critical axe; m-*.png |

Console: no page errors, console errors or 5xx answers in any run.

Last round: H1 (silent loss on paste) holds for the tabbed and LLC cases; see M2 for the long line. H3 (early finish) holds. M2 (data page width) holds. H2 (common layouts) only partly holds: tabs, dashes and colons now work.

## Findings

### High

**H1. A heading followed by names is not read, and the suggested repair turns every name into a category.**
Steps: new ballot, paste, any of:
- `Best Pizza / Joe's Pizza / Tony's / (blank) / Best Bakery / Flour Power / Crumbs`
- the same with `•`, `-` or `1.` before the names
- web page clipboard `<h3>Best Pizza</h3><ul><li>Joe's Pizza</li>...` with no "Winner" word
Expected: 2 categories with 4 names.
Seen: "We could not find categories in this text". Typing `Best Pizza` into "A category looks like this" then gives "6 categories and no names" (Pizza, Joe's Pizza, Tony's, ...). With 1. 2. numbering in HTML, the numbered names also become categories.
Screenshots: f-blocks.png, f-blocks-hint.png, f-bullets.png. Repro: `node /tmp/qa3/repro-paste.mjs` (fails now).

**H2. A Word list with bullets puts names in the wrong place.**
Steps: paste Word clipboard (or plain `Best Pizza / ·<tab>Joe's Pizza / ·<tab>Tony's / Best Bakery / ·<tab>Flour Power / ·<tab>Crumbs`).
Expected: Pizza with Joe's and Tony's, Bakery with Flour Power and Crumbs.
Seen: plain text gives a category called "· Joe's Pizza" holding Tony's, Flour Power and Crumbs, with Pizza and Bakery empty. The Word HTML sample gives the same "· Joe's Pizza" category and "1 line not taken: 1., Flour Power". It shows in the preview, but "Use this list" accepts it.
Screenshots: paste-word.png. Real Word was not used; the clipboard was built by hand in its shape.

### Medium

**M1. Comma, pipe and space-aligned rows become category names.**
- `Best Pizza,Joe's Pizza,Tony's,Slice House` (3 such lines): "3 categories and no names", each whole line is a category (f-csv.png).
- `Best Pizza          Joe's Pizza` (copied columns): category "Pizza Joe's Pizza", no names (f-spaces.png).
- `Best Pizza | Joe's Pizza | Tony's` only: nothing found. Mixed with other blocks, one pipe line became a group heading and the other went under "page around the list" (paste-oddities-open.png).
Expected: split into names, or say the line was not understood.

**M2. A long "Finalists:" line is filed as page furniture.**
Steps: `Best Coffee Shop / Winner: Joe's Pizza / Finalists: Joe's Pizza LLC, Tony's, <a 105-character name> / (blank) / Best Bakery / Winner: Flour Power`.
Expected: Tony's taken, the long name flagged as too long.
Seen: the whole line, Tony's included, sits in a closed section "1 more line that look like the page around the list". It is named and can be added, but an editor will not open it (paste-longLLC2-open.png). Grammar: "1 more line that look".

**M3. Moving a name to another category drops nominations without a word.**
Steps: nominations open. Readers 1 and 2 name "Flour Power" under Bakery and "Cafe Uno" under Cafe; reader 3 names "Flour Power" under Cafe. On Names, merge spellings so Bakery has Flour Power (2), then Change, "It belongs in another category", Cafe, Move.
Expected: a warning such as "2 readers already named someone else in Cafe; their nomination will be lost", or a confirm step.
Seen: Bakery's entry is gone and Cafe shows Flour Power with 1 nomination. No message, no undo. The code comment (names.ts, moveName) says keeping the reader's existing choice is intended; the silence is the fault. names-change.png.

**M4. A negative paper-vote number erases the saved count and says "Saved."**
Steps: paper votes counted; save 10 for a name; overwrite with `-10`; "Save paper votes"; reload.
Expected: refused with a message, 10 kept.
Seen: "Saved.", field empty (w5.mjs: ['2','10'] became ['2','']). `2.5` is likewise saved as 3 without notice. These totals decide places when counted. paper-neg-after.png.

### Low

- L1. Page text is taken as names or lines: "Thank you to all our readers!" and "Page 12" as names of Gym, "Advertise with us! Call 555-0100." as a name of Bar, a table header "Category" as a name of Bakery. Visible and removable (paste-mixed-open.png, paste-bigHtml.png).
- L2. A list with only one category is "We could not find categories", and typing that category does not help.
- L3. More than 1,000,000 paper votes: "Too big: expected number to be <=1000000".
- L4. "You voted in 1 category of Where should the summer fair be?." and the count page title "...fair be?. This page fills up".
- L5. Poster maker cuts a long business name at 50 characters while typing, with no note.
- L6. Desk overview says "1 voters".
- L7. Orders file gives the order date in UTC (2026-12-24) where the desk says Dec 23; "Last 50 changes" is in UTC while the rest is in Eastern time.
- L8. Owner funnel shows "Made a ballot 113% of the step before".
- L9. Keyboard voting: the dialog of each step takes focus itself, so typing straight away does nothing until Tab.

Known and not reported: operator name, billing not connected.

## Fixed since

| Finding | Now | Proof |
|---|---|---|
| H1, H2, M1, M2, L1, L2 | Lists under a heading, with dots, numbers, commas, bars or wide gaps, from Word and from web pages, are read into names; long names are flagged; page texts are left out and named | `tests/unit/files.test.ts` (AC27), `tests/e2e/tools.spec.ts`, stored clipboards in `tests/import` |
| M3 | Moving a name says how many nominations would be lost and asks | `tests/server/names.test.ts` (AC30) |
| M4, L3 | Whole numbers from 0 to 1,000,000 only; anything else is refused and the saved number stays | read in `src/components/desk/count.tsx` and `count.ts`; no browser test |
| L4, L6 | Titles that end with a question mark, "1 voter" | read |
| L5 | The poster maker says how much room there is | read |
| L7 | Dates in the paper's time zone | read |
| L8 | Shares are of everybody who signed up | read |
| L9 | The dialog puts the cursor into its field | read |

Real Word was still not used: the clipboard was built in its shape.

## Not run
Real payment, cancel, refund, win-back; prepared link; advertisers list; run it again; "Did you vote?" answers; unsubscribe with a good link; daily vote on a second day; automatic poll result; record mark test; real Word/Excel, real phones, Safari; throttled-network run beyond loading the ballot and sending a code.
