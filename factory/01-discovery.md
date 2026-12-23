# S1 Discovery: tell the ad platforms which form fills became customers

Working name: **Wonhalf** (from the old line about half of advertising being wasted without knowing which half).
Read 2026-12-23. Labels: verified (seen in the product's own page or a public record), vendor (the seller says so),
self-reported (the founder says so), estimate, unknown. Conclusions are marked (inference).

## In one paragraph
A company advertises on Google and Facebook. A hundred people fill in its form; eight become customers, weeks later, in
the CRM. The ad platforms only ever hear about the hundred, so they go looking for more people like the ninety-two.
Wonhalf remembers which ad each form fill came from, waits until the CRM says "won", and tells each platform which click
became money. Then it shows a receipt for every deal: which click, which form, which deal, what was sent, and what each
platform answered. When a link in that chain breaks, it says so the same day.

## 1. Who already pays, and how much

| Product | Price for one site | Price for many client sites | Tells the ad platforms? | Size | Source |
|---|---|---|---|---|---|
| Attributer | $29 / $49 / $99 a month by leads (verified) | $199 for ten (rival's article) | No: it only writes the source into the CRM (inference from its pages) | ~$1M a year, one founder, no staff (self-reported); "several hundred customers" and $400K a year in June 2023 | [pricing](https://attributer.io/pricing), [2025 interview](https://www.starterstory.com/stories/attributer-7d21872d-bcc8-4468-8e1e-d9847e999180), [2023 interview](https://www.starterstory.com/stories/attributer-0a5ef6f5-a401-4077-a10b-ffc9f88b9c71) |
| WhatConverts | $30 to $160 a month (verified) | $500 to $1,250 | Yes, call-tracking first | 325 G2 reviews, 4.9 of 5 (verified) | [G2](https://www.g2.com/products/WhatConverts/reviews) |
| AnyTrack | $100 (1 site) | $300 for ten websites | Yes | "1,000+ brands" (vendor); Capterra 3.8 from 4 reviews | [prices](https://anytrack.io/solutions/lead-generation) |
| SourceLoop | $49 / $99 | $249 for three | Google, Meta | No reviews on Capterra | [prices](https://sourceloop.ai/pricing/) |
| GA Connector | $97 / $197 / $397 | unknown | Partly | 17 Capterra reviews, 4.8 | [comparison](https://sourceloop.ai/blog/attributer-io-alternatives/), [Capterra](https://www.capterra.com/p/166151/GAConnector/reviews/) |
| LeadsBridge | from $22, Pro $60 | $999 | Yes, a general connector | 56 Capterra reviews, 4.4 | Capterra |
| LeadJourney | from 249 euro | 399 euro | Yes | 5 Trustpilot reviews, 4.1 | [own article](https://leadjourney.io/blog/best-offline-conversion-tracking-software) |
| Ruler Analytics | from 299 pounds | custom | Yes | Established | rival comparison |
| Freelancers | $1,000 to $3,000 a job | | Yes, built by hand in Zapier, Make or n8n | several open jobs in the 7 days to 23 December 2026 | Upwork search |

The money is proven: at least eight paid products and a steady freelance market for the same job. The strongest proof for
a solo founder is Attributer: half the job, no outside money found, and a one-person company.

What is **not** proven: how many of these customers pay for the sending-back half rather than the reading half. WhatConverts
and AnyTrack sell both; Attributer sells only the first.

## 2. The pain, in customers' words

| Quote | Who and when | Theme |
|---|---|---|
| "'2 rows, 0 errors' doesn't mean the rows were attributed." | HubSpot + Google user, Oct 2026. Google's own free connector imported for two months and recorded zero conversions. "Google and HubSpot support have not identified a fix." No fix in the thread. [link](https://community.hubspot.com/t/google-ads-data-manager-imports-hubspot-lifecycle-events-successfully-but-conversions-not-recorded/161372) | Sent is not received |
| "it did not reflect in my Google Ads interface" | HubSpot user, Feb 2024. [link](https://community.hubspot.com/t/hubspot-offline-conversions-troubleshoot/101461) | Sent is not received |
| "It does not work. Anytrack fails to feed data back to Facebook" | AnyTrack review, Capterra | Sent is not received |
| "I cannot for the life of me find a way to do it" | A home-services advertiser, July 2026, wants paid invoices sent to Google, Bing and Meta, and asks what hiring someone costs. A replier says $1,000 to $2,500 for all three. [link](https://community.zapier.com/how-do-i-3/how-to-track-offline-conversions-from-jobber-crm-to-google-ads-using-fillout-forms-and-webflow-53546) | Too hard to build |
| "making it impossible to optimize for deeper funnel events" | HubSpot user, 2023 to 2025. [link](https://community.hubspot.com/t/optimize-conversion-leads/89874) | Free tool falls short |
| "HubSpot isn't passing deal amount conversion data back to Google Ads (at least not by default)" | HubSpot user, 2022. [link](https://community.hubspot.com/t/google-ads-and-updating-deals/63072) | Free tool falls short |
| "The Data Manager API requires user-provided data for enhanced conversions" | Tracking consultant, Sept 2026: Zapier's Google Ads step has no email or phone field, no date given for one. [link](https://community.zapier.com/how-do-i-3/google-ads-offline-conversion-with-data-manager-api-53818?postid=206157) | Zapier falls behind |
| "A bit pricey for what it does if you're covering multiple sites" | Attributer review | Price per site |

An agency story, same theme: one broken form cost Optidge's client "one to two months" of enquiries while Google Ads
looked healthy, and cost the agency the client. Their fix since then is to test forms by hand.
[Search Engine Land](https://searchengineland.com/how-one-broken-form-cost-an-agency-months-of-leads-ft-danny-gavin-481247)

And an agency that built it: Youtech ties calls and forms to won customers in Zapier plus custom code, and says it found
$213,000 of revenue its client could not see. "The first version running is not the same as the first version working."
[Zapier case study, vendor](https://zapier.com/blog/youtech-phone-revenue-attribution/)

These quotes are a hand-picked sample. They show the problem exists and is current; they do not measure how common it is.

By segment: agencies and consultants appear in the Zapier thread of September, Optidge, Youtech, LeadJourney's reviews and
Attributer's customer list ("100+ agencies", 20% of revenue). In-house marketers appear in the HubSpot threads.

## 3. Why now
- Since 15 June 2026 Google closed its old upload route to new senders; the new one is the Data Manager API, and everything
  else moves by March 2027 ([Zapier's community manager](https://community.zapier.com/how-do-i-3/google-ads-offline-conversion-with-data-manager-api-53367)).
  Every home-made upload has to be looked at again.
- The new route needs no developer token, and for the first time returns a verdict with a reason for each record, up to a day
  later ([schema](https://developers.google.com/data-manager/api/reference/rest/v1/requestStatus/retrieve)). "Click not
  found", "consent denied", "terms not signed" can now be shown next to a deal. We found no small tool that does (inference from
  public pages, not from trying each product).
- HubSpot stopped letting accounts make the old kind of access key on 26 October 2026; home-made links need redoing
  ([changelog](https://developers.hubspot.com/changelog/legacy-private-app-creation-sunset)).

## 4. Wedge
**A closed-loop tool for freelancers and small agencies who run Google and Meta ads for clients that sell through a form,
because the products that send sales back charge agency prices ($249 for three sites, $500 and up) and none shows whether the
platform took it.**

Four differences, each something a buyer can see:
1. **A receipt for every won deal**, with each platform's own answer.
2. **Told about**: "You won $180,400 in 90 days. Your ad accounts were told about $0." One number, from the CRM, on day one.
3. **Works without touching the client's forms or CRM fields.** Others add hidden fields to each form, which break when
   somebody edits the form. Ours reads the form as it is sent and keeps only one-way codes of the email and phone.
4. **One flat price for ten clients.**

Fifty buyers by name: Google Partner and Clutch lists of pay-per-click agencies with under ten people, HubSpot Solutions
Partner directory (small tier), GoHighLevel and Pipedrive partner directories. The US alone has 100,202 digital advertising
agencies ([IBISWorld 2026](https://img2.ibisworld.com/united-states/number-of-businesses/digital-advertising-agencies/5889/), directory);
$10,000 a month needs about 120 customers, or 0.1% of that.

## 5. Aha, alone, in the first session
Two moments, neither needs a call:
1. **Before signing up:** a free page. Drop a CSV of won deals from any CRM; the browser turns emails into codes and hands
   back files in the exact format that Google Ads and Meta accept. Nothing is uploaded. It does by hand, once, what the product
   does every hour.
2. **After signing up:** paste a HubSpot or Pipedrive key and see every deal won in the last 90 days, what it was worth, and
   how much of it the ad accounts were told: nothing. Then a practice run: open your own site as if you came from an ad, fill
   in your own form, and watch the click, the form, the deal and the platform's answer appear on one receipt.

What can go wrong: real deals only close the loop after a new visitor clicks, fills in the form and buys. For a business with a
two-month sales cycle, the first real receipt can be weeks away. The practice run and the 90-day backlog have to carry that wait.

## 6. Could an AI assistant or a free tool do it instead?
- **An assistant in a chat (ChatGPT, Claude):** can explain it, and can write the code. It is not on the website when the ad is
  clicked, does not remember the click for 90 days, and is not awake when the deal closes. A developer with an assistant
  *can* build a version for one client; keeping twenty of them alive and noticing when one stops is what is paid for.
- **Google's free connectors** cover HubSpot, Salesforce, Zoho, ActiveCampaign and Klaviyo, for Google only, and need the click
  id already saved in the CRM ([list](https://support.google.com/google-ads-data-manager/table/13860693)). No Pipedrive, no
  GoHighLevel. The October thread above is about this connector.
- **HubSpot's own sync** sends lifecycle stages to Meta (5 kinds on Starter) and Google. Good enough for a single company that
  lives in HubSpot. **This is the biggest threat**: for that company the reason to pay is thinner.
- **Make's Meta app** is free until February 2028, for Meta only, and has to be built per client.
- **Zapier** from $20 a month, plus storing click ids, plus building per client.

Kill filter "a platform gives it away": partly true for one platform with one CRM. Not true for several platforms, for other
CRMs, for capture on the website, or for the receipt. We judge it survives; a reviewer may not.

## 7. Feasibility

**Test 1, real sites (PASS).** 24 of 32 real companies had an email form on the pages visited; the script can read all 24, 23 of
them directly. Seven of the 31 reachable sites (23%) had none: zip-code or phone first, a chat or a calendar. Table and limits:
`factory/qa/forms.md`.

**Test 2, real form plugins.** Six WordPress form plugins on a real WordPress, from ad click to sent form:
`factory/qa/forms-lab.md`.

**Not tested: delivery to a live ad account.** That needs an ad account, which we do not have. The request formats come from the
platforms' own published schemas and official client packages. The product must be tried on one real account before launch.

### What it depends on

| Service | Can a new product use it today? | Terms and limits | If it goes away |
|---|---|---|---|
| Google Data Manager API | Yes. No developer token, no review for a service account; the client adds our address as a user on their Google Ads account | Free. 300 requests a minute, 100,000 a day, 2,000 events a request. Nothing found that forbids one service account for many clients; the page does not say either way | File download and scheduled file |
| Meta Conversions API | Yes. The client makes a key in Events Manager. "There is no need to go through App Review" | Free. Events at most 7 days old; one bad event refuses the whole request | File upload |
| LinkedIn Conversions API | Client makes a key in Campaign Manager. LinkedIn describes it for advertisers' own use and does not say whether a tool may hold it | **Unclear, so not at launch.** File export only until LinkedIn answers | File |
| TikTok Events API | Client makes a key in Events Manager | Free. Same shape as Meta | File |
| Microsoft Ads | API needs a developer token; instead it collects a file from our address on a schedule | Free | File |
| HubSpot | Service key made by the client, `crm.objects.deals.read` and contacts | In public beta since Feb 2026 and already the only way for new keys; limits as for private apps | Webhook, CSV |
| Pipedrive | The user's API token | Token-based daily limits | Webhook, CSV |
| Anything else | A web address that takes JSON | Ours | |
| Paddle | Merchant of record, 5% + 50 cents ([price](https://www.paddle.com/pricing)). Whether a seller in Israel is accepted: **to confirm at sign-up**; Lemon Squeezy is the fallback | | |

### Privacy
The code of an email is still personal data under European law; the site's privacy notice has to name us and we need a data
processing agreement. We hold no names, no raw emails and no IP addresses. Where consent is required the script waits for it.

## 8. Reaching them for nothing

| Channel | Why it can work here | Evidence |
|---|---|---|
| Articles that answer exact questions ("[form plugin] + [CRM] + Google Ads", "2 rows, 0 errors", each error code) | This is how Attributer grew: an article a day | 2023 and 2025 interviews (self-reported) |
| Free tools: file maker, click-id reader, email code maker | Searchable, useful alone, end in the paid job | To be tested |
| Threads where people ask now (Zapier, HubSpot, GoHighLevel and Pipedrive communities, r/PPC) | Eight such threads were found in one evening | Links above; rules of each place apply |
| Client reports with the agency's name and "receipts by Wonhalf" | Every agency client sees it monthly | To be tested |
| Directories: Zapier-alternative lists, WordPress plugin directory for the script | Agencies install from there | To be tested |

Not possible for nothing: partner listings that need reviews or existing customers (HubSpot marketplace needs installs first).

## 9. Size and economics (calculated, assumptions marked)
Plans to test in S2: $39 for one site, $99 for five, $199 for fifteen. Assumed mix 50/35/15: $84 a month on average.
- $3,000 a month needs 36 customers; $10,000 needs 120.
- Paddle takes $2.45, $5.45 and $10.45.
- Hosting: about 6,400 small requests a month per site; fixed costs of roughly $39 a month for hosting and database, then
  under $1 a customer ([Vercel](https://vercel.com/pricing): $20 a month, $0.60 a million calls).
- Margin after fees and support tools about 93% (estimate).
- Churn: median 6.1% a month under $25 a customer and 2.2% above $500 ([ChartMogul](https://chartmogul.com/blog/good-customer-churn-rate/)).
  At an assumed 5%, a customer is worth about $1,550; at 8% about $970.

## 10. Ideas compared (the reviewer's scale, our own scores)

| Idea | Pay 20 | Gap 15 | Reach 15 | Aha 10 | Tested 15 | Stays 10 | Grows 10 | Money 5 | Total | Why it lost |
|---|---|---|---|---|---|---|---|---|---|---|
| **Closed loop with receipts** | 17 | 11 | 12 | 7 | 12 | 9 | 8 | 5 | **81** | |
| Watching clients' ad tags | 11 | 9 | 10 | 6 | 9 | 6 | 7 | 4 | 62 | Independent reviewer gave it 55: small agencies' willingness to pay not shown |
| Watching competitors' ads on your brand name | 15 | 8 | 9 | 8 | 3 | 7 | 6 | 3 | 59 | Needs reading Google results against its terms |
| Coverage reports for PR agencies | 14 | 8 | 9 | 7 | 7 | 5 | 6 | 4 | 60 | An assistant with a browser does most of it |
| Email testing, cheaper than Litmus | 15 | 9 | 9 | 7 | 4 | 6 | 6 | 2 | 58 | Needs a farm of real mail apps |

## 11. Biggest risks
1. **HubSpot and Google keep improving their free links.** Lead with agencies, several platforms and Pipedrive/GoHighLevel, not with
   single companies on HubSpot.
2. **The wait for the first real receipt.** Practice run, 90-day backlog, and an alarm that is useful from day one.
3. **Safari forgets.** It deletes what a script saves after one to seven days, so some clicks are lost on long sales cycles. The
   email code still lets Google and Meta match many of them. The product must show this share, not hide it.
4. **Nobody has paid for this product yet.** All evidence is about others. First ten customers are the real test.
5. **Phone-first businesses** (23% of sites here had no email form) are a worse fit; call tracking is WhatConverts' ground.
