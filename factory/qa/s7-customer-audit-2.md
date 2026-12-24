# S7 customer audit, round 2 (fresh auditor)

Date: December 24, 2026. Build in /tmp/round2, running on http://localhost:3410 (https://localhost:3411 for the embed). Browser: Playwright, headless Chromium. Desktop 1440, phone 390, Pixel 7, 360. Scripts and screenshots are in /tmp/qa2/ (screenshot names below are in /tmp/qa2/shots/).

No finding is rated critical. 3 high, 8 medium, 8 low. No Playwright tests were added, because this audit was told not to change anything outside /tmp/qa2/.

## Journeys

| Journey row | Result | Evidence |
|---|---|---|
| Arrives (website, 33 pages) | PASS | site.js: all 200, no dead link among 45, no serious or critical axe fault, no overflow at 360 |
| Tries a tool: category list | PASS | o2.js: copy counted on /admin |
| Tries a tool: check a ballot, rules writer, poster maker | NOT RUN | pages loaded and read only; no file checked, no output made |
| Signs up | PASS | 03-signup.png; empty fields and short password stopped; double click made one account |
| Confirms the address | PASS | mail link and button worked; bad token gives a plain message |
| Comes by a prepared link | PASS | o9.js: paper, town, 4 categories and 8 names arrived (88-taken.png) |
| Makes a ballot (ready set) | PASS | t1.js: 3.6 s of machine time, 6 clicks from the home page to the practice desk |
| Makes a ballot (paste) | FAIL | H1, H2 |
| Practice run | PASS | 1,200 voters, about 2 s; finished public count page after 10 clicks in all; 390 px no overflow. See M4 |
| Sets dates and rules | PASS | close before open, past date, 90 days, minimum 0 and 99 all refused (s12.js) |
| Goes public | PASS | 22-public-dialog.png, share page. See M3, M6 |
| Tidies names after nominations | PASS | approve, "Already on the list" suggestion, two spellings counted as one (97-merge.png). Manual merge and move NOT RUN |
| Watches without seeing who leads | PASS | overview and voters pages show no standing. voters_25 NOT RUN |
| Says who advertises | PASS | questions asked and answers kept after reload. See M5 |
| Sells | PASS | claim, accept, order, mail, call list, price list (1 PDF page), CSV. Mark as paid and Stripe webhook NOT RUN |
| Settles (count evening) | FAIL | H3. Second look 450 mails, first places asked, nobody mailed twice |
| Finishes, standings, publishes | PASS | 74-finished.png, 75-published.png, public winners and count pages, winners/print/votes/orders downloads |
| Sells packages to winners | NOT RUN | the offer was created on the published ballot; no winner bought it |
| Pays | NOT RUN | paid plans not on sale; billing page loads |
| Runs it again | PASS | "Prepare 2027" made a draft with last year's first places. See L6 |
| Leaves: delete the account | PASS | type the name to confirm; lands on "New account" |
| Leaves: cancel a plan, win-back mails | NOT RUN | no Paddle account; no plan to cancel |
| Reader: opens the ballot | PASS | 30-ballot-pixel.png, 41-ballot-360.png |
| Reader: picks, survives reload | PASS | r1.js |
| Reader: gets a code | PASS | empty, broken and throwaway address refused. Phone autofill NOT RUN |
| Reader: types the code | PASS | wrong code, 6 wrong codes, new code, receipt |
| Reader: comes back, changes | PASS | r4.js, r6.js; second device with +tag joined to the same voter; shared device not remembered. Daily re-vote NOT RUN |
| Reader: asks about the vote | PASS | real receipt, unknown receipt, record mark |
| Reader: "Did you vote?" | PASS | 73-didyouvote.png; second visit says "You answered already" |
| Reader: embed | PASS | e3.js with a 412 px window: vote, receipt, remembered after reload. See "Not tested" |
| Reader: keyboard only, 200% width | PASS | k1.js: whole vote by keyboard; no sideways scroll at 640 px |
| Shop: finds, confirms, accepted | PASS | 50, 51, 52, 57 screenshots |
| Shop: orders | PASS | 59-order.png. Payment link NOT RUN |
| Shop: wins, badge | PASS | 63-badge.png; badge file returns 200 |
| Owner desk | PASS | 6 pages, 404 for others, ready link made, taken over, deleted |
| Seller colleague | PASS | invited, accepted; other ballot pages send the seller to Selling; voter, nominee, mail and vote downloads refused |

## Findings

### High

**H1. Pasting a list loses names without saying so.** (09-preview.png; 99-paste-mixedtab.png, 99-paste-longname.png, 99-paste-llc.png)
Steps: new ballot, "Last year's list", paste, "Read it", "Use this list", save.
- A: paste `Best Coffee Shop / Winner: Bean Co / (blank) / SERVICES / Best Plumber<tab>Smith & Sons<tab>Roto-Rooter<tab>A1 Drain / Best Dentist<tab>Dr. Amy Chen<tab>Family Dental`. Saw: the whole Plumber line is gone, "SERVICES" became a name, "Best Dentist ..." became a heading. 2 categories where 4 were pasted.
- B: a finalist with a very long name ("The Extraordinarily Long Named Coffee Roasting Company and Community Gathering Place of Greater Zanesfield") is not in the preview and not saved.
- C: "Winner: Joe's Pizza / Finalists: Joe's Pizza LLC, Tony's". The preview shows both. After saving only "Joe's Pizza LLC" is on the ballot: the winner's own spelling is the one dropped.
Expected: every line kept, or listed as "not read" or "joined", before anything is saved.

**H2. Common plain-text layouts are not read.** (99-paste-tabsonly.png, 99-paste-bullets.png, 99-paste-dashlines.png)
- `Best Pizza<tab>Joe's Pizza<tab>Tony's` lines only: "We could not find categories". With other text around them, or with a header row, each whole line becomes a category with no names ("4 categories and no names").
- `• Best Pizza / • Winner – Joe's Pizza`: "We could not find categories".
- `1. Pizza - Joe's Pizza` (four such lines): "We could not find categories".
- In a mixed list, "• Best Bakery" and "1. Best Burger" were swallowed as names of the category above, and the title and "Subscribe today!" became entries.
`Pizza: Joe's Pizza`, Winner/Finalists blocks and a rich HTML paste did work. Also: the preview cannot be edited (AC: "fix, merge, delete"); it only says to fix lines later.

**H3. The count can be finished minutes after voters were asked, with no warning, and the public page then reports near-zero answers as a result.** (72-after-asks.png, 76-count-public.png)
Steps: demo "Best Holiday Shopping", "Ask for a second look", "Ask the voters of every first place" (1,321 mails in all), then at once "Finish the count", publish.
Saw: the dialog says only "11 held voters will not be counted, 1 rise stays undecided." The public count page says "1 of 3,051 for the first places said yes (under 0.1%)" and "0 of 225 behind the rise, 1 of 225 others. The votes stayed." It can never be undone.
Expected: the dialog says that answers are still coming until a date, and the public page says the count was finished before people had time to answer. As it stands it reads like proof that the winners are fake.

### Medium

- **M1. Pictures fail for names with an emoji.** (curl) `/api/picture/...?shape=wide` for the paper "... 📰", and the picture of "Grounds for Celebration ☕", drop the connection (no status). The same route works for plain names. Likely the picture maker tries to download the emoji; this machine may block that, so check on the real host. Either way there is no fallback, and it is the share image of the whole ballot.
- **M2. /app/settings/data is 528 px wide on a 390 px phone** (demo account). (99-data-overflow.png)
- **M3. The newsletter note on the Share page promises too much.** "Repeated and bought votes fall out." The website says a patient seller gets past every check (0% stopped). An editor will print this sentence.
- **M4. The practice run does not show the editor's own names.** The names I pasted became "Example A" to "Example D", and no screen says why. (18-practice-public.png)
- **M5. Likely matches with advertisers are not asked.** Stored "The Brick Oven Restaurant" and "Amy Chen Dentistry" against "The Brick Oven" and "Dr. Amy Chen, DDS": no question, and no list of what did match, so nobody can tell. (s13.js)
- **M6. Two pages disagree on when to sell.** /sell: bigger entry, category and ballot sponsor "Until voting closes". /guides/what-to-sell: "Before voting opens", "Before nominations", "Before anything".
- **M7. Terms, privacy, data agreement and About still say "Name of the operator, to be added" and "Draft".** Known to the owner or not, a sceptical editor stops here. Must be filled before launch.
- **M8. Billing is not connected**, so upgrade, pay, cancel and refund could not be walked at all. Launch blocker for money, not a code fault seen.

### Low

- L1. The "page does not exist" page shown to readers and shops says "the publisher has not opened this ballot yet" and offers "Your ballots".
- L2. Business page "Website" refuses "dairylane.example"; it wants https://.
- L3. Orders read "Bigger entry for Wren's Flowers" for seeded orders but "Bigger entry for Ice Cream" for a new one.
- L4. First-places summary reads "in 0 their voters answered as often as everybody else, in 0 far less often, and in 24 there are too few answers".
- L5. /sample/count and /sample/bad-year: "Who voted in several categories is in here several times" is not natural English. Record line: "21 voters got a mail, half of them from other names".
- L6. "Prepare 2027" made a second ballot with exactly the same title ("Best Holiday Shopping"), so the list shows two alike.
- L7. The publish dialog says "Voting opens on December 23" when that moment is already past. (22-public-dialog.png)
- L8. The home page says "Free up to 250 voters a year", pricing and billing also say voting stops at 1,000 and winners go up free to 1,000 for now. Correct when read closely, confusing at first.

## Not tested (not counted as passed)

Real payment, cancel, refund, plan mails and win-back; Stripe link and webhook; daily re-voting; voters_25, 80%/100% limit mails and the 1,000 stop; voting in a poll (the free limit refused to open one); paper votes; report "something wrong" on a nominee; unsubscribe with a good link; password reset with a good link; scheduled mails; real Word or Excel clipboard; real phones and Safari; the embed with third-party cookies blocked. Phone emulation of the embed (isMobile) laid the frame out 151 px wide on a cross-site host page; a plain 412 px window was correct, so this looks like a headless artefact, but check the embed once on a real phone. https://localhost:3411 did not have the ballots made on port 3410, so the embed was tested with the demo ballot.

## What is good

The reader's vote is clear, fast, keyboard friendly and honest about shared devices, receipts and changes.
The sealed standings held everywhere I looked, including the seller account and the downloads.
The website explains its own limits plainly; no dead links, no console errors on normal pages.
Setup to a practice count takes a few clicks, and the prepared-ballot link carries everything over.
