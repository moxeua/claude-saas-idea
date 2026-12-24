# Feasibility tests, results (2026-12-23 and 24)

The rules were written first: [spike-rubric.md](../spike-rubric.md).

## Test 1: last year's winners become this year's ballot. NOT PASSED: 73% on the last set, 66% over all unseen sets, bar 80%

Code: `src/import/`, run by `scripts/try-import.ts` in GitHub Actions on live pages. Pages come from web searches
(`scripts/winners-pages.ts`). Verdicts by eye from the printed ballots. After each set the reader was mended and then met pages it
had never seen, so only first meetings count.

| Set | Pages tried | Blocked the robot or error | No list in the text | Scored | Usable first time | Of all pages tried | Run |
|---|---|---|---|---|---|---|---|
| 1, tuning | 8 | 1 | 0 | 7 | (tuned on these: 7) | | 51457430782 |
| 2 | 14 | 0 | 2 | 12 | 8 (67%) | 57% | 51457674657 |
| 3 | 16 | 3 | 1 | 12 | 6 (50%) | 38% | 51458311003 |
| 4 | 17 | 3 | 5 | 9 | 7 (78%) | 41% | 51458857314 |
| 5 | 24 | 5 | 10 | 9 | 7 (78%) | 29% | 51511398198 |
| 6 | 28 | 4 | 19 | 5 | 2 (40%) | 7% | 51512312819 and, for the part that hung, 51513218728 |
| 7 | 28 | 9 | 8 | 11 | **8 (73%)** | 29% | 51513218728 |
| 2 to 7 together | 127 | 24 | 45 | 58 | 38 (66%) | 30% | |

Set 7 was judged by a fresh reviewer who saw only the rules and the printouts. Two of its verdicts are close calls. Reno News & Review is a page of thanks from ten winners;
counted as a page without a list, the share is 8 of 10. The Trussville Tribune marks the winner in the middle of an alphabetical list, and our ballot has the names but not who won; counted as a miss, it is 7 of 11.
So the share lies between 64% and 80%, and the bar counts as not passed.

What the sets 5 to 7 taught the reader: categories that end in a colon, names above their category, "(Winner)" and "– Readers’ Choice" after the name, a whole category on one line, a bar inside a business name.
One was a plain mistake: a name of two letters ("DJ E-V") counted as an endless likeness to a category and spoiled its whole page. Valley Record, 360 West, Orlando Weekly, La Mesa and Squamish came out usable when they were read again; that is a repair, not a first meeting.

Still wrong: New Hampshire Magazine (four lines for each entry: section, category with region, name, town), Fort Worth Weekly (some winners inside an article), and pages without any list, where the reader now and then makes three to ten junk categories out of the menu instead of saying that it found nothing.

Of the ten pages in sets 2 and 3 that failed at first, seven came out usable once the reader was mended, one never will (SRQ Magazine writes its
winners into jokes), and two were mended last and not opened again (FFXnow, Idaho Mountain Express). So the reader can learn; that does not say it will manage the next page.

What it means for the product:
- About one page in three needs a person's help. The import therefore always ends in a preview where a person can fix, merge and delete, and can
  point at one category name when the reading went wrong ("this is what a category looks like here").
- Of 127 unseen pages, 69 had no readable list or refused the robot. A ready-made set of categories is therefore the main door, and pasting is a shortcut.

## Test 2: bought and faked votes. Checks PASSED against careless cheats; NOT PASSED against a flawless one. Simulation only

Code: `src/integrity/`, `scripts/simulate.ts`. **The voters are invented**, and the person who wrote the checks also wrote the cheats. This proves the logic does what
it is meant to do, not that it stops real cheats. The rules were set while looking at seeds 1000 to 1099; the table is from 216 other contests (seeds 21000 to 23071), 610,246 honest votes.

The first version of this test had six cheats and passed every bar. An independent reviewer removed the slips from the most careful one (foreign clock, addresses in other states, numbered names) and got
**0% caught**. That seller is now the seventh cheat, and a second line of defence was added that does not need a slip: rises and second looks.

| Cheat | Caught by the checks | Bar | Would win if nobody checked | Right winner after the checks, held votes kept / struck | Right winner after a second look |
|---|---|---|---|---|---|
| Script | 100% | 95% | 27 of 27 | 27 / 27 | 27 |
| Throwaway mail | 97.6% | 95% | 27 of 27 | 27 / 27 | 27 |
| One Gmail forty ways | 97.3% | 95% | 27 of 27 | 27 / 27 | 27 |
| Shop tablet | 98.4% | 95% | 27 of 27 | 27 / 27 | 27 |
| Click farm abroad behind local addresses | 98.3% | 90% | 27 of 27 | 27 / 27 | 27 |
| Careful seller who slips | 62.2% | 60% | 27 of 27 | 24 / 27 | 27 |
| **Flawless seller** | **0%** | none set | 27 of 27 | **1 / 1** | 27, see below |

| Honest votes | Bar | Result |
|---|---|---|
| Set aside | at most 1% | 0.2%, worst contest 0.7% (nearly all made-up voters with throwaway mail, who in the product are refused at the door) |
| Held for a check | at most 3% | 0.1% |
| A hotel that writes to last summer's guests, 45% of them from other states | | 1.7% to 2.3% of its votes held or set aside |

**The second look.** The rise finder pointed at the flawless seller's order in 27 of 27 contests. It also pointed at 5 to 6 honest rises per contest (a shop that mailed its customers looks the same), so a rise never moves a vote. It offers
to ask those voters, and as many others from the same category, to confirm once more, and compares the two sides. The result depends on a number **nobody has measured**: how many bought mailboxes answer.

| Bought mailboxes that answer (guess) | Right winner, flawless seller, ten other contests (seeds 31000 to 31079), honest voters answering at 40% (guess) |
|---|---|
| 5% | 10 of 10 |
| 10% | 9 of 10 |
| 20% | 7 of 10 |
| 30% | 0 of 10 |

**The bar "rightful winner first in 95% of contests" is NOT PASSED by the checks alone:** over all seven cheats it is 160 of 189 (85%) with held votes kept and 163 of 189 (86%) with held votes struck. It passes (189 of 189) only with a second look and
a seller whose mailboxes hardly answer.

So a seller who keeps the mailboxes and answers a second mail days later still wins. The product must say that no online vote is proof against this, and must never say "fraud-proof".
