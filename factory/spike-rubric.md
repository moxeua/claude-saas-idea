# Feasibility tests, written before running (2026-12-23)

Candidate: software for "Best of" and readers' choice votes, for local publishers.

## Test 1: last year's winners become this year's ballot
Why it matters: it is the first session. A publisher pastes last year's winners page and has a ballot, instead of typing 150
categories.
Inputs: at least 12 real "Best of" / readers' choice winners pages from real local magazines and newspapers, found by
searching, not by how easy they look. A robot opens the page and takes the text blocks a person would copy.

| Verdict for a page | Meaning |
|---|---|
| usable | At least 80% of the page's categories came through with a right winner, and at most 10% of the rows are junk (menus, adverts, article text) |
| needs work | Categories come through, but more than 20% are missing or more than 10% are junk |
| fail | No sensible ballot |
| no list | The page has no list of winners in its text (a PDF, a picture, a flip book, a wall). Counted and shown, not scored |

Pass: at least 80% of the scored pages are usable. Verdicts are read by eye from the printed result.

## Test 2: bought and faked votes are caught, honest ones are not
Why it matters: vote sellers name these contests in their price lists.
Inputs: a made-up town (this is a simulation, not real voters) with awkward honest people: offices behind one address,
families on one tablet, a restaurant that emails its customers and gets 300 votes in an hour, relatives abroad, people on a
VPN. Six ways to cheat, taken from how vote sellers describe their service: a script with many addresses at one private
domain; throwaway mail services; one Gmail account written forty ways; staff voting again and again on the shop's tablet;
a click farm abroad behind local addresses; a careful seller: real mailboxes, separate local addresses, spread over days.

Pass, over 200 made-up contests:
- honest votes wrongly set aside: at most 1%; honest votes sent for a person to check: at most 3%;
- cheating votes set aside or sent for checking: at least 95% for the first four, at least 90% for the click farm, at least 60%
  for the careful seller;
- the rightful winner comes first in at least 95% of contests that somebody tried to cheat.
