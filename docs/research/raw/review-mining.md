# Review and idea-board mining (2026-12-23)

Verdict: nothing here is a strong pass. Ranks 1-2 are the only ones with old, explicit platform refusals and a short direct-competitor list, and even those are narrow. No candidate has verified proof of $30-$500/mo spend AND heavy complaints AND an unflooded segment, except possibly #1.

"Alts seen" counts cheap direct tools that turned up in this session's searches. It is a floor, not a census. "Input" says whether the core can run from a file, public URL or customer API key; where it rests on general API knowledge and was not checked, it says "assumed".

| # | Job | Who pays | Incumbents / prices | Dissatisfaction evidence | Alts seen | Input | Why it might fail |
|---|---|---|---|---|---|---|---|
| 1 | Export a whole help center to branded PDF/Word (offline copies, client hand-off, audits, review by non-licensed staff) | SaaS support and docs teams on Zendesk, Intercom, HubSpot KB | Swifteq EUR 49/mo, listing shows 100+ installs [a][b]; RGM $1/agent/mo [c]; Knowledge Print; KBExport (HubSpot, MVP) [d]; free GitHub zendesk-to-pdf [e] | Zendesk idea, 88 votes, 60 replies, since May 2021, status Parked; PM: "not actively working on article export" [f]. Intercom idea, 28 upvotes, "Not planned yet"; "I don't have enough Intercom licenses available for reviewers." (Apr 2026) [g] | 5 (borderline) | Public help-center URL or API token (assumed) | RGM's $1/agent sets a very low price. Often a one-off need, so churn. 28-88 votes is modest. Good PDF layout from messy HTML is real work |
| 2 | Export a Confluence space to one clean Word file | Agencies, consultancies, regulated SaaS handing docs to clients | Marketplace exporters: Scroll Word Exporter [h], Word Exporter [i], Export to Word (child pages) [j], Advanced Word Exporter [k]. Prices not verified | CONFCLOUD-5055: 118 votes, 75 watchers, "Not Being Considered" [l] | 4+ | API token (assumed) | Buyers expect a Marketplace app; admins block outside tokens; Scroll is entrenched |
| 3 | Turn HubSpot form submissions into PDFs | HubSpot ops teams (applications, consents, intake) | Form Submission PDF Generator $9.99/mo, 700+ installs, 3.9 from 7 ratings [m]; AppoByte, DocuGen [n]; PDF CreateMate [o]; Zapier + CraftMyPDF [p] | HubSpot Forms PM set "Not Currently Planned" on 25 Sep 2026 [q] | 5+ | Private app token (assumed) | Price ceiling is about $10/mo |
| 4 | Cap HubSpot form submissions (events, limited places) | Marketing ops running events | Not surveyed | Idea thread listed with 195 replies, 88,984 views [r]; migrated with 43 votes; "This is feature is REALLY needed." [s] | not counted | Token + embed script (assumed) | Current delivery status not shown; a native fix or workflow workaround may exist. Old comments (latest seen 2022) |
| 5 | Leave Harvest after price jump (time tracking + invoices) | Freelancers, small agencies | Harvest, owned by Bending Spoons | One customer: $211.20/yr renewal became $2,547.60; "How does this add up?" [t] | not counted; category is long crowded (judgement) | CSV import | Time tracking is commodity; migration is one-off |
| 6 | Host/test/send SCORM packages | Course creators, training consultancies | SCORM Cloud $40-$5,000/mo by registrations [u]; Recourse $29-$299 [u] | Capterra 4.6 from 51 reviews; "It is just ugly." and cost tied to registrations [v]. Mild | 7+ incl. OpenSCORM [w], xtoscorm [x], Allure list [y], scormPROXY [z] | File upload | REJECT: flooded, free viewers exist |
| 7 | Newsletter sponsor booking and invoicing | Publishers | Sponsy free then $5/slot, Pro $49-$599 [A]; SponsorCal 5%; Passionfroot 15% on matched deals [B] | "this is 100% a pain point... can be a huge time suck" [C] | 7+ [B][A] | Yes | REJECT: flooded; touches payments |
| 8 | Cheaper forms | Marketers | Typeform | Trustpilot 2.7, 788 reviews, 22% 1-star; "I'm switching to Tally." [D] | not counted; Tally named by reviewer | Yes | REJECT: saturated |
| 9 | Association/membership management | Small associations | WildApricot $63-$556/mo [E] | 558 reviews; "the price incremented rapidly with the growth in the number of contacts" [E] | several [F][G]; not counted exactly | CSV | REJECT: broad product, moves money |
| 10 | Wholesale line sheets from a catalog | Small brands | Shopify apps | Reviews not mined | 8+ [H][I][J][K][L][M][N][O] | CSV | REJECT: flooded |
| 11 | Webinars | Course creators | WebinarJam | Trustpilot 1.7, 61 reviews, 56% 1-star; "unavailable to support their customers" [P] | many (WebinarKit, eWebinar, Demio, WebinarGeek, Livestorm...) | No | REJECT: flooded, heavy infrastructure |
| 12 | Catalog/flipbook from files | Marketers | Flipsnack, Catalog Machine | Flipsnack 4.6, 320 reviews; "the biggest con ... would be the cost aspect" [Q]. Mild | many [R] | File upload | REJECT: crowded, weak pain |
| 13 | Creative proofing | Agencies | Ziflow from $199/mo [S] | 4.8 from 423 reviews, no price complaints on page seen [S] | not counted | File upload | REJECT: customers are not unhappy |
| 14 | Convert .pub files after Publisher retirement | Churches, schools | Free converters [T], Markzware [U] | Support ended Oct 2026 [V] | 5+ | File upload | REJECT: one-off, deadline passed |
| 15 | Jira issue history in print/Word export | Audit-heavy teams | Marketplace apps (not surveyed) | JRACLOUD-62918: 44 votes, 41 watchers, Gathering Interest [W] | not counted | API token (assumed) | Small signal, Marketplace territory |

## Gaps
- G2, GetApp, Software Advice, Shopify and WordPress.org 1-3 star reviews were barely read; the fetched Capterra pages skew positive.
- Salesforce IdeaExchange pages do not load without a browser, so no vote points were obtained.
- HubSpot Ideas pages mostly hide upvote counts; reply counts are used instead.
- Webflow, Airtable, Notion and Klaviyo wishlists yielded no verified vote counts.
- Marketplace prices for Confluence exporters and Knowledge Print not verified.
- No search-volume or willingness-to-pay test for any candidate.
- Public help-center API access for #1 not tested.

## Sources
[a] https://swifteq.com/zendesk-articles-pdf-export?amp=
[b] https://www.zendesk.com/marketplace/apps/support/1063243/articles-pdf-export/
[c] https://sites.google.com/view/rgm-pdf-export
[d] https://community.hubspot.com/t/knowledge-base-pdf-export-for-hubspot/149223
[e] https://github.com/nesbtesh/zendesk-to-pdf
[f] https://community.zendesk.com/ideas/guide-articles-export-to-pdf-7217
[g] https://community.intercom.com/ideas/download-article-as-a-pdf-6704
[h] https://marketplace.atlassian.com/apps/24982
[i] https://marketplace.atlassian.com/apps/656571840/word-exporter-for-confluence
[j] https://marketplace.atlassian.com/apps/850397460/export-to-word-for-confluence-docx-child-pages
[k] https://marketplace.atlassian.com/apps/156764753
[l] https://jira.atlassian.com/browse/CONFCLOUD-5055?page=com.atlassian.jira.plugin.system.issuetabpanels%3Acomment-tabpanel&showAll=true
[m] https://ecosystem.hubspot.com/marketplace/apps/form-submission-pdf-generator-239645
[n] https://community.hubspot.com/t/pdf-creation-from-form-submission/148516.md
[o] https://ecosystem.hubspot.com/marketplace/apps/pdf-createmate-1172141
[p] https://zapier.com/apps/craftmypdfcom/integrations/hubspot/1741000/create-pdfs-in-craftmypdfcom-from-new-form-submissions-in-hubspot
[q] https://community.hubspot.com/t/pdf-export-option-for-form-submissions/38428/62.md
[r] https://community.hubspot.com/t5/HubSpot-Ideas/idb-p/HubSpot_Ideas/tab/popular/label-name/marketing%20emails/page/33
[s] https://community.hubspot.com/t/limit-form-submission-to-a-certain-number/3443
[t] https://news.bgov.com/tech-and-telecom-law/bending-spoons-customers-decry-outrageous-app-price-hikes
[u] https://www.recoursehq.com/compare/scorm-cloud-alternatives
[v] https://www.capterra.com/p/128021/SCORM-Cloud/reviews/
[w] https://www.openscorm.com/
[x] https://xtoscorm.com/scorm-viewer
[y] https://www.trainingos.com/resources/free-scorm-hosting-ranked
[z] https://welcomenext.com/scormproxy/en/demo/
[A] https://bookasponsor.com/newsletter-sponsorship-management-tools
[B] https://bookasponsor.com/alternatives/passionfroot
[C] https://www.microgaps.com/gaps/newsletter-sponsorship-admin-invoicing-crm
[D] https://www.trustpilot.com/review/typeform.com?page=2
[E] https://www.capterra.com/p/76116/WildApricot/
[F] https://www.outseta.com/posts/best-wildapricot-alternatives
[G] https://www.raklet.com/blog/switching-association-management-software/
[H] https://apps.shopify.com/sheetbook
[I] https://apps.shopify.com/linesmith-line-sheets
[J] https://apps.shopify.com/andris-studio
[K] https://apps.shopify.com/line-sheet-studio
[L] https://apps.shopify.com/makesheet
[M] https://apps.shopify.com/sheetwright-b2b-line-sheets
[N] https://apps.shopify.com/priceframe
[O] https://apps.shopify.com/tradesheets
[P] https://ca.trustpilot.com/review/webinarjam.com
[Q] https://capterra.com/p/176854/Flipsnack/reviews/
[R] https://hackceleration.com/labs/use-case/product-catalog-software
[S] https://www.capterra.co.uk/reviews/178111/ziflow
[T] https://www.freeconvert.com/pub-converter
[U] https://markzware.com/
[V] https://support.microsoft.com/en-us/publisher
[W] https://jira.atlassian.com/browse/JRACLOUD-62918
