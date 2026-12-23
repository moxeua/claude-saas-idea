# Feasibility spike: result

Rubric written first: `factory/spike-rubric.md`. Run: GitHub Actions run 51450355462, 2026-12-23, 24 real sites, 3 visits
each from a data-centre address. Ad and analytics hits were stopped before leaving the browser. No form was sent and no
order was placed.

| Check | Sites | Share | Bar | Result |
|---|---|---|---|---|
| A. Reads the site | 21 of 24 | 88% | 80% | PASS |
| B. Reads the Tag Manager file | 13 of 17 | 76% | 90% | **FAIL** |
| C. Sees "add to cart" | 5 of 5 | 100% | 70% | PASS, small sample |
| D. Same answer in all 3 visits | 19 of 21 | 90% | 90% | PASS, at the bar |

**A.** The three misses: bombas.com answered 429, aspendental.com 403, and chubbiesshorts.com loaded but showed no
known tag. The first two are bot protection: a customer would have to allow our address.

**B.** On two of the four misses the same file was read correctly in another response of the same visit, and one of the
other two reads correctly when fetched directly (checked by hand: GTM-TR9DFPS, version 405). Cause: the spike kept
every answer the browser got for that address, including empty ones. Fix: fetch the file once, directly. **To be re-run
with the real engine**; until then B counts as failed.

**C.** The button could be pressed on only 5 of 12 stores. The other 7 were blocked by pop-ups or unusual buttons. When
it was pressed, the add-to-cart hits were seen every time. The product needs a better way to press buttons, and the
customer must be able to point at the right one.

**D.** Two sites differed: gymshark.com (TikTok seen twice out of three) and brooklinen.com (Pinterest twice out of
three). Both load late. The spike waited a fixed time; the engine must wait for the page to go quiet and check again
before it says something is missing.

## Found on the way

Two of the 21 readable sites send data to what look like placeholder Google Analytics IDs left in the code
(`G-00000000`, `G-1234MP4321`). Real companies do have this problem without knowing it (inference: we did not ask them).
