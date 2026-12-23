# Broad scan notes (2026-12-23)

Working notes. Each line: opportunity, what was found, source, early verdict. Final comparison lives in ../RESEARCH.md.

| Opportunity | What the scan found | Sources | Early verdict |
|---|---|---|---|
| n8n multi-client monitoring and backup for agencies | Flotilla (free tier, 2 instances) and Maintain Flow already do deploy, drift, alerts, reports; the maker is still asking "is this a real pain" | community.n8n.io/t/299179 | Park: crowded by free/early tools, platform risk |
| VPAT / ACR self-serve builder | Real, dated demand (Upwork: 4 relevant jobs 1-17 Dec 2026; ADA Title II date 26 Apr 2027). Services $1,250-$10,000. But software side is commoditised: VPAT Studio $59 one-time, Conformance Desk $749 done-for-you, Accessibility Tracker $19-$99/mo, several free editors, and GoodACR, a full self-serve SaaS built with Claude in Nov 2026, was listed for sale at $250 with zero customers | harboraccessibility.com, vpatstudio.com, conformancedesk.com, sideprojectors.com/project/108746 | Kill as a stand-alone builder |
| EU Cyber Resilience Act tooling for small vendors | Reporting duty live since 11 Sep 2026, full duty 11 Dec 2027. Musterproof $149-$499/mo, Venvera EUR 399/mo, CVD Portal, Kunnus, CRACI | venvera.com, musterproof.com, craci.com | Deep dive |
| HubSpot portal audit for agencies | Portal-iQ $139-$849, CRM Health Check $129-$499, PortalPilot EUR 25-419/mo, Audit Fox free beta, HubSpot native tools | portalpilot.io | Kill: 7+ direct tools, native feature risk |
| Deprecation / API sunset radar | At least a dozen near-identical tools, several free and open source (sunset-scan, DepWatch, API Sunset, ModelMinder, aideprecations.com) | search results | Kill |
| Survey crosstabs, cheaper Displayr | crosstabs.com free, Krosstabs free until May 2027, SavQuick's paid plans marked "no longer available" | crosstabs.com, krosstabs.com, savquick.com | Kill: price collapsed to zero |
| Cosmetic INCI / allergen labels | 8+ tools incl. CosmeticsReady, CleanINCI, INCIkit, FormulaNorth | search results | Kill/park |
| Book royalty statements for small presses | Royalties HQ $100/mo, Familiar $1/book/mo, Royaltally, PublisherKit $20/mo | royaltieshq.com, familiar.pub, royaltally.com | Kill: well served and small |
| Hosted SMTP to Microsoft Graph relay (scan-to-email after Basic auth) | Forcing date end of Dec 2026. ScanRelay hosted $5/site, SMTP-365 GBP 75 once, 6+ open source relays, SMTP2GO free tier of 1,000 mails/mo | scanrelay.infinihash.com, smtp-365.com, smtpedia.com | Kill: price floor near zero, needs an MS tenant to verify |

Lesson so far: by Dec 2026 any idea that can be described in one sentence already has several AI-built entrants. "No competitor" is not a realistic filter. The filter has to be: proven spend, a job that is hard to do *correctly*, a buyer the entrants ignore, and a channel that costs nothing.

## Later candidate: unpaid commissions for travel advisors (rejected)
JourneyFuse includes commission statements at $25 a month, Travefy from $39, Tern at $49 a seat, plus NomadPay, MarginShield, VacationCRM, Voyagr, TravelBizKit, PlanHarmony and Sion. The "8 to 15% of commissions lost" figure is an unsourced vendor claim, and ASTA's own recovery tool had recovered about $45,000 by June 2026. Bundled and crowded.
