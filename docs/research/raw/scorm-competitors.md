# SCORM proxy / dispatch competitors (collected 2026-12-23)

Method: web search plus page fetches (summarised by the fetch tool; some were cached copies dated 2026-10 to 2026-12). Nothing was tested hands-on. "ns" = not stated on the pages read; that does not mean the feature is absent.

## 1. Price per month at N active learners
Assumption: 1 active learner = 1 registration/licence per month. Vendors count differently, so multi-course learners cost more on registration or licence pricing. Excl. VAT/tax. Currencies not converted.

| Product | 100 | 500 | 1,000 | 5,000 | Free / trial | Public price |
|---|---|---|---|---|---|---|
| SCORM Cloud | $174 | $453.75 | $750 | $1,460 | free 10 regs, 3 courses | yes |
| SCORM Dispatch (Aptitec) | £75 | £250 | £400 | £1,415 (annual £16,985) | 7-day | yes |
| scormPROXY (WelcomeNext), cheapest of ACTIVE / 30-day | EUR 60 | EUR 225 | EUR 350 | EUR 1,050 | 30-day | yes |
| Linqur (Usage, per registration) | EUR 100 | EUR 300 | EUR 500 | EUR 1,000 | 14-day after demo | yes |
| Allure Connect | $49 | $86.50 | $149 | $149 (Starter, capped) / $429 (Growth) | free 25 learners, watermark | yes |
| OpenSCORM | $30 | $130 | $280 | $450 | free 1 course/10 users (dispatch paid only) | yes |
| SCORM Central | $129.99 | $129.99 | $129.99 | $129.99 (dispatch on Business only) | free tier; limits not enforced in early access | yes |
| SCORMBridge (lost end found) | £0 (free: 2 courses, 2 orgs) | £149 | £149 | £449 | free 100 learners | yes |
| SCORMShield | $299 | $299 | $299 | $299 | 30-day guarantee, no trial | yes |
| CourseCode Cloud | $19 | $19 | $19 | $19 (learner limit ns) | free tier (preview only) | yes |
| SCORMBridge.com (Succeed Technologies, different product) | $600/yr entry | ns here | ns | ns | ns | yes, annual |
| Rustici Content Controller / Rustici Dispatch | ns | ns | ns | ns | demo | no |
| Academy of Mine, Knowledge Train, CourseAgent | ns | ns | ns | ns | CourseAgent 7-day | no / not found |

Formulas (computed in Python):
- SCORM Cloud: min over plans of base + max(0, N - included) x overage. Little $99/75/$3; Medium $360/375/$0.75; Big $750/1,000/$0.40; Bigger $1,210/4,000/$0.25. Page does not say which tiers include Dispatch.
- SCORM Dispatch: N x band rate (100: £0.75; 500: £0.50; 1,000: £0.40; 5,000: £0.30 = £1,500, so annual £16,985/12 = £1,415 is cheaper).
- WelcomeNext: N x band rate (ACTIVE 0.60/0.50/0.39/0.30; STANDARD-30 0.80/0.45/0.35/0.21).
- Linqur: read from published table.
- Allure: base + min(max(0, N - included) x rate, cap). Starter $49/250/$0.15/cap $100; Growth $149/1,500/$0.08/cap $350. The 5,000 figure depends on the published cap being real (Starter also limited to 25 packages). Allure's compare page shows different list prices ($39/$149/$599).
- Others: smallest tier covering N.

Sources: https://rusticisoftware.com/products/scorm-cloud/pricing/ ; https://scormdispatch.co.uk/pricing ; https://welcomenext.com/scormproxy/en/scormnext-price-rates/ ; https://linqur.com/en/pricing/ ; https://www.allureconnect.com/pricing ; https://www.allureconnect.com/compare/scorm-dispatch ; https://www.openscorm.com/pricing/ ; https://scormcentral.com/pricing ; https://scormbridge.app/ ; https://scormshield.com/pricing ; https://www.coursecodecloud.com/pricing ; https://scormbridge.com/pricing/

## 2. Standards
| Product | 1.2 | 2004 | xAPI | cmi5 | LTI | 2004 course to 1.2-only LMS |
|---|---|---|---|---|---|---|
| SCORM Cloud Dispatch | y | y | y | y | 1.1, 1.3 | yes, documented |
| Content Controller | y | y | y | y | 1.1, 1.3 | dispatch offers 1.2 output; conversion ns |
| SCORM Dispatch | y | 3rd/4th | y | y | 1.3 | "format the customer needs"; explicit statement ns |
| scormPROXY | y | y | y | no (per Linqur) | no (per Linqur) | ns |
| Linqur | y | y | y (proxy page) | no | 1.1, 1.3 | ns |
| Allure | y | y | y | no | no (FAQ) | ns (shells in 1.2 or 2004) |
| SCORMShield | y | 3rd/4th | y | y | ns | ns |
| OpenSCORM dispatch | y | dispatch page says 1.2 only (pricing page lists 2004 hosting) | hosting | ns | ns | ns |
| SCORM Central | y | y | y | y | no | ns |
| SCORMBridge | y | y | y | ns | ns | ns |
| CourseCode Cloud | y | y | ns | y | 1.3 | ns |
| Academy of Mine | y | y | ns | ns | ns | ns |

Sources: https://rusticisoftware.com/products/scorm-cloud/dispatch/ ; https://support.scorm.com/hc/en-us/articles/206164166-Can-I-use-SCORM-2004-content-in-a-SCORM-1-2-LMS ; https://rusticisoftware.com/products/content-controller/ ; https://scormdispatch.co.uk/features ; https://linqur.com/en/scorm-proxy/ ; https://linqur.com/en/compare/linqur-vs-scormproxy/ ; https://welcomenext.com/scormproxy/en/docs/repository-quick-guide/ ; https://www.allureconnect.com/faq ; https://scormshield.com/ ; https://www.openscorm.com/scorm-dispatch/ ; https://scormcentral.com/scorm-cloud-alternative ; https://www.academyofmine.com/how-to-share-scorm-content-with-enterprise-clients-without-losing-control/

## 3. Controls, portal, reporting
| Product | Seat cap | Dates | Off switch | Update w/o re-send | Per-client report | Client portal |
|---|---|---|---|---|---|---|
| SCORM Cloud | y | expiry y | y | y | y | ns |
| Content Controller / Rustici Dispatch | y | y | y | y | y | y (Content Portal) |
| SCORM Dispatch | y | y | y | y | y | ns (vendor lists a learner portal on review sites) |
| scormPROXY | y | duration + deadline | ns (deadline) | ns on docs read | y | y |
| Linqur | y | end date | y | y | y | y |
| Allure | y | expiry | y | y | y (by dispatch) | ns |
| SCORMShield | y | expiry | y | y + rollback | ns | ns |
| OpenSCORM | y | expiry | y | ns | y (CSV) | no client account |
| SCORM Central | y | expiry | y | ns | ns | ns |
| SCORMBridge | y | start+expiry | y | y | y | y |
| CourseCode Cloud | y | expiry | y | y | ns | ns |
| Academy of Mine | y | start/end | ns | y | cross-client analytics | ns |

Sources: https://support.scorm.com/hc/en-us/articles/206164206-Can-I-control-how-many-people-access-my-Dispatch-package ; https://rustici-docs.s3.amazonaws.com/dispatch/20.1.x/Dispatch/Dispatch-Overview.html ; https://rusticisoftware.com/products/content-controller/content-portal/ ; https://welcomenext.com/scormproxy/en/docs/remote-lms-clients-quick-guide/ ; https://welcomenext.com/scormproxy/en/scormproxy-features-customer-portal/ ; https://linqur.com/en/compare/linqur-vs-scorm-cloud/ ; https://lostendfound.com/scormbridge/ ; https://www.allureconnect.com/features/scorm-dispatch ; https://www.coursecodecloud.com/scorm-hosting

## 4. Vendor's own domain, diagnostics, data, suspend_data
| Product | Package points to vendor's domain (CNAME) | Per-launch log | Learner data / pseudonymisation | 1.2 4,096 suspend_data |
|---|---|---|---|---|
| SCORM Cloud | ns; docs require access to cloud.scorm.com | launch history; debug log settings; dispatch debug mode needs hand-editing the zip. Plain-language share: ns | ID, first/last name, IP, UA; optional SHA-256 PII hashing (not LTI) | PlayerSuspendDataMaxLength setting; behaviour through dispatch ns |
| Rustici self-hosted Engine/Dispatch | yes by design (DispatchBaseUrl is your install) | ns | deletion API, log redaction | ns |
| Content Controller hosted | ns | ns | ns | ns |
| SCORM Dispatch | ns | usage analytics, alerts; per-launch log ns | ns; UK hosting | ns |
| scormPROXY | ns | ns | anonymise option on connector download | ns |
| Linqur | ns | "operational logging for debugging and support" (vendor blog); vendor-visible log ns | optional anonymised registration; EU | ns |
| Allure | "custom domain" on Growth+; whether the dispatch shell uses it: ns | launch times, audit logs; no LMS-behaviour log described | xAPI LRS; erasure anonymises; pseudonymous ns | persists state; limit handling ns |
| SCORMShield | ns (launches need scormshield.com) | ns (test record CSV, browser errors in guide) | ID, name if supplied, saved state | ns |
| OpenSCORM | ns | ns | ns | ns |
| SCORM Central | ns for dispatch | per-attempt runtime log in the tester; for live dispatch ns | ns | tester check "coming soon" |
| SCORMBridge | home page lists "custom domains" on all plans; support page says content from content.scormbridge.app (check) | launch tracking; detailed log ns | ID, name, LMS host, UA, launch time, SCORM values; pseudonymous/anonymous on Enterprise only | relays GetValue/SetValue; limit handling ns |
| CourseCode Cloud | ns | "runtime error monitoring" | ns | ns |

Sources: https://support.scorm.com/hc/en-us/articles/206164186-Requirements-to-successfully-deploy-your-Dispatch-file-from-a-Client-LMS ; https://support.scorm.com/hc/en-us/articles/206164076-Debug-SCORM-Dispatch-on-target-LMS ; https://support.scorm.com/hc/en-us/articles/206164396-Registration-Detail-Page ; https://cloud.scorm.com/docs/v2/reference/configuration/ ; https://support.scorm.com/hc/en-us/articles/360005202254-SCORM-Cloud-Dispatch-and-Destination-User-Privacy ; http://rustici-docs.s3.amazonaws.com/engine/2017.1.x.dispatch/AdditionalReferences/PII-Privacy.html ; https://linqur.com/en/blog/scorm-proxy-vs-scorm-cloud-dispatch/ ; https://www.allureconnect.com/features ; https://scormshield.com/guide/lms-admin ; https://scormshield.com/security ; https://lostendfound.com/scormbridge/privacy/ ; https://lostendfound.com/scormbridge/support/

## 5. Traction and freshness
- Rustici (SCORM Cloud, Content Controller): category leader; names CDC, Lenovo, DDI, Sherwin-Williams, Penn Medicine and others.
- SCORM Dispatch: by Aptitec (Suffolk, UK); shows CIPD, CISI, Coggno, Resuscitation Council UK, Omniplex; 4.7 from 3 invited reviews. Active.
- scormPROXY: WelcomeNext (Spain); 4.9 from 15 reviews; footer "2012-2026". Active-looking, founding year ns.
- Linqur: Linqur B.V., Netherlands, small remote team; Forbes Travel Guide, Medela, NFI; ISO 27001/9001. Active.
- Allure Connect: founder Jonathan Borgwing, Vig Solutions LLC; names no customers. New-looking.
- SCORMShield: (c) 2026, no real customers shown (dashboards labelled illustrative). New.
- OpenSCORM: Threadwork Software (Alberta, inc. 2006); customers ns. Active.
- SCORM Central: Kprise LLC, "early access". New.
- SCORMBridge: a solo UK SCORM specialist (also makes SCORM Lab). (c) 2026, customers ns. New.
- CourseCode Cloud: customers ns. Academy of Mine: LMS with "SCORM Bridge" wrapper feature. Knowledge Train: SCORM Connector announced 2025-05. CourseAgent: dynamic SCORM wrapper for its own authored content.
- Open source: Catalyst moodle-mod_scormremote (Moodle plugin: wrapper, seat tiers, client domains, content swap, usage tracking; free).
- None of the above looked clearly abandoned.

Sources: https://scormdispatch.co.uk/ ; https://www.softwareadvice.com/product/524329-SCORM-Dispatch/ ; https://www.getapp.com/education-childcare-software/a/scormnext/ ; https://linqur.com/en/ ; https://www.allureconnect.com/about ; https://www.openscorm.com/scorm-dispatch/ ; https://scormspecialist.co.uk/tools ; https://scormspecialist.co.uk/about ; https://github.com/catalyst/moodle-mod_scormremote ; https://markets.financialcontent.com/wral/article/pressadvantage-2025-5-19-knowledge-train-unveils-scorm-connector-for-enhanced-online-course-distribution ; https://courseagent.ai/features-scorm-publishing/

## 6. Free testers / debuggers
| Tool | Local? | Does | Lacks (on pages read) |
|---|---|---|---|
| https://scorm-lab.com/ | yes | API transcript, data model, replay, 2004 sequencing, lint, error library; Mac app $99.99; own package needs email | plain-language diagnosis, suspend_data decode, 4096 check, LMS profiles |
| https://www.ldtoolkit.com/tools/scorm-flight-recorder | yes | live call log, explains terms plainly, flags over-limit suspend_data | decode, LMS simulation |
| https://skillsail.com/tools/scorm-player (+ /scorm-validator) | yes | runtime log, flags over 4,096, session summary; static validator | decode, named-LMS simulation, plain diagnosis |
| https://scormcraft.com/scorm-tester | yes | plays course, shows reported values, suspend_data warning | decode, LMS simulation |
| https://scormcentral.com/test-scorm | upload | plain-English manifest errors, shows values; saved LMS behaviour profiles on paid plans | automated 4096 check ("coming soon"), decode |
| https://www.scormtools.net/scorm-debugger/ | no (cloud) | event console, restore points, Storyline variables, sharing; paid plans | 4096 check, plain language |
| https://xtoscorm.com/scorm-viewer | upload | status, score, resume data check | 4096, debugger panel |
| https://nextgenailearning.com/tools/suspend-data-calculator | files not uploaded | checks value against the three limits | runtime, decode |
| https://scormshield.com/validator | yes | manifest checks | runtime |

None read claims to decode Storyline-style compressed suspend_data or to simulate a named LMS (Cornerstone, SuccessFactors, etc.).

## 7. Judgement (inference, not sourced fact)
Gaps nobody or almost nobody documents:
1. Plain-language per-launch diagnosis of what the client LMS did, shareable with the client's LMS admin. None found.
2. Explicit, proven handling of the 1.2 4,096 limit through a proxy (e.g. state held server side). None found documented. May already work silently in Rustici and others: test before claiming.
3. Package served from the vendor's own domain: only self-hosted Rustici is clear; SCORMBridge and Allure mention custom domains ambiguously. Note: a CNAME only helps with client allow-lists if the wrapper really uses it.
4. Pseudonymisation on cheap tiers: exists on SCORM Cloud (hashing), scormPROXY, Linqur; so NOT an open gap.
Core features (seats, expiry, revoke, update once, per-client report) are table stakes.

Could a new solo entrant win? Probably not as a generic "cheaper SCORM Cloud dispatch": at 1,000 learners the published floor is already $19 to about $150 (CourseCode, SCORM Central, Allure) or £149 (SCORMBridge), with EUR 350 to $750 incumbents above; several look new, and one is already a solo SCORM specialist with proxy plus debugger plus free tier. Narrow wedge worth testing: "launch doctor" for dispatch: per-launch, plain-language evidence report (what the LMS called, returned, truncated, blocked) with a share link, plus known LMS quirk notes. Risk: it is a feature, not a product; Rustici already captures the raw data; demand is unproven and should be validated with 10 course vendors before building. Distribution and client security reviews (uptime, DPA, ISO) are the real barrier.
