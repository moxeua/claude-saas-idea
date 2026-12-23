# Feasibility test, question 1: can a script on the page read the email field? (2026-12-23)

Rubric, written first: `factory/spike-rubric-2.md`. Run: https://github.com/moxeua/claude-saas-idea/actions/runs/51452326141
32 real companies that sell through a form, one visit each, no form filled in or sent. The script is in commit bae6d48.

**24 of 32 sites had an email form on the pages visited. 24 of those 24 are readable (bar 80%), 23 directly (bar 60%). PASS.**

| Result | Sites |
|---|---|
| direct (23) | callrail, trugreen, gusto, pipedrive, forthepeople, paychex, hibob, sunrun, singlegrain, mollymaid, palmetto, ignitevisibility, workable, servicetitan, webfx, leaffilter, housecallpro, thriveagency, renewalbyandersen, remote, klientboost, mrrooter, belfor |
| known embed (1) | fullstackacademy (HubSpot frame) |
| closed | none |
| no email form found (7) | disruptiveadvertising, directiveconsulting, 1800gotjunk, leadfeeder, rotorooter, generalassemb.ly, deel |
| bot protection (1) | goodway |

What it does not show:
- "Readable" means the field is in the page. It does not prove that a submission is caught: that is question 2.
- 7 of 31 reachable sites (23%) showed no email form. Some ask for a zip code or a phone number first, or use a chat or a
  calendar. For those the tag has less or nothing to read, and the product must say so.
- The companies are larger than a typical agency client, and were picked by hand.
