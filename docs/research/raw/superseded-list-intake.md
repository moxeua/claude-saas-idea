# Discovery: which business to build

Date of research: 23 December 2026. Labels: **verified** (read on the primary page), **vendor** (a seller's own claim), **self-reported**, **estimate**, **assumption** (not yet proven). Raw notes are in `docs/research/raw/`.

## 1. Decision

**Build a self-serve front door for lead lists.** Marketing teams receive spreadsheets of people from events, webinars, partners, agencies and sales reps, and somebody has to clean each one before it can go into HubSpot, Salesforce or Marketo. The product gives them one link to hand out. The sender drops a file, sees and fixes problems in their own browser, and submits. The operations person sees who is new, who is already in the CRM and who has opted out, clears the list, and downloads import-ready files. Every list leaves a record of where it came from and on what permission.

**Wedge sentence:** list-loading software for B2B marketing teams of 50 to 1,000 people, because the proven product for this job (Openprise) starts at about $35,000 a year and needs a sales process and an implementation.

## 2. What was compared

Thirteen opportunities were researched. Scores are 1 to 5 per criterion, weighted to 100 with the weights in the heading. They are the author's judgement of the evidence, not measurements.

| Opportunity | Pain + spend (20) | Gap (15) | Reach at $0 (15) | First-session value (10) | Stickiness (10) | Growth (10) | Founder fit (10) | Build + platform risk (10) | Score |
|---|---|---|---|---|---|---|---|---|---|
| **List intake for CRMs** | 4 | 4 | 4 | 5 | 4 | 4 | 5 | 5 | **86** |
| SCORM course distribution | 5 | 2 | 3 | 5 | 5 | 3 | 2 | 4 | 73 |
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

Why the strongest losers lost:
- **SCORM course distribution** has excellent proof of spend (SCORM Cloud $99 to $5,500 a month, verified on Rustici's pricing page) but at least ten vendors already sell it, the cheapest from about $19 to $30 a month, and the demand threads are old and thin.
- **VPAT builder:** real deadline (ADA Title II, 26 April 2027) and real spend ($1,250 to $10,000 per report), but a finished self-serve product built with Claude in November 2026 was for sale at $250 with no customers, next to a $59 one-time tool and several free editors.
- **Cyber Resilience Act kit:** 21 competing products found, no visible traction for any of them, and free tiers everywhere.
- **SMTP relay:** forced deadline this month, but a hosted rival at $5 a site, several free open-source relays and SMTP2GO's free plan put the price near zero.

General lesson: in late 2026 almost every idea that fits in one sentence has several freshly built rivals. "Nobody does this" was not a usable filter. The filters used were proven spend, a visible gap between cheap single-user tools and enterprise software, and a channel that costs nothing.

## 3. Evidence for the chosen opportunity

### Companies already pay a lot for this exact job
| Fact | Label | Source |
|---|---|---|
| Openprise sells "list loading" as a named solution; its Professional plan starts at $35,000 a year, with no free trial | vendor-competitor article and an independent review agree | [ZoomInfo](https://pipeline.zoominfo.com/sales/openprise-pricing), [The CRO Report](https://thecroreport.com/tools/openprise/) |
| One Fortune 500 customer saves $250k a year automating 800 list loads a month | vendor | [Openprise](https://www.openprisetech.com/solutions/list-loading) |
| Palo Alto Networks: "all the agency has to do is grab the list, put it into the portal" | vendor, named customer | [Openprise](https://www.openprisetech.com/solutions/list-loading) |
| Rimini Street removed 40 ops tickets a week and saved 108+ hours a week with self-service list loading, list building and cleanup | vendor, named customer | [Openprise](https://www.openprisetech.com/customer-stories/rimini-street-saved-108-hours-a-week-and-eliminated-40-ops-tickets-without-adding-headcount) |
| Manual list processing "typically takes between several hours and multiple business days" | vendor | [Openprise](https://www.openprisetech.com/solutions/list-loading) |

### Companies without that budget build it themselves
| Fact | Label | Source |
|---|---|---|
| GitLab publishes its own process: a Google Sheet with validation formulas, a Drive folder, an automation and a Slack report. Submitters must clear red warnings, match country and state picklists, drop duplicates, prove opt-in wording, remove embargoed countries and keep leading zeros in ZIP codes. Lists over 1,000 rows need a ticket | verified | [GitLab self-service list imports](https://handbook.gitlab.com/handbook/marketing/marketing-operations/automated-list-import/) |
| GitLab's manual route: accepted within 24 business hours, uploaded within up to 5 business days | verified | [GitLab list imports](https://handbook.gitlab.com/handbook/marketing/marketing-operations/list-import/) |
| A cloud infrastructure company received partner lists every few weeks and took "several days" to clean and distribute them; a consultancy brought it to 2 to 4 hours | self-reported by the consultancy | [ScaleOps](https://www.scaleops.co/blog/case-study-how-we-cut-lead-processing-time-from-days-to-2-4-hours) |
| Marketo's importer does not check picklist values, consent columns or in-file duplicates; ops teams "restrict imports to itself, which creates a ticket backlog" | vendor (paraphrase) | [DemandByte](https://www.demandbyte.com/resources/guides/marketo-list-import) |
| A marketer asked for "an app for validating CSVs before uploading to Marketo" that her team could run without developers | verified, but from 2016 | [Adobe community](https://experienceleaguecommunities.adobe.com/adobe-marketo-engage-27/app-for-validating-csvs-before-uploading-to-marketo-166541) |
| About 4 CRM or email-list cleanup jobs a week were posted on Upwork, $100 to $500 fixed (small sample) | verified count, rough rate | `docs/research/raw/upwork-demand.md` |

### Competitors and the gap
| Product | Price | What it does | What it leaves open |
|---|---|---|---|
| Openprise | from $35,000/yr | Everything, including a submission portal | Price, sales process, weeks of setup |
| Insycle | $100 to $200/mo at 100k records | Cleanup inside HubSpot/Salesforce, import module | Operator tool; no link for outsiders |
| Emport | $0 / $49/mo | One person imports a CSV to HubSpot with AI mapping | HubSpot only; one user; no intake, no approval |
| Asphorem | $0 / $6.50/mo | Cleans a CSV in the browser, saved mappings | No CRM match, no opt-out check, no intake link, no team (none mentioned on its site) |
| HubSpot importer | included | Dedupes on email; a beta checks for duplicates against the CRM | Does not check inside the file, nor other CRMs; needs CRM access |
| DemandByte Campaign Launchpad | not published | Marketo campaign and list launches | Marketo only |
| Spreadsheet and a ticket | "free" | The real default | Hours per list, no record of permission |

The open middle is a **shareable intake link with the team's own rules, opt-out and CRM matching, approval, and a permission record, at a price a manager can put on a card.** No product found offers that combination below enterprise price. That is absence of evidence after about a dozen searches, not proof of absence.

## 4. Trying to kill it

| Attack | Answer | Honest status |
|---|---|---|
| "People will just ask Claude or ChatGPT to clean the file" | For one person and one file, yes. The product is for the case where twenty people send files and operations must control what gets in, without pasting personal data into a chatbot. Rules, opt-out list, approval and record are the product; cleaning is the entry ticket | Biggest strategic risk |
| "HubSpot will add it" | HubSpot is improving its own importer. An outsider-facing link, cross-CRM output and a pre-import permission record are further from its roadmap, and Salesforce and Marketo have shown little movement | Real risk, partly mitigated |
| "It is only used a few times a month" | True for small teams. Pricing is by plan, not by row, and annual plans cover quiet months. The link lives in event playbooks and partner kits, which is what makes it hard to remove | Assumption: needs usage data |
| "Nobody will trust an unknown vendor with lead data" | Files are cleaned in the browser and submitted lists are encrypted in the sender's browser with a key the server never has. The vendor cannot read them | Design decision, testable |
| "Cheap tools will copy the link" | Likely in time. The defence is being embedded in partners' workflows, saved mappings per source, and search pages that already rank | Moderate risk |
| "No sales team, how do they find it?" | High-intent searches ("clean event leads for HubSpot", "Zoom attendee report to CSV", "invalid state/province Salesforce import"), a free no-signup cleaner, and every intake link being opened by outside marketers | Channel exists; volumes unknown |

**What is evidence:** enterprises pay five and six figures for this job; public documentation shows a mid-size company building it by hand; cheap single-user tools exist and charge up to $49.
**What is assumption:** that teams of 50 to 1,000 will pay $49 to $129 a month; how many lists they receive; that senders will use a link; search volumes. No customer has been interviewed.

## 5. Size and economics

- HubSpot alone reports several hundred thousand paying customers (see its quarterly results), so 1,000 customers would be well under 1% of one CRM's base. The share that runs events or partner programmes is unknown.
- Paddle's published fee is 5% + $0.50 per transaction: $2.95 on $49, $6.95 on $129.
- At a mixed average of about $89 a month (65% on $49, 28% on $129, 7% on $299, an assumption), $3,500 MRR needs about 40 customers and $10,000 MRR about 113.
- Because parsing, matching and cleaning run in the visitor's browser, the server only stores small encrypted files. No AI calls are needed for the core job.
