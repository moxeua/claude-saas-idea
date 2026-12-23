# Upwork demand scan: repetitive, tool-shaped tasks companies are paying for

Snapshot date: 2026-12-23. Source: Upwork job search (read-only; nothing applied to, saved or sent). About 65 search calls, of which a handful failed (rate limit, or the query returned "no_filters").

## How to read the numbers
- **Jobs** = clearly relevant open jobs I counted on the first page (8-10 results) of the searches for that family. Judged from title plus a truncated description.
- **Span** = days from the oldest counted job to 23 Dec.
- **Per week** = jobs / max(span, 7) x 7. The 7-day floor stops one busy day from inflating the rate. It is a rough, mostly lower-bound estimate: only open postings are visible, and only the first page was read.
- **Budget tier** (my judgement from observed budgets): 1 = under $50 fixed or about $10/h; 2 = $50-299 or $11-29/h; 3 = $300-999 or $30-59/h; 4 = $1000+ or $60+/h.
- **Tool** = tool-shapedness 1-5, my judgement (5 = input file in, output file out, no expert sign-off).
- **Score** = per week x budget tier x tool. Use it to sort, not as a measurement. Gaps of a few points mean nothing.

## 1. Top 20 task families

| # | Task family | Jobs / span (days) | Per week | Tier | Tool | Score |
|---|---|---|---|---|---|---|
| 1 | Apparel tech packs | 10 / 4 | 10+ | 2 | 3 | 60 |
| 2 | Translation + localization QA (incl. SCORM review) | 10 / 6 | 10 | 2 | 2 | 40 |
| 3 | Book / report document formatting | 5 / 2 | 5+ | 2 | 4 | 40 |
| 4 | Amazon catalog errors / flat files | 7 / 11 | 4.5 | 2 | 4 | 36 |
| 5 | Marketing analytics / client reporting builds | 4 / 5 | 4 | 2 | 4 | 32 |
| 6 | CRM / email-list cleanup | 4 / 4 | 4 | 2 | 4 | 32 |
| 7 | Google Merchant Center suspensions / feed | 10 / 14 | 5 | 2 | 3 | 30 |
| 8 | Food / chemical label compliance review | 3 / 7 | 3 | 3 | 3 | 27 |
| 9 | Podcast post-production incl. show notes | 5 / 8 | 4.4 | 2 | 3 | 26 |
| 10 | RFP / bid response | 5 / 13 | 2.7 | 3 | 3 | 24 |
| 11 | Shopify product upload / listing | 8 / 13 | 4.3 | 1 | 4 | 17 |
| 12 | Refund / chargeback / appeal handling | 6 / 10 | 4.2 | 1 | 4 | 17 |
| 13 | Accessibility audit / VPAT | 7 / 18 | 2.7 | 2 | 3 | 16 |
| 14 | PDF to Excel / statement extraction | 5 / 16 | 2.2 | 1 | 5 | 11 |
| 15 | Survey analysis / open-end coding | 3 / 19 | 1.1 | 3 | 3 | 10 |
| 16 | SCORM course update / export | 3 / 9 | 2.3 | 2 | 2 | 9 |
| 17 | DMCA takedown filing | 10 / 33 | 2.1 | 1 | 4 | 8 |
| 18 | Directory listings / citations | 4 / 17 | 1.6 | 1 | 5 | 8 |
| 19 | Accessible PDF / PDF remediation | 4 / 24 | 1.2 | 2 | 3 | 7 |
| 20 | Security questionnaire / SOC 2 help | 2 / 17 | 0.8 | 4 | 2 | 7 |

Below the cut: HTML email template build (3 / 36 days), EPUB title matches (2 / 38 days).

Low-confidence rows (tiny or very short samples): 3, 5, 6, 8, 20.

### Evidence per family
Snippets are verbatim from truncated search descriptions.

**1. Apparel tech packs.** Fixed $60-600 (median of five seen: $150); hourly $5-55. Mostly small or new brands; one client with 361 posts and $190k spend. "create 1 factory-ready tech pack for a core women's cotton underwear style"; "production-ready tech packs for my first two styles. These will go to manufacturers for quoting, sampling and bulk production". Partly tool-shaped: measurement tables, BOM and grading are software; the garment decisions are not. Buyers are mostly product brands, many pre-launch, so churn is likely high.

**2. Translation / localization QA.** $25/h SCORM reviews; fixed $85-150. About 5 distinct clients; one posted 5 near-identical jobs, one per language; another has $226k spend. "We need a native Chinese speaker to review a series of SCORM courses translated into Simplified Chinese"; "native Hungarian speaker to review one illustrated nonfiction children's book". The buyer asks for a native human, so software can only sell the checking workflow around that person.

**3. Document formatting.** Fixed $140-400. "prepare my manuscript for publication on Amazon KDP and Apple Books"; "compile client-ready Well Drilling Reports from raw field data" (ongoing, paid per report). Book-formatting software already exists. The recurring raw-data-to-branded-report variant is the more interesting one.

**4. Amazon catalog / flat files.** $9-14/h up to $50-100/h; fixed $80-1000. Includes an agency with $85k spend and one client hiring the same flat-file role per country. "resolve an urgent and complex listing issue for one of our clients" (error 8541 / UPC conflict); "we face recurring local-language and catalog issues. Listings sometimes do not go live after translat...". Tool-shaped. Some automation needs Amazon SP-API approval; file-in/file-out flat-file validation does not.

**5. Reporting builds.** $15-50/h; fixed $50-500. "I'm replacing a paid reporting tool with a Looker Studio template for our monthly Google Ads client reports". Only one of the four was explicitly a monthly client report. Crowded category.

**6. CRM / list cleanup.** Fixed $100-500; $20-65/h; agency with 157 posts. "identifying and removing duplicate or outdated entries" (about 10,000 prospects); "organize and manage over 350,000 subscriber records". One of the four ("Find the Bad Emails in Client Lists") reads partly like a seller's pitch.

**7. Merchant Center.** Fixed $15-325 (median of eight: $75). Repeat client seen posting twice. "My GMC account has been sus[pended]... Misrepresentation"; "Our Google Merchant Center account keeps getting suspended, and the reason relates to our subscription offer". About 4 of the 10 are suspension or disapproval fixes; the rest are setup and management.

**8. Label compliance.** Fixed $150-1500; hourly unknown to $40. "review two packaging designs for our functional black tea brand... before production and launch in the United States"; "manage product compliance across the UK and European markets on an ongoing basis" (SDS, CLP, PCN). Buyers want an expert to stand behind the answer.

**9. Podcast post-production.** Fixed $50-900; client with 203 posts, $138k spend. "Most of the production is done by AI bots"; "Create episode titles, descriptions, show notes, timestamps". Very crowded with AI tools already.

**10. RFP response.** $45-70/h, fixed $450; one client with 192 posts and $576k spend; another hiring 15 RFP people at $50-150/h (posted 24 Nov, outside the counted window). "manage and work alongside our AI Team in preparation, submission, and tracking of bids, RFPs, and compliance documents". Crowded with funded tools.

**11. Shopify upload.** $5-10/h, fixed $5-110. "upload, organize, and update products in our online store"; "when we upload products it is with an excel file". High volume, very low price.

**12. Disputes / appeals.** $5.50-10/h, fixed $200; one fintech with $7.3M spend hiring 4. "we are losing money on refunds that should be disputed... refunds and appeals inside TikTok Shop Seller Center". Automation mostly needs platform API access, which weakens criterion (c).

**13. Accessibility / VPAT.** Fixed $139-750, $10-20/h. "tester to complete a VPAT (WCAG 2.1 AA / Section 508) for a web app"; "CPACC-Certified Accessibility Tester: WCAG 2.2 AA Manual Testing and Signed Attestation". Buyers want a certified human and a retest. Only one open job had VPAT in its title.

**14. PDF to Excel.** Fixed $10-50. "convert my banking PDF sheets into organized Excel sheets". Commodity. One posting asked to "edit bank statement", which is a fraud risk for any tool.

**15. Survey coding.** Fixed $435; otherwise unknown. "apply a written codebook to short open-ended survey answers". Mostly academic buyers.

**16. SCORM updates.** Fixed $50. "updates and file exports for an existing online course"; "refining existing SCORM courses that were created with AI". No pure format-conversion job seen.

**17. DMCA.** Many $5 fixed posts; also $28-150/h; client with 602 posts and $125k spend. "preparing and submitting takedown notices, tracking responses"; "Send DMCA notices to Shopify".

**18. Citations.** Fixed $20-60; agency with 185 posts, $64k spend. "create and update local business directory listings (citations) for three small businesses". Established tools already exist.

**19. Accessible PDF.** Fixed $10-100, $12-40/h. "convert existing PDF forms into large print, fillable and accessible PDFs" (XFA). Little volume on Upwork. One job was someone hiring to build a document-remediation SaaS.

**20. Security questionnaires.** Hourly, amount unknown. "Fractional vCISO / GRC Lead: Security Questionnaires + SOC 2 Type II Program". Volume very low.

## 2. Surprising finds
1. **Apparel tech packs** are the busiest family found: 10 title matches between 20 and 23 Dec, ongoing work included ("Tech pack designer for premium crewneck sweatshirts (ongoing work)").
2. **E-learning translation is bought per language.** One company posted separate "QA Reviewer for Translated E-learning (SCORM) Courses" jobs for Chinese, Russian, Thai, Arabic and Canadian French within three days. A SCORM text/caption/quiz checker could shorten each review.
3. **Merchant Center suspensions** are a steady stream of small urgent jobs ($15-325). A pre-submission policy and feed scanner needs only the public site and a feed file.
4. **Industrial RFQ to ERP matching.** One distributor: "Every month we receive about 2,500 RFQs and supplier documents as PDFs, scans, spreadsheets and email attachments. Our team reads them by hand". $40-60/h. One posting only, but the pain is stated in volume terms.
5. **DMCA takedown filing** recurs about twice a week, a mix of $5 posts and specialist rates.
6. **Amazon fee misclassification**: "Amazon has automatically moved 4 of our ASINs... into the... household adhesives and cable ties FBA fee table. They are not adhesives." ($400). One posting; a fee-table auditor could read downloaded reports.
7. **EU seller compliance** (GPSR, CE, REACH, EPR, SDS/CLP) appears as consultant jobs, not software purchases. Low volume (about 2 direct hits).
8. **Paid checking of AI output** is showing up: AI-made SCORM courses to refine, a French quality checker for agent work (Claude-prepared), AI layouts to "humanize", AI ads to recreate without AI. Seen incidentally, not measured.
9. **Accessibility vendors are buying too**: agencies hiring subcontract testers for signed attestations, so the sellable user may be the audit firm or agency.

## 3. Gaps and limits
- **No clearly relevant open job seen** for: HS/HTS code classification (only customs legal and trade consulting), image alt text, invoice matching, SBOM, question-bank conversion, knowledge-base migration, documentation screenshots, release notes, commission calculation (only commission-pay sales jobs), supplier price list / inventory feed, tender or grant search, Bates numbering, certificate generation, broken links / schema markup as a standalone task, ad resizing (1 image-resize job), SKU matching (only the RFQ job). This means "not found with these phrasings", not "no market". Some of this work is bought as part of a virtual assistant or developer role.
- **Thin**: Cyber Resilience Act (a blog writer and a French expert), royalty accounting (1), SDS (1), price monitoring (manual survey gigs only), e-discovery (staff roles), site redirect mapping (bundled into developer jobs), app store localization (mostly ASO and native review).
- **Search failures**: several multi-term queries returned "no_filters" (SCORM/Moodle conversion, quiz bank, knowledge-base migration, GPSR/EPR). SCORM, Moodle, question bank and GPSR were retried by title; knowledge-base migration by a looser query.
- **Bias**: one snapshot two days before Christmas; open jobs only; first page only; no individual job pages opened; descriptions truncated; full-text search returns noisy matches. Client spend is noted where seen, not summed per family.
- **Proof of budget caveat**: most observed budgets are small one-off gigs or low hourly rates. They show the task exists and is paid for, not that a company will pay a monthly SaaS fee for it.
- **Next checks**: re-run the top families in mid-January; open the top 5 jobs per family to confirm recurrence; check existing tools for tech packs, Merchant Center scanning and SCORM localization QA.
