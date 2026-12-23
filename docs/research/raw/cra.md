# EU Cyber Resilience Act (Reg. 2024/2847): market for a $29-149/mo self-serve tool for small software makers

Collected 2026-12-23. Labels: **verified** = read from an official/primary source or a raw API; **secondary** = third-party summary of law or events; **vendor** = vendor's own page; **self** = self-reported by a person; **estimate** = my inference; **unknown**.
Method caveat: most pages were read through a fetch tool that summarises stored copies. Short quotes are as that tool returned them; re-check before publishing any.

## Verdict (estimate)
- The legal duty is real and dated. Willingness of SMALL makers to pay $29-149/mo is **not demonstrated**: I found no tool in this band with evidence of paying customers.
- The niche is already crowded: 13 CRA-specific products with published self-serve prices under about $500/mo (some one-time), 6+ more with unpublished prices or waitlists, plus free options.
- A generic "SBOM + Art. 14 timer + document generator" would be roughly the 20th entrant. Not recommended as stated.

## 1. Legal facts
| Fact | Source | Label |
|---|---|---|
| Main obligations apply 11 Dec 2027; Art. 14 reporting since 11 Sep 2026 | https://digital-strategy.ec.europa.eu/en/library/commission-publishes-new-guidance-support-timely-cyber-resilience-act-implementation | verified |
| Commission guidance published 27 Jul 2026 (scope, remote data processing, FOSS, support period, reporting; 67 examples; non-binding) | same | verified |
| Mobile app downloaded from an app store is "supplied to the user" (in scope) | copy of guidance: https://www.ibf-solutions.com/fileadmin/dateidownloads/2026-07-27-commission-guidance-on-the-cra.pdf | secondary copy of official text |
| Locally installed desktop app (incl. web-tech packaged) in scope | same | secondary copy |
| Browser extension named as a form software can take (para 20) | same | secondary copy |
| Web app used only through a browser is not a "product with digital elements"; SaaS/website not in scope on that basis alone (para 21) | same | secondary copy |
| Server side can count as "remote data processing" once a local client depends on it | https://kunnus.tech/en/blog/cra-commission-guidance-what-is-new | vendor |
| Games and commercial WordPress/marketplace plugins: in scope as commercially supplied software. No games-specific text found | inference from the above | estimate |
| Non-commercial FOSS is outside; free is not the same as non-commercial | https://news.ycombinator.com/item?id=49520688 ; https://forum.qt.io/topic/162659/questions-about-cra-regulation-cyber-resillience-act | self |
| Reporting: actively exploited vulnerabilities and severe incidents; 24h early warning, 72h notification, final report 14 days after a fix (vuln) / 1 month (incident); tell affected users (14(8)) | https://www.springlex.eu/en/packages/cra/cra-regulation/article-14/ | secondary |
| ENISA Single Reporting Platform live since 11 Sep 2026: portal.cra-srp.enisa.europa.eu; report once | https://www.enisa.europa.eu/news/the-cra-single-reporting-platform-is-launched | verified |
| No API on the SRP at launch | https://ebuildersecurity.se/en/cyber-news/enisa-cra-single-reporting-platform-launch-11-september-2026/ (title only) | secondary |
| Legacy products: reporting applies; no duty to redesign them (guidance para 34) | guidance copy; Kunnus blog | secondary |
| Technical documentation (Annex VII): description, design/vuln handling incl. SBOM and disclosure policy, risk assessment, support-period rationale, standards applied, test reports, DoC; EU declaration of conformity (Annex V) | https://dev.to/shipmark/cra-technical-documentation-for-mobile-apps-an-annex-vii-checklist-4oga | secondary |
| Keep docs and DoC 10 years or the support period if longer (13(13)) | same | secondary |
| Support period at least 5 years unless expected use is shorter | https://eur-lex.europa.eu/legal-content/EN/TXT/HTML/?uri=OJ%3AL_202402847 (recital 60) | verified |
| Fines up to EUR 15M or 2.5% turnover. Micro and small firms are **not fined for missing the 24h early-warning deadlines** (64(10), corrected by corrigendum of 2 Jul 2025) | https://www.springlex.eu/en/packages/cra/cra-regulation/article-64/ | secondary |
| Simplified technical documentation for micro/small (33(5)): Commission to set a form; adoption status unknown | https://digital-strategy.ec.europa.eu/en/policies/cra-msmes | verified (measure), unknown (form) |
| No postponement found. Only standardisation deadlines moved (vertical standards to 31 Jan 2027) | https://www.cyberresilienceact.eu/state-of-play.html | secondary |
| Digital Omnibus: proposed Single Entry Point would build on the CRA platform; CRA not listed among acts amended; still a proposal | https://www.europarl.europa.eu/RegData/etudes/BRIE/2026/785675/EPRS_BRI(2026)785675_EN.pdf | verified |
| Harmonised standards: EN 40000-1-1 and -1-2 published 18 Nov 2026; -1-3 (vuln handling) missed 30 Nov; **none cited in the Official Journal**, so no presumption of conformity | https://www.cyberresilienceact.eu/news/cra-one-year-before-full-application-11-december-2026.html | secondary |
| 0 notified bodies on NANDO (6 Nov 2026) | same | secondary |
| 7 of 27 states had registered a market surveillance authority on 11 Sep 2026 | https://getstandardos.com/articles/the-eu-s-own-cra-machinery-on-the-day-the-duty-started | secondary |
| BSI publishes TR-03183 (SBOM requirements in part 2) | https://www.bsi.bund.de/EN/Themen/Unternehmen-und-Organisationen/Standards-und-Zertifizierung/Technische-Richtlinien/TR-nach-Thema-sortiert/tr03183/tr-03183.html | verified (exists) |

## 2. Tools
Founding date is **unknown** unless stated; none of the fetched pages for the small tools named customers.

### 2a. CRA-specific, published price under about $500/mo
| Tool | Price (vendor) | Features | Traction | URL |
|---|---|---|---|---|
| CRA Desk | EUR 0 / 29 / 99 mo | SBOM watch, KEV, Art.14 timers, CSAF, Annex VII skeleton (99) | unknown | https://cradesk.eu/ |
| CRA Toolkit (India) | EUR 0 / 29 (launch; 49 regular) / 79 | assessment, tech file, DoC, SBOM gap | none named; online payment "unavailable" | https://www.cra-toolkit.com/pricing |
| CRAClock | $0 / 29 / 79 | SBOM, CVE monitor, reporting runbook | page counter: 9 scans | https://craclock.getingeniousai.com/ |
| CRAcheck.eu | free / EUR 25 (first 100) then 50 | scope test, SBOM, tech docs, DoC | unknown | https://cracheck.eu/ |
| CRAdar | from $49/mo per product | SBOM, OSV, ENISA workflow, DoC, CVD | none listed | https://cradar.dev/ |
| DevKit Dossier (Italy) | EUR 49 / 99 / 249 | SBOM archive, daily KEV/EPSS, Art.14 clocks, evidence packs; teams 5-50 | unknown | https://devkit.dev/ |
| CRA-Ready | $49 / 99 / 299 | compliance tracking, AI copilot | Capterra 0 reviews | https://www.capterra.com/p/10045966/CRA-Ready/ |
| ConformOps | free / EUR 99 once / 79 mo / 249 portfolio | repo scan to traceable technical file | none named | https://conformops.eu/ |
| CRA Kit | EUR 49 one-time per product (scope test, SBOM scan free) | 13 documents EN/FR; teams of 1-10 | none | https://crakit.eu/ |
| CRACheck (SolidwareTools, solo, Madrid) | EUR 249 one-time per product; 1,199 pack | 8 PDF documents, in-browser | none | https://solidwaretools.com/cracheck/en.html |
| CVD Portal (Porta Regulus, NL) | EUR 0 / 99 / 299 (1,499 ent.), annual billing | free disclosure portal; reporting; Annex VII/DoC | listed on AWS/Microsoft marketplaces; customers unknown | https://cvdportal.com/pricing |
| Musterproof (self-employed, Tashkent) | $149 / 299 / 499; free first product | SBOM, KEV/EPSS, deadlines, audit journal, buyer packs | none named | https://musterproof.com/ |
| Venvera | EUR 0 / 359 / 799 | GRC: CRA with NIS2/ISO/DORA | none named | https://cvdportal.com/best/cra-compliance-software (competitor's table) ; https://venvera.com/ |

### 2b. CRA-specific, price unpublished, waitlist, or marketplace app
| Tool | Note | URL |
|---|---|---|
| Kunnus | price not public; Capterra 0 reviews; Product Hunt 5 points; free OSS SBOM scanner | https://www.capterra.com/p/10036889/Kunnus/ ; https://www.producthunt.com/posts/kunnus |
| CRA Evidence | 14-day trial; price not public | https://craevidence.com/ |
| Annex7.dev | waitlist, early access Q1 2027, teams 5-50 | https://annex7.dev/ |
| Krava (Norway) | waitlist | https://krava.dev/ |
| Complyd | price not public | https://complyd.io/en/cra-compliance-software/ |
| cra-ready.io | price not public; SaaS positioning | https://www.cra-ready.io/ |
| Clearlane CRA (Jira app) | launch post had no replies | https://community.atlassian.com/forums/discussion/3316431/cra-reporting-in-jira-why-i-built-clearlane-cra |
| CRA Reporting Copilot (Atlassian app) | | https://marketplace.atlassian.com/apps/134898683/cra-reporting-copilot-compliance-incident-reporting |

### 2c. Free / open source / adjacent
| Tool | Note | URL |
|---|---|---|
| Patchstack mVDP | **free for free and premium** public WordPress plugins; says it handles 1,429 packages; can report under Art.14 as representative (page aimed at OSS maintainers) | https://patchstack.com/for-plugins ; https://patchstack.com/cra-article14-for-open-source-maintainers/ |
| CRA Vulnerability Monitor (WP plugin) | 60+ active installs, 0 ratings | https://wordpress.org/plugins/cra-vulnerability-monitor-eu-cyber-resilience-act/ |
| CRAGuard (WP plugin) | <10 installs | https://wordpress.org/plugins/craguard-compliance-portal/ |
| OCCTET toolkit + self-assessment (Eclipse, EU funded) | free, 10 Sep 2026 | https://newsroom.eclipse.org/news/announcements/eclipse-foundation-releases-free-toolkit-help-smes-prepare-eu-cyber-resilience |
| SAMMY CRA | free assessment | https://complycra.eu/cra-compliance-tool/ |
| Shipmark | free SBOM check for mobile apps | https://dev.to/shipmark/does-the-cyber-resilience-act-apply-to-mobile-apps-52ga |
| ENISA maturity model, playbook | free | https://digital-strategy.ec.europa.eu/en/policies/cra-msmes |
| GitHub (API, verified): "cyber resilience act" 249 repos | cra-agent 86 stars; DX.Comply (Delphi SBOM) 60; OSCRAT 14; shipcheck 16; sbom-tools 279; ORT 2,131 (generic); many created 2026 with 1-5 stars | https://api.github.com/search/repositories?q=cyber+resilience+act |

### 2d. Above the band
CRACI EUR 1,999/mo (founded 2025, EUR 1.4M pre-seed: https://craci.com/pricing , https://tech.eu/2026/05/19/craci-raises-eur14m-for-eu-cybersecurity-compliance-platform); CETome CRAted EUR 600+; ONEKEY, Drata, Vanta, Ketryx, ArmorCode (quote).

### Service prices (vendor)
| Offer | Price | URL |
|---|---|---|
| SteadySec gap analysis | EUR 2,400 fixed, one product | https://steadysec.eu/cra |
| Contra CRA readiness sprint | from $5,300, ~3 weeks, no reviews | https://contra.com/s/EbrlQYQR-eu-cra-readiness-sprint-fixed-scope |
| Contra retainer | from $2,650/mo | https://contra.com/s/cWYvosW6-eu-cra-compliance-engineering-retainer-monthly |

## 3. Demand signals
### Surveys
| Finding | Source | Label |
|---|---|---|
| ENISA SME survey (n=194, Feb-Mar 2026): 66% had heard of CRA (micro 62%, small 74%, medium 94%); 34.5% do SBOMs; 16.5% no prior compliance activity; 73% want financial support; >70% want doc templates | https://www.enisa.europa.eu/sites/default/files/2026-06/SME%20CRA%20survey%20report.pdf | verified |
| Linux Foundation 2026 (n=843): 66% little or no familiarity; 51% of European SMEs unfamiliar; only 34% name 2027 correctly | https://www.linuxfoundation.org/hubfs/Research%20Reports/lfr_2026_cra_awareness_report_060826.pdf | verified (report) |

### Quotes (size of speaker is often unverifiable)
| # | Quote | Who | Signal | URL |
|---|---|---|---|---|
| 1 | "Turns out that the EU Cyber Resilience Act applies to me." | dirkk0, HN Ask (7 points, 6 comments) | surprise | https://news.ycombinator.com/item?id=49520688 |
| 2 | "There's no size threshold. A one-person company carries the same obligations as a large one." | same | worry | same |
| 3 | "But the actual work is small." | same | **will not pay much** | same |
| 4 | "Does anyone knows something about EU Cyber Resilience Act and how to comply building games with Unity?" | zisaMan, Unity forum, May 2025 | confusion | https://discussions.unity.com/t/cyber-resilience-act/1648653 |
| 5 | "There shouldn't be many issues with a straightforward single-player mobile game" | Jessica6601, same thread | indifference | same |
| 6 | "Sounds reasonable even for indies." | DragonCoder, same thread | relaxed | same |
| 7 | "If I create an LGPL licensed app and sell it in EU(online sell), does CRA regulation apply to my situation too?" | Cfan, Qt forum, Jul 2025 | scope confusion | https://forum.qt.io/topic/162659/questions-about-cra-regulation-cyber-resillience-act |
| 8 | "I couldn't find a simple free tool that just scans your plugins and gives you a clear picture." | gritzon, WP plugin author, 2026 | wants **free** | https://dev.to/gritzon/i-built-a-free-wordpress-plugin-to-help-with-eu-cyber-resilience-act-compliance-4d8d |
| 9 | "So I am making something in my free time, as a hobby, no monetary gain and suddenly I can easily get sued to oblivion." | jahav, HN, Dec 2023 (draft era) | fear | https://hn.algolia.com/api/v1/search?query=CRA%20compliance%20small%20company&tags=comment |
| 10 | "Will phpSpreedsheed comply with this requrements?" | user of an OSS library, Jun 2026 (raw API) | downstream pressure | https://github.com/PHPOffice/PhpSpreadsheet/issues/4923 |
| 11 | "We are a commercial IoT hardware/software manufacturer ... preparing our conformity documentation" | ThingsBoard issue, Oct 2026 (raw API; size unknown) | B2B customers ask suppliers | https://github.com/thingsboard/thingsboard/issues/16450 |
| 12 | "I'm wondering if there are any plans to make Faveo compatible with it" | Faveo user, 2023 (raw API) | downstream pressure | https://github.com/faveosuite/faveo-helpdesk/issues/8222 |
| 13 | "We are having these discussions daily at the moment." | K2SOOO (Toradex, not small) | real in embedded | https://news.ycombinator.com/item?id=49520688 |
| 14 | "Gerade bei alten Codeständen ist das die eigentliche Herausforderung" (old codebases are the real challenge) | small German software firm blog | worry | https://lujo-software.de/blog/cyber-resilience-act-meldepflicht |
| 15 | "Das Thema soll für eine spätere Einordnung festgehalten werden." (parked for later) | smart-village app team, Nov 2026 (raw API) | **deferral** | https://github.com/smart-village-solutions/sva-studio/issues/2160 |

Other: Shopware Core itself has SBOM-generation issues citing the CRA (https://github.com/shopware/shopware/issues/22200), i.e. platforms build parts in. Atlassian CRA posts drew no replies. "Cyber Resilience Act" forum threads found are few and short.

## 4. Who is not served (estimate; "not found" is not proof of absence)
| Segment | What exists | Gap |
|---|---|---|
| Indie / small game studios (Steam, consoles, mobile) | generic tools; one CRAdar SEO page (https://cradar.dev/cra-compliance/steam-game) | no game-specific workflow found. Demand looks weakest |
| Shopware, JetBrains, Shopify, Unity Asset Store, DAW/audio plugin sellers | Atlassian has 2 apps, WordPress has free tools; nothing found for these | no marketplace-native tool. Channel exists, size unknown |
| Small mobile app agencies/indies | free Shipmark tools, generic SaaS | no store-integrated release evidence product found |
| Desktop apps (Electron, Delphi, .NET) | DX.Comply for Delphi SBOM only | installer/binary-level SBOM + update proof not tailored |
| Customer-questionnaire side: small suppliers asked by B2B buyers for CRA evidence | Musterproof "buyer packs", DevKit share links | partly served; strongest pull seen (quotes 10-12) |

## 5. Evidence against
| Point | Source | Label |
|---|---|---|
| 20+ CRA-specific products and many free repos a year before full application | section 2 | verified count of those found |
| No visible traction: 0 Capterra reviews (CRA-Ready, Kunnus), 60+ and <10 WP installs, 9 scans counter, waitlists | above | vendor |
| Price floor collapsing: EUR 49 one-time kit, EUR 29/mo tiers, free tiers, AI "readiness skills" on GitHub | above | vendor |
| Small firms exempt from fines for missing the 24h deadline | Art. 64(10) | secondary |
| Enforcement not ready: 7/27 surveillance authorities at 11 Sep, 0 notified bodies, 0 cited standards | section 1 | secondary |
| Free substitutes: Patchstack mVDP (incl. premium WP plugins), OCCTET, ENISA templates/model, Syft/Trivy, SRP itself is free | section 2c | vendor/verified |
| SaaS-only and browser apps are out of scope, shrinking the pool | guidance | secondary copy |
| Small-firm awareness is low, so many buyers are not searching yet | ENISA, LF | verified |
| Lumpy need: documents once per product; reporting only when something is actively exploited, which is rare for a tiny vendor, so monthly churn risk is high | reasoning | estimate |

### Counter to the counter
Demand may rise through 2027 as the 11 Dec deadline nears and B2B buyers ask suppliers for evidence. The essential requirements still carry fines for small firms (only the 24h-deadline fine is waived). A view that SMEs cannot cope: https://chambers.com/articles/the-eu-cyber-resilience-act-over-200-compliance-checkpoints-can-smes-really-cope-no-they-can-t

## Gaps
- No revenue or customer numbers for any tool: **unknown**. Founding dates unknown except CRACI (2025).
- Operative text of Art. 13, 14, 33, 64 and Annexes not read on EUR-Lex (fetch truncated/limited); relied on springlex and other secondaries. Verify before marketing claims.
- Official guidance page on EUR-Lex (C/2026/6013) could not be fetched (rate limit); used a third-party copy. Games and support-period sections not quoted.
- Adoption status of the simplified documentation form (33(5)): unknown.
- Reddit, IndieHackers, JetBrains and Shopware forums not effectively searched; quotes are thin on confirmed small commercial vendors (about 8). Interviews are needed.
- No survey of willingness to pay found. No search-volume data.
- Store-operator stance (Apple, Google, Steam, JetBrains) on CRA: nothing found; unknown.
- cradesk, CRAClock etc. may be weeks old; liveness and checkout not tested.
