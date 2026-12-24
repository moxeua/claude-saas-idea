# S7 outside view: why Fairest failed

Written 2026-12-24 as a post-mortem from six months after launch. The writer did not build the product. The author's files are treated as claims.
Likelihoods and scores are judgement, not measurement. "Tested" means run by the writer against this copy or its code.

**In one paragraph.** Almost nobody came, because nobody was asked and no plan to ask them was written down. Those who came saw an unnamed seller, an invented town and no paper that had ever used it.
The site sold an answer to a complaint, while the paper buys a way to sell ads. And the flagship example of "proof" shows an editor who threw out 371 voters and changed 12 places. When a loser finally read the proof closely, it had three holes.

## 1. The causes

### 1. Nobody came. Likelihood: 90%
- **Why I think so.** "None has been contacted" (`01-discovery.md:164`). "Nobody was interviewed" (`:103`). The path to 46 customers needs about 1,500 starts at 3%, "all rates are guesses" (`:174`). 1,500 starts is more than a quarter of the 5,400 US newspapers the same file counts.
- The two free channels are smaller than the files say. `02-product.md:246` answers with "22 search pages". The site has 8 guides, 4 tools and one comparison: 13 pages. No page of its own exists for VoterFly pricing, Second Street pricing, chambers, winner badges, nomination forms or athlete-of-the-week polls, all of them on the author's own list (`01-discovery.md:170`).
- The same line says the stop rule is "written in the launch plan". **There is no launch plan** in `factory/` or `docs/`.
- The letters promise "a ballot already made from that publisher's own published winners" (`01-discovery.md`, section 6). I found no way in the code to hand a finished ballot to a stranger: a list travels only inside one browser (`src/lib/bring.ts`), and people can be invited only as Editor or Seller, not as owner.
- The buying months are "unknown" (`:210`), yet the site's own guide lists votes in May to July. A paper that votes in summer probably picks its tool in the winter before, which is now.
- The one publisher account the author cites (Leader Publications) says how the trade buys: lunch with the vendor at a convention, demos, other papers' sales flyers. None of that is available to a stranger without a budget.
- **Answered by the author?** No. "The honest weak point" is an admission.
- **Change now.** (a) Write the launch plan: one row per name with owner, contact page, last ballot's opening month, tool, and the public sentence in which they defended themselves. Order it by the next opening month. (b) Build the hand-over: a private link that opens a draft and becomes the account of whoever confirms their address. (c) Write the missing pages, first "What VoterFly and Second Street cost". (d) Correct "22" to 13 in the files.

### 2. It was sold to the editor and bought, or not, by the ad side. Likelihood: 75%
- **Why.** The author's own first risk: "Publishers buy to sell adverts, not to answer critics" (`01-discovery.md:205`). The home page reaches money on the fifth screen (1366 by 800), with three paragraphs and a slider.
- The ad seller gets the least. In the desk, *Shops* lists only businesses that have already asked for a page. The draft says "Shops can ask for their page once the ballot is public." So before voting there is no call list, no phone field (export columns: Shop, Contact, Email, State, Categories, Views, Clicks, Bought) and no nominee list for the Seller role.
- Winner and finalist packages, the dearest item in the evidence ($249 to $2,999), are promised in `02-product.md:152` ("package") and are not in the product. *Selling* offers three things: bigger entry, category sponsor, ballot sponsor.
- Sealed standings take away the seller's best line ("you are close"). The site presents this only as a virtue. A sales manager will see it as a loss.
- On Free, one person has an account, so the seller cannot even look.
- **Answered?** Half. "Selling included at the price of its middle plan" is a price answer to a sales question.
- **Change now.** (a) Give the Seller role the list of finalists by category with state (told, claimed, bought) and an editable phone and note field. (b) Add "winner package" as a fourth offer, sold after the count. (c) A printable rate sheet and a call script from the paper's own prices. (d) A second page for the ad manager, and "Sell it" in the top menu. (e) Say out loud what sealed standings cost the seller and what to say instead.

### 3. No paper to point to, and nobody's name on the door. Likelihood: 70%
- **Why.** Every example is invented and says so. Terms, privacy and data agreement open with "Draft ... Until then the service is a preview" and "Name of the operator, to be added". Support is a form without a name, a place or an answering time. There is no "about" page, and naming the operator in the settings fills only the legal pages (`src/components/site/operator.tsx`).
- This would hurt any product. It is fatal for this one, because the method page says: "What it does not protect against: us." Us who?
- A paper in Ohio will find out that the seller is one person in Israel. If it finds out by itself, it is a discovery. If the site says it, it is a fact.
- **Answered?** No. Section 11 offers "the first three publishers get a free year for the right to name them (owner's decision)". The site does not mention it.
- **Change now.** (a) "Who runs this": name, photo, country, why, how to reach you, what happens to a running ballot if you fall ill. Link it from the sentence about "us". (b) Put the offer to the first papers on the home and pricing pages, with its condition. (c) Until there is a customer, replace "for local papers" confidence with one line: "New. No paper has run a vote on it yet. Yours would be the first, and here is what you get for that."

### 4. The count page made the publisher look worse. Likelihood: 65%
- **Why.** Read `/sample/count` as the shop owner who lost: a fifth of the voters thrown out; for 371 of the 515 who did not count (72%) the printed reason is "Decided by the publisher, see below"; "That changed 12 places"; a quarter of the winners advertise. That is not the answer to "it is rigged". It is the exhibit.
- The home page leads with it: "374 voters were decided by the editor and not by the checks. That changed 12 places."
- The free alternative is better copy. Missouri Magazine says fewer than 3% of its winners advertise. Fairest's model answer says 25%.
- Doing nothing is quiet; using Fairest and holding back is loud: "The publisher chose not to show how many winners advertise with them." Paste no list and the public page says that too. "Yes" is the default.
- **Answered?** Not convincingly. `02-product.md:247` says the rest "has no embarrassing side". The author's own sample disproves it.
- **Change now.** (a) Make the main sample an ordinary year: few set aside, staff changed 0 or 1 place, one honest rise left alone. Keep the present town as a second sample, "A bad year". (b) Say in how many categories a place changed, with the reason beside it, not a bare "12 places". (c) Ask for the advertiser choice as a question with a preview of the public sentence, without a default. (d) Tell the publisher before voting opens what the line would say if last year's winners won again.

### 5. The money does not work even with customers. Likelihood: 60%
- **Why.** "Average revenue per customer, everybody yearly ... (a guess, no data)" is $77 a month (`01-discovery.md:196`). The pricing page then teaches customers not to buy yearly: "If you only want the vote itself, pay by the month and cancel after the winners are out."
- Three months of Town cost $177, not $468. A paper with under 1,000 voters that sells nothing can stay on Free and pay once, $59, on the evening it publishes.
- At $177 a year, $3,500 a month needs 237 customers, not 46. At the author's 3% that is 7,900 sign-ups, more than all 5,400 newspapers and 900 local news sites in the file.
- The trade shrinks by about 3% a year and votes once a year. The repeat purchase cannot be observed inside the first six months.
- Weekly polls, the reason to stay, eat the same limit. A poll with 200 voters every week uses up Town's 10,000.
- **Answered?** No. "Yearly is the normal price" is a wish; the page beside it argues against it.
- **Change now** (pricing is the owner's decision). Offer what is really bought: one price for one ballot, from nominations to winners, and a lower one for the next year if paid within a month of the winners. Do not count polls towards the limit. Redo the table in section 9 with monthly buyers in it.

### 6. The proof broke the first time somebody tested it. Likelihood: 45%, and it ends the brand when it happens
Three holes, all found by reading or running the code.
1. **A slow purchase is invisible.** The site says "a bought win needs a sudden rise". The simulated "patient" seller delivers everything within five days of a 21-day vote (`scripts/simulate.ts:86`). I changed only the timing and ran the same towns and the same checks, 180 ballots each:

   | Bought votes arrive | Bought winner still first after the checks | Its rise is shown |
   |---|---|---|
   | within 5 days (the author's test) | 180 of 180 | 179 of 180 |
   | evenly over the 21 days | 180 of 180 | **32 of 180** |
   | at the times when honest readers vote | 180 of 180 | **13 of 180** |

   The public page then lists the rises of honest shops and stays silent about the bought one, or prints "No name won its place through a sudden rise."
2. **The editor can wipe out a rise at once.** `settleRise` in `src/server/services/count.ts` asks only that the mail was sent, not that anyone had time to answer, nor that the answers differed. The button is there even when the desk says "They answered as often as everybody else. That is what real readers do." With the site's own guess that 40% of readers answer, that removes about 60% of an honest shop's voters, on all their categories. The public page gives neither answer rate. The desk shows category, place and exact hours of the rise; in a small town that names the shop that mailed its customers that morning.
3. **The advertiser line undercounts, in the publisher's favour.** Names are matched only if they are the same after tidying (`count.ts`, `money`). Tested: "Halloway's" and "Halloway's Bakery", "Joe's" and "Joe's Pizza", "Volta Home" and "Volta Home Electric LLC" do not match. The site's own guide warns that "the names on invoices are often company names" and says to match by hand. The product gives no hint of near misses, and the count cannot be corrected afterwards.
- **Answered?** For the seller, only against a purchase in a hurry. For the other two, not at all.
- **Change now.** (a) Add the slow seller to the simulation and its row to the method page. (b) Replace the sentences in section 2. (c) Refuse "set aside" until two days have passed and the answers are clearly fewer; print both rates on the count page. (d) Before voting opens, show near misses between advertisers and nominees and let the publisher confirm them; write "matched by name" on the count page. (e) Offer the anonymous list of all votes, which already exists as an export, on the count page itself.

### 7. The free plan locked the winners and there was no way to pay. Likelihood: 40% as the copy stands
- **Why.** Free covers 250 voters and stops at 1,000. Between the two, winners cannot be published (`src/server/services/ballots.ts`, `publishWinners`). Paid plans "are not on sale yet". A paper that starts tonight and gets 600 voters has a finished count, a print deadline and a locked button.
- The home page says only "Free up to 250 voters a year. No card, no call." The hold appears in a column about paid plans on `/pricing`: "On Town and City votes go on past the limit, and the winners go up when you are on the plan that fits."
- 250 voters is less than the paper has now on Google Forms, so the free plan produces no public count page worth showing. That starves the author's fourth channel.
- **Answered?** Partly: a plan can be granted by hand. The customer is not told.
- **Change now.** While nothing can be bought, publish winners for everyone up to 1,000 voters and say so. Later, never hold winners behind a payment close to print; hold next year's ballot instead. Write the 251 to 1,000 rule next to the number 250 everywhere.

### 8. The number of votes fell and the shops blamed the paper. Likelihood: 35%
- **Why.** A paper that moves from an open form to a six-digit code loses everyone who does not open the mail, then sets more aside. The publisher compares with last year's total in front of advertisers. The sample drops from 2,400 to 1,885.
- **Answered?** It is measured ("Good if 85% of the codes sent are used"), not answered. The owner learns it after the first ballot is spoiled.
- **Change now.** A line for the paper to print before voting opens ("This year every vote is confirmed, so the number will be smaller"), in *Share* and in the launch mail. Say on the home page that the total will probably fall and why that is worth it.

**On the author's own list (section 11).** Names 15 causes and is honest on most. Missing: the ad seller as the real buyer, the unnamed seller, slow purchases, wrong matches of advertisers, the free-plan lock, customers paying for three months from the first year.

## 2. Claims a sceptic would call untrue, unproved or overstated

| # | Page | Words | Verdict | Say instead |
|---|---|---|---|---|
| 1 | Home | "What helps is that a bought win needs a sudden rise, and we show you every rise that decides a place." | **Untrue.** Table in 1.6 | "A bought win in a hurry shows as a sudden rise. One spread over the whole vote may not show at all." |
| 2 | Guide, fake votes | "This is the only sign that a patient seller cannot avoid, because a win needs many votes in the time that is left." | **Untrue**, same reason | Drop "cannot avoid"; advise short votes |
| 3 | How the count works | "Then only the rise gives the order away: it showed in 28 of 28 such votes" | Misleading. It leaves out that every order was delivered in five days | Add the condition and the slow row |
| 4 | Home and How the count works | "A shop that had only asked its customers would have kept its votes." | **Untrue as a rule.** The editor may set them aside whatever the answers say | True only after fix 1.6 (c) |
| 5 | Footer of every page | "with a count anyone can check" | Overstated. Anyone can read totals and look up a mark. The votes themselves must be requested from the publisher, the person under suspicion | Publish the list, or write "that anyone can read" |
| 6 | Home, questions | "Can I see who is ahead while voting runs? No, and neither can we." Also the desk: "sealed for everybody, also for you and for us" | **Untrue.** Choices lie readable in the database (`src/server/db/schema.ts`, `picks`). Whoever runs it can add them up | "No screen shows it, not even ours." |
| 7 | Home | "nobody can rewrite the record later without the receipts giving it away. Not you, and not us." | Overstated: only if a voter kept the receipt and compares. It also clashes with "What it does not protect against: us" | "Voters who keep their receipt can notice" |
| 8 | Count page | "Nobody can take a line out or change it" | Overstated, same reason | "The publisher cannot ..." |
| 9 | Home | "515 of 2,400 voters did not count. Each has a reason, and the page lists them." | Overstated. For 371 the listed reason is "Decided by the publisher" | "Totals by reason" |
| 10 | Count page | "Each voter gets one verdict for the whole ballot, by the same checks" | Contradicted a few lines down: the publisher decided 374 | "by the same checks, and in 374 cases by the publisher" |
| 11 | Count page | "2,400 people confirmed a mailbox" | Untrue in its own sample: 506 of them are invented cheats | "2,400 mailboxes were confirmed" |
| 12 | Home | "Did last year's vote go fairly? ... The same checks run in your browser" | **Untrue.** The tool's own page: "An export says nothing about devices, clocks or places, so it shows less than a live check." And it cannot answer the question | "Some of the same checks" and "Look for odd votes in last year's file" |
| 13 | Compare | "The town is invented, the count is real." | Silly to an outsider: invented votes have no real count | "counted by the same program" |
| 14 | Home | "You keep $5,800" | Overstated. No plan price, card fees or sales work taken off, and 30 entries plus 8 sponsors is a good year. The site's own guide gets $2,000 from 80 categories | "Sales before costs", default 10 entries and 2 sponsors |
| 15 | Home | "Somebody always writes this letter" and "The real ones made papers publish pages of answers" | Unproved. "That people keep asking them is our inference" (`01-discovery.md:81`). Missouri has one answer in a list of questions, not pages | "Papers keep answering this in public" |
| 16 | Guide, only advertisers win | "Advertisers do win more often than chance in many towns" | No source, and it hands critics a quote against every customer | "may win more often" |
| 17 | Guide, announce the winners | "Mail the readers who voted. They want to know, and most of them open it." | No source. It also contradicts the privacy page ("We send voters nothing else"); only readers who ticked the box can be mailed | "Mail your newsletter readers" |
| 18 | Desk, Selling on Free | "A handful of bigger entries usually pays for the plan." | "Usually" with no customers | "Four entries at $120 pay for a year" |
| 19 | Compare | "From $39 a month, paid yearly" beside "Three plans of $19, $39 and $129 on G2" | Leaves out that G2 lists those by the month, where Fairest costs $59 | Add the monthly price of both |

Checked and fair: the VoterFly and Second Street rows I could check against their pages and G2 (prices, demo only, no free trial, undisclosed methods, own domain, more than a dozen campaign types); Harrisburg, The Pilot and Missouri say what the site reports.

## 3. Where the publisher is confused or lost

| Page | Words or thing | What happens |
|---|---|---|
| Home, first screen | "1,885 counted, 3 held, 512 set aside" | Three private words before anything is explained. Reads as "I lose a fifth of my voters" |
| Home and everywhere | "shops", also for dentists, plumbers and a teacher | American papers say businesses, nominees, advertisers. It sounds translated |
| Home | Money appears on the fifth screen; no link to Compare in the top menu | The VoterFly customer and the ad manager leave first |
| Pricing | "Paid plans are not on sale yet" above four buttons that all say "Start free" | Can I buy it or not? |
| Pricing | "Free stops at 1,000" under a table that says 250 | What happens at 251 is not said. The answer is: winners are locked |
| Pricing | "Voters a year" counted from January 1, polls included | A vote from December to January is split; polls eat the ballot's room |
| Sample | "Vote until October 19, 2026" | That date is over; the open ballot looks forgotten |
| How the count works | Fourteen checks, a table of seven cheats with "0 of 28" in it, twelve-character marks | Written for the critic. The publisher wants five lines and a link to this |
| Compare | No column for SurveyMonkey, which the home page names | One of the three likeliest visitors is not served |
| Terms, privacy, data agreement | "Name of the operator, to be added" | The careful reader stops here |
| Free check of an old ballot | Every column is shown with its own menu, 27 on the sample file. A plain Google Form has no connection and often no real address | Work first, thin result after. The sample report ends "No first place would change": no reason to buy |
| Desk, Rules | "One vote per category. Fairest, and easiest to explain." | Brand name or adjective? |
| Desk, Count | "Held voters", "Sudden rises", "second look", "Leave it", "Lock the count", then a button "Finish the count" | Five new terms on the night before print. Heading and button name the same act differently |
| Desk, Count | Sudden rise in "Burger", first place, 223 against 5, "Ask before you decide" | Asking takes days ("Most people answer within two days"). The page where the dates are set does not say to leave them before print |
| Desk, Names tab | "Names" for nominees | A seller looks for "Nominees" |
| Desk, Selling | "Do you use Stripe payment links? Then orders can switch themselves to paid: Papers, Stripe." | Unreadable without knowing the menu |
| Desk of the demo | "Page opened 0 ... Ballots confirmed 0" beside 1,034 voters; "0 views, 0 clicks" beside "Bought $350" | Invented data only, but any screenshot or live demo from it looks broken |

## 4. What a competitor's sales person says

| Who | Line | Does the site answer? |
|---|---|---|
| VoterFly | "Same $39. We have run votes with 21,000 votes and 500 nominees, on your own domain, readers sign in with Google. Here is my phone number. Ask them for one customer." | Half. Compare admits domain, sign-in and "We are new". Nothing on customers or a phone |
| VoterFly | "Theirs is $39 only if you pay the year. By the month it is $59, ours is $39 on G2." | No. Compare leaves it out |
| Any | "Their own page says a patient seller beats every check, 0 of 28. Would you send that to your advertisers?" | Honest, but no short answer. Needed: "So do theirs. Ask them for the number." |
| Any | "In their own sample the editor threw out 371 voters and changed 12 places." | No |
| Any | "They take your winners hostage until you upgrade." | No. The pricing page confirms it |
| Second Street, Revfluent | "Your reps need training, rate sheets and other papers' flyers. We bring them. They bring a form." | Weak. "Answers by email" against "Training and a large library of examples" |
| Optimum | "A third person signs our count before a notary. They write that they certify nobody." | Partly: "we do not certify anyone". It should say why numbers beat a signature |
| Google Forms, inside the paper | "It is free and nobody complained enough last year." | The site agrees: "Take Google Forms for a dozen categories, a few hundred voters and nothing for sale." True for many weeklies with four staff |
| Anyone | "Who are they?" | No |

## 5. Scores

**Would this publisher start a free ballot after five minutes on the site? 24 of 100.**
- Minus 30: nobody behind it. No name, no paper that used it, legal pages marked "Draft", plans not on sale.
- Minus 22: the showcase frightens. A fifth of the voters gone, 12 places changed by the editor, a quarter of winners advertise, and the money for the paper comes late and thin.
- The rest: the free plan is smaller than the vote the paper already runs, and most visits fall outside the weeks in which anyone chooses.

**Would they pay $468 a year after one ballot? 8 of 100.**
- Minus 45: the page itself offers the same thing for $177, or $59 on the last evening, and the next vote is a year away.
- Minus 25: the ad seller has seen nothing that sold more: no finalist list, no phone numbers, no winner packages.
- The rest: VoterFly at the same yearly price with a track record, and a total that fell against last year.

## 6. Do these first

1. Name the person and the place, and offer the first papers a deal in public.
2. Correct claims 1 to 7 and 12; add the slow seller to the published test.
3. Close the "set aside at once" hole and show near misses for advertisers.
4. A calm sample as the main one.
5. Lift the lock on winners while nothing can be bought.
6. Finalist list and winner package for the ad seller.
7. Write the launch plan with contact pages and ballot months, and the hand-over link. Then ask the owner for the yes to write to them. Until a publisher has answered, every number in the plan is a guess.

## 7. What was checked

| Check | Result | Evidence |
|---|---|---|
| All public pages opened and read, desktop; home, pricing, ballot, count on a phone size | PASS | 27 pages rendered, text and screenshots in `/tmp/critic` |
| Desk read as the demo owner: ballots, voters, count, rules, selling, shops, billing, people | PASS | Same folder, `desk_*` |
| "A bought win needs a sudden rise" | FAIL | `/tmp/critic/sim`, seeds 50000 to 50059 and 91000 to 91119, author's `town()`, `judge()`, `findRises()` with only the timing changed |
| Advertiser matching with ordinary business names | FAIL | `nameKey()` on eight pairs: 2 matched, 6 did not |
| "Set aside" needs an answer or a difference | FAIL | `settleRise()` checks only `askedAt`. Read, not clicked |
| 22 search pages; a launch plan | FAIL | Sitemap; search through `factory/` and `docs/` |
| Rivals' prices and claims | PASS | [VoterFly](https://voterfly.com/), [its text file](https://voterfly.com/llms.txt), [G2](https://g2.com/products/voterfly/pricing), [Second Street](https://uplandsoftware.com/secondstreet/), read as stored copies |
| Publishers quoted on the site | PASS | [Missouri](https://missourisbest.co/faqs), [Harrisburg](https://harrisburgmagazine.com/addressing-false-criticisms-of-simply-the-best-competition/), [The Pilot](https://bestofthepines.com/elementor-1322/), [Leader Publications' account](https://nna.org/i-thought-this-was-a-bit-wild-and-maybe-too-good-to-be-true-mdash-i-was-wrong) |
| Signing up, the practice run, casting a real vote, paying, role of the seller in the browser | NOT RUN | They write to the demo database; judged from pages and code |
| Optimum's certificate, Second Street's prices of entries, Las Vegas prices | NOT RUN | Taken from the author's files |
