# S1 Discovery: a watcher for ad conversion tracking

Labels: **verified** = read on the vendor's own page; **directory** = read on G2, Capterra or similar; **vendor** = a
seller's own claim; **estimate** = third-party estimate; **inference** = our reasoning. Pages read 2026-12-23.

## The idea in one story

A shop spends $5,000 a month on Google and Facebook ads. A small piece of code on the "order complete" page tells
Google "this ad made a sale". A developer changes the page and the code stops. The ads keep spending, Google no longer
knows which ads work, and nobody notices until the monthly report. The product visits the site every day like a real
customer, sees which of these codes still report, and sends an alert the same day saying what stopped and what changed.

Buyer: agencies that run ads for many clients. The mistake lands on them, and one person looks after about 35 accounts.

## Owner's filters

| Filter | Answer |
|---|---|
| An AI assistant cannot easily do it | It is a machine that has to be there every day: a real browser opening 25 sites on schedule, remembering what each one did yesterday, and staying quiet when nothing is wrong. A chat answer does not do that. An AI agent with a browser could imitate one check on one site; it is slower and dearer per check and gives a different answer each time (inference) |
| People already pay | Eight tools with public prices from $49 to $7,500 a month, below |
| Not saturated | No tool dominates small agencies. The best-known one jumps from $99 (5 sites) to $769 (20 sites). Several cheap newcomers exist and none shows traction yet, below |
| Related to marketing | It protects ad spend |

## Who already gets paid for this

| Tool | Price | Built for | Note |
|---|---|---|---|
| Trackingplan | €89 (5 sites), €699 (20 sites), from €2,000 a month ([verified](https://trackingplan.com/pricing)) | Mid-size and large companies | 4.9 from 15 reviews; only 2 from companies of 50 or fewer. Complaints: unclear alert severity (3), overwhelming (3), confusing interface (3) ([directory](https://www.g2.com/products/trackingplan/reviews)). Needs code on every client site. About 15 staff (estimate, Latka) |
| ObservePoint | From $2,500 a year for journeys ([rival's page](https://analyticsproof.com/blog/observepoint-alternatives)), from $598 a month ([agency's page](https://www.webtonic.io/blog/best-ga4-implementation-tools)) | Large companies | 4.6 from 92 reviews, 55 of them from companies over 1,000 staff; learning curve (8), hard to navigate (5) ([directory](https://www.g2.com/products/observepoint/reviews)) |
| DataTrue | $1,333 to $7,500 a month, billed yearly ([rival's page](https://analyticsproof.com/blog/observepoint-alternatives)) | Large companies | |
| Code Cube | €150, €350, €600 a month ([directory](https://www.g2.com/products/code-cube-io/reviews)); €300 and €600 on a rival's page | Tag Manager teams | 5 reviews |
| Monita | $499 a month ([rival's page](https://analyticsproof.com/blog/observepoint-alternatives)) | Mid-size teams | |
| MetricsWatch | From $79 a month for 3 alerts ([verified](https://metricswatch.com)) | Agencies | In business since 2016. Watches numbers in GA4, not the site |
| CheckView | $35, $70, $110 a month, unlimited sites ([directory](https://www.capterra.com/p/10033309/CheckView/)) | WordPress agencies | Tests forms and checkouts, not ad tags |
| Taglert | $49 (5 accounts), $99 (unlimited) a month ([directory](https://www.saasworthy.com/product/taglert/pricing)) | Agencies | Reads ad accounts through Google's and Meta's interfaces |
| AssertionHub | €49, €179 a month, credits ([rival's page](https://analyticsproof.com/blog/observepoint-alternatives)) | Freelancers, agencies | Launched 2025, 2 votes on [Product Hunt](https://www.producthunt.com/products/assertion-hub) |
| AnalyticsProof | €49, €149 a month; agencies from €49 **per website** ([verified](https://analyticsproof.com/blog/observepoint-alternatives)) | Teams with a test site | Synthetic checks |
| StillFiring | $29 a month ([verified](https://apps.shopify.com/stillfiring)) | Shopify stores | Launched 2026-08-21, no reviews yet |
| Google Tag Diagnostics | Free ([verified](https://support.google.com/google-ads/answer/14681508?hl=en)) | Everyone | Google's tags only; "Urgent" after 48 hours unseen; one account at a time |

What 25 client sites cost today: Trackingplan Enterprise from €2,000 a month; AnalyticsProof about €1,225 (25 × €49);
Taglert $99 but only for ad accounts the agency can connect, and only after the numbers drop.

## Demand

- Upwork, 17 to 23 December 2026: at least 7 different clients posted jobs with "conversion tracking" in the title
  (first page of results only). One runs about 30 shops and wants a long-term specialist; one asks for someone to "make
  sure everything is set up correctly, then keep it running that way" (read through the Upwork connector).
- 53% of 1,306 PPC professionals say measurement is less accurate than two years ago (State of PPC 2026, quoted by
  [Swydo](https://www.swydo.com/blog/ppc-agency-challenges/)).
- One account manager handles 35 clients on average (75+ US agencies and teams,
  [PPC Land](https://ppc.land/agencies-target-83-increase-in-client-capacity-as-automation-reshapes-adops-workflows/)).
- A known PPC expert describes losing a client's tracking after missed warning emails, then cutting his own invoice
  ([Search Engine Land](https://searchengineland.com/nils-rooijmans-speaks-on-when-ignoring-google-emails-can-cost-you-465739)).
- "GTM version conflicts typically go unnoticed for 30+ days" (an agency's own claim,
  [Choice OMG](https://choice.marketing/blog/conversion-tracking-breaks/)).

## Why now

Google is turning every Google tag into a Tag Manager container. Sites with an "unsupported" install get the change in
**January 2027** and "may experience unexpected changes to their tag behavior"
([PPC Land](https://ppc.land/unsupported-google-tag-installs-get-the-tag-manager-upgrade-in-january-2027/),
[Hell Yeah AI](https://www.hellyeahai.com/blog/google-tag-manager-container-upgrade)). Whether a site is affected can be
read from its page source, so a free checker for it is a natural first contact with agencies.

## The opening

**Tracking checks for agencies with 10 to 75 client sites, at one flat price, with nothing to install and no account
access.** The leader needs code on each client's site, jumps from €89 to €699 at the sixth site, and small teams call it
overwhelming. The cheap newcomers either watch ad-account numbers after they fall, or charge per site.

What ours does that those do not do together:
1. Works from the outside. The agency pastes a client's address; no code, no logins, no client approval.
2. Test visits do not dirty the client's reports: hits are read, then stopped before they reach Google or Meta.
3. Says what changed. The published Tag Manager file is public, so the alert can name the tag that was removed or paused.
4. A short receipt per check that the agency can show the client.

## Other marketing ideas compared (author's judgement, saas-idea weights)

| Idea | Score | Why it lost |
|---|---|---|
| **Conversion tracking watcher** | **82** | – |
| Who is advertising on your brand name | 74 | Best proven economics: BrandVerity made about $6M a year in 2018 with 400 customers ([interview summary](https://first-mrr.com/study/brand-verity)), rivals from $49 to $1,500+. But it needs Google result pages collected against Google's terms, which the owner forbids; Google dropped its case against SerpApi on 2026-12-17 and kept the right to sue again ([SEL](https://searchengineland.com/google-drops-lawsuit-against-serpapi-504645)) |
| PR coverage reports | 70 | CoverageBook charges $99 to $599 with about 15 staff; paywalls and reach figures need paid data |
| Live images and timers in email | 66 | Sendtric is free to 10,000 views and $8.25 after; email platforms build timers in |
| "Add to calendar" and calendar subscriptions | 66 | AddEvent $29 to $99; a chatbot makes a basic calendar link |
| Competitor email tracking | 63 | $29 to $99, but Gmail plus an AI assistant gets close |
| Email previews after Litmus went from about $199 to $500 | 58 | Needs real Outlook and Apple devices |
| Click fraud blocking | 58 | Needs Google Ads interface access; crowded |

## Dependencies

| Need | Access | Cost | Risk |
|---|---|---|---|
| Client's public website | Open; the customer asks for the visit | None | Bot walls: tell the customer, offer a fixed address and header to allow |
| Published Tag Manager file | Public, downloaded by every visitor | None | Google could change its format: read defensively, nightly check |
| Formats of the hits each vendor sends | Visible in any browser | None | They change: unknown hits are logged, nightly check on real sites |
| Browser on a server | Chromium, open source | A server at about $20 to $40 a month (estimate) | – |

No partner approval, no paid data, no AI cost.

## Size and money

At an average of $99 a month: 36 customers make $3.5K a month and 102 make $10K. Clutch alone lists hundreds of pages of
PPC agencies, so 102 is a small share (inference; the exact count was not readable).

## Spike result

24 real sites, 3 visits each: 21 of 24 could be read (88%, bar 80%); 19 of those 21 gave the same answer every time
(90%, bar 90%); "add to cart" was seen by the ad platforms on all 5 stores where the button could be pressed, but the
button could be pressed on only 5 of 12. Reading the Tag Manager file failed its bar (76%, bar 90%) for a cause that is
understood and still has to be re-tested. Two of the 21 sites send data to what look like placeholder Google IDs. Details:
`factory/qa/spike.md`.

## Risks

1. **False alarms.** A watcher that cries wolf gets switched off. Two failed checks in a row, from a fresh browser,
   before an alert; each alert carries the evidence.
2. **Purchases cannot be tested end to end** without paying. The product must say so plainly, and cover it with the
   add-to-cart and checkout steps, the purchase tag read from Tag Manager, and an optional "a real sale just came in" ping.
3. **Cheap newcomers and free Google alerts.** The edge is agencies, no access needed, naming the change. If Google
   extends its free alerts to all of an agency's accounts and other platforms, the price falls.
4. **No customer has been asked yet.** Everything above is evidence that people pay others, not that they will pay us.

## Drop the idea if

- Fewer than 80% of real sites can be read, or repeated visits disagree on more than 10% of them.
- Google ships free, same-day, cross-client alerts that include other ad platforms.
