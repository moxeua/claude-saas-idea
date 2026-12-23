# Feasibility tests, results (2026-12-24)

The rules were written first: [spike-rubric.md](../spike-rubric.md).

## Test 1: last year's winners become this year's ballot. NOT PASSED: 78%, bar 80%

Code: `src/import/`, run by `scripts/try-import.ts` in GitHub Actions on live pages. Pages come from web searches
(`scripts/winners-pages.ts`). Verdicts by eye from the printed ballots. After each set the reader was mended and then met pages it
had never seen, so only first meetings count.

| Set | Pages | No list or blocked | Scored | Usable first time | Run |
|---|---|---|---|---|---|
| 2 | 14 | 2 | 12 | 8 (67%) | 51457674657 |
| 3 | 16 | 4 | 12 | 6 (50%) | 51458311003 |
| 4 | 17 | 8 | 9 | **7 (78%)** | 51458857314 |

Of the ten pages in sets 2 and 3 that failed at first, seven came out usable once the reader was mended, one never will (SRQ Magazine writes its
winners into jokes), and two were mended last and not opened again (FFXnow, Idaho Mountain Express). So the reader can learn; that does not say it will manage the next page.

What it means for the product:
- About one page in four needs a person's help. The import therefore always ends in a preview where a person can fix, merge and delete, and can
  point at one category name when the reading went wrong ("this is what a category looks like here").
- One page in four holds no list in its text at all (picture, PDF, flip book, wall). A pasted spreadsheet and a ready-made set of
  categories must be equal ways in. The first session must not depend on this import.

## Test 2: bought and faked votes. PASSED, in a simulation

Code: `src/integrity/judge.ts`, `scripts/simulate.ts`. The rule weights were set while looking at seeds 1000 to 1069. The result below is from
200 other contests (seeds 5000 to 5099 and 6000 to 6099): 565,061 honest votes and 40,750 false ones. **The voters are invented.** The person who wrote
the checks also wrote the cheats, so this proves the logic works as meant, not that it stops every real cheat.

| | Bar | Result |
|---|---|---|
| Honest votes set aside | at most 1% | 0.2% (nearly all of them made-up voters using throwaway mail) |
| Honest votes sent for a check | at most 3% | 0.1% |
| Script, throwaway mail, one Gmail forty ways, shop tablet: caught | at least 95% each | 100%, 97%, 97%, 98% |
| Click farm abroad behind local addresses | at least 90% | 99% |
| Careful seller with real mailboxes, spread over five days | at least 60% | 76% |
| Rightful winner first after checking | at least 95% | 171 of 172 cheated contests (99%); with nobody checking the cheat would have won all 172 |

A seller with real mailboxes, local connections, a local clock and patience gets about a quarter of the votes through. The product must say so
and must not promise "fraud-proof".
