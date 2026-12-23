# Discovery: which business to build

Research date: 23 December 2026. Every figure carries a label: **verified** (read on the primary page), **vendor** (a seller's own claim), **secondary** (someone quoting someone else), **assumption** (not proven). Raw notes: `docs/research/raw/`.

## 1. Decision

**Build Passmuster: software that checks business leads against the client's campaign spec before they are delivered, lets the client accept or reject them on one page, and keeps count of what is billable and what still has to be replaced.**

- **Customer:** small and mid-size companies that sell B2B leads and are paid per lead: content syndication vendors, trade publishers, webinar and event lead sellers, and pay-per-lead agencies.
- **Why it sells:** their contracts let the client refuse any lead that breaks the spec. A refused lead has to be made again at the seller's cost, or drops off the invoice, depending on the contract. Either way somebody checks files by hand first and argues about refusals afterwards.
- **Wedge:** lead acceptance software for sellers too small for Integrate, whose entry plan is listed at $2,000 a month and which is sold through demos.

## 2. How the opportunities compared

Seventeen ideas were looked at; fourteen were scored. Scores are the author's judgement on a 1 to 5 scale, weighted to 100. They are not measurements.

| Opportunity | Pain + spend (20) | Gap (15) | Reach at $0 (15) | First-session value (10) | Stickiness (10) | Growth (10) | Founder fit (10) | Build + platform risk (10) | Score |
|---|---|---|---|---|---|---|---|---|---|
| **Lead acceptance for lead sellers** | 4 | 4 | 3 | 5 | 4 | 5 | 5 | 5 | **85** |
| SCORM course distribution | 5 | 2 | 3 | 5 | 5 | 3 | 2 | 4 | 73 |
| List intake for CRMs (after independent review) | 3 | 3 | 3 | 5 | 3 | 3 | 5 | 4 | 70 |
| n8n fleet monitoring | 3 | 2 | 4 | 4 | 4 | 2 | 3 | 3 | 62 |
| VPAT / ACR builder | 4 | 1 | 4 | 4 | 2 | 3 | 2 | 4 | 61 |
| HubSpot portal audits | 3 | 1 | 4 | 4 | 2 | 3 | 5 | 3 | 61 |
| Small-press royalties | 4 | 2 | 3 | 3 | 5 | 2 | 1 | 4 | 61 |
| SMTP to Microsoft Graph relay | 4 | 1 | 4 | 4 | 5 | 1 | 2 | 2 | 59 |
| Subprocessor change tracking | 2 | 1 | 3 | 5 | 4 | 3 | 3 | 4 | 58 |
| Help center to PDF | 2 | 2 | 4 | 5 | 2 | 2 | 3 | 4 | 58 |
| EU Cyber Resilience Act kit | 2 | 1 | 3 | 4 | 4 | 4 | 2 | 3 | 54 |
| API / AI model sunset radar | 2 | 1 | 3 | 4 | 3 | 3 | 2 | 4 | 52 |
| Survey crosstabs | 3 | 1 | 2 | 5 | 3 | 2 | 1 | 4 | 51 |
| Cosmetic ingredient labels | 3 | 1 | 3 | 4 | 3 | 2 | 1 | 3 | 50 |

What decided it:

- **The first choice failed review.** List intake for marketing teams scored 86 with me and 60 with an independent reviewer. The objection was right: the people with the pain do not lose money directly, so $49 to $129 a month was hard to defend. That finding is kept in `docs/research/raw/critic-discovery-1.md`.
- **The fix was to follow the money.** The same spreadsheet problem exists one step earlier, at the company that produced the list. There it has a price per row.
- **SCORM distribution** has the best public proof of spend ($99 to $5,500 a month at SCORM Cloud, verified) but ten or more sellers, prices from about $19, and old, thin demand threads.
- **Travel-advisor commissions**, the last candidate tested, is bundled into $25 to $49 travel CRMs.

## 3. Evidence

### The contract creates the loss
| Fact | Label | Source |
|---|---|---|
| Two lead sellers with near-identical terms (count them as one template) publish the same five grounds for refusing a lead: duplicate, over the per-account cap, on the exclusion list, invalid contact information, outside targeting. The client has 30 days; valid rejects are replaced within 30 days | verified | [LeadGenesis](https://www.theleadgenesis.com/legal/terms-of-service), [S2W Media](https://s2wmedia.com/terms-of-service) |
| Access Intelligence gives 5 business days for "any itemized rejections with reasons", then treats leads as accepted. Preference is not a valid reason | verified | [Access Intelligence](https://www.accessintel.com/terms-conditions-media/) |
| Flairlytics replaces out-of-spec leads free within 10 business days | verified | [Flairlytics](https://flairlytics.com/services/content-syndication/) |
| Vivin charges per accepted lead and gives 5 business days | verified | [Vivin](https://vivinsales.ca/insights/what-happens-to-rejected-b2b-leads/) |

Four of those five grounds, and most of the fifth, can be checked by comparing the file with the spec. No outside data is needed. The exception is whether a mailbox or phone really works.

### How big it is
| Fact | Label | Source |
|---|---|---|
| 20 to 25% of content syndication leads are rejected after delivery | vendor, no method given | [Integrate](https://www.integrate.com/pages/integrate-for-publishers/) |
| The present routine is: upload to a portal, wait, download the report, fix in a spreadsheet, resubmit | vendor | [Integrate](https://www.integrate.com/resources/blog/how-publishers-are-scaling-without-scaling-their-teams/) |
| 90% acceptance is the usual guidance; one vendor over-generates by about 20% to cover rejects | secondary / vendor | [LeadSpot](https://lead-spot.net/research/content-syndication-lead-acceptance-rate/) |
| A syndicated lead costs the buyer about $43 on average; $35 to $60 in the US and EU | secondary | [Integrate, citing Only-B2B and ContentSyndication.org](https://www.integrate.com/resources/report/publisher-quality-drives-content-syndication-roi/) |

Worked example (arithmetic, not evidence): a seller delivering 500 leads a month at $43 with 10% refused has $2,150 of revenue a month in question. That is not the same as money lost. Where the contract replaces leads instead of crediting them, the loss is the cost of making 50 more leads, the hours spent on it and the later payment.

### People are hired to do this by hand
| Fact | Label | Source |
|---|---|---|
| A lead seller's job advert: "Track lead rejection reasons and recurring quality issues" | verified by the reviewer | [TechnologyCounter](https://technologycounter.com/careers/job-detail/11) |
| Another: "Apply and verify suppression lists", working in Excel or Google Sheets | verified by the reviewer | [Arkentech](https://www.tryapplynow.com/jobs/arkentech-solutions-qa-analyst-b2b-lead-generation-business-continuity-process-ce3cbe6f-e927-423e-aa03-cc6c9b5b73e2) |

### Companies already pay to solve it
| Product | For | Price | Gap for a small seller |
|---|---|---|---|
| Integrate | Large marketers and their publishers | "Basic plan at $2,000.00 per month" on [G2](https://www.g2.com/products/integrate-demand-acceleration-platform/reviews), 85 reviews, 4.4 | Price, demo-led sale, built around the buyer |
| Convertr | Mid-market and enterprise | not published | Same |
| LeadQC (Zeplinix) | Demand generation agencies | not published by the seller; one directory says from $192 a year (unconfirmed) | Live checks on the person plus campaign rules, account lists and suppression. No per-company cap, client page, refusal record or replacement count found |
| Enhancio | Marketers and publishers | buyer plans [from $745 a month](https://www.enhancio.com/pricing); publisher price not shown | Closest in scope: validation, reasons and replacements. Sold by demo and centred on the buyer |
| boberdoo, LeadProsper, LeadsPedia, LeadExec, Lead Distro AI, Ping Tree, LeadSwitchboard | Real-time resale of mostly consumer leads | $149 to $1,500 a month to start, some free tiers of 50 to 250 leads ([list by a competitor](https://www.leaddistro.ai/blog/best-pay-per-lead-software-for-agencies)) | Built to post single leads through an API, not to check a file against an account list, titles and caps |
| Spreadsheets and a QA person | Everyone else | wages | Slow, inconsistent, no shared record |

No self-serve product under $500 a month was found that covers spec check, refusal record and replacement count together. The gap is real but narrow, and the pre-check half alone is already cheap (Apify tools charge a few dollars per 1,000 rows).

### Independent review
A second reviewer scored this **66 out of 100 against a bar of 80** (`docs/research/raw/critic-discovery-2.md`), the best result of the finalists but still short. Its main advice was adopted: the seller's own refusal and replacement ledger is the core, it works even when the client insists on its own portal, and the free entry point is a **backtest** that uses the seller's own past delivery and rejection report. No idea cleared the bar, so this goes ahead as the strongest option found, not as a validated business.

### Growth loop
Every delivery puts the product in front of the client's marketing operations person, who usually buys from several lead sellers (**assumption**, supported by Integrate's whole business being multi-publisher). That person can ask other sellers to deliver the same way, or check incoming files free.

## 4. What is not proven

1. **No independent customer quotes.** I found contracts and vendor claims, not public threads of lead sellers complaining. This is the weakest point.
2. **Rejection rates come from vendors** who sell the cure.
3. **Willingness of small sellers to pay $59 to $349 is inferred** from lead value and neighbouring prices.
4. **Market size:** Clutch lists 3,192 lead generation companies (**verified count**), but how many are paid per lead is unknown. At an average of $130 a month, $10,000 a month needs 77 customers, or 2.4% of that list.
5. **Integrate or LeadQC could move down-market.** Integrate already sells to publishers.
6. **Wages are low where many of these teams sit.** The reviewer puts a median quality analyst in Pune at about $330 a month. Sellers in the US, UK and Europe are the better first market.
7. **Titles and industries are messy.** Whether "Head of IT" counts as "Director and above" is partly judgement. The product has to show uncertain cases to a person, not guess silently.

## 5. Conditions that should kill or change it

- Fewer than 3 of the first 30 lead sellers who see the free checker run a real file through it.
- Fewer than 2 of the first 10 active workspaces send a delivery to a client.
- In the first five backtests with real sellers, the spec check would have caught fewer than a third of the refusals.

## 6. Name

**Passmuster**, from "to pass muster": to be accepted after inspection. A web search found one namesake, Pass Muster Limited, a UK management consultancy (Companies House 09145082, active), and a small GitHub project. No software company was found. Domain availability and trademarks were **not** checked.
